// Modelo: AuthService.js
// Registro, inicio de sesión (email o Google) y ficha del usuario en
// Firestore (users/{uid}).

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  updatePassword,
  updateProfile,
  sendEmailVerification,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../firebase";

// Crea la ficha de Firestore si la cuenta no la tiene (por ejemplo, cuentas
// creadas desde la consola de Firebase). Devuelve los datos de la ficha.
const ensureUserDoc = async (user, extra = {}) => {
  const userDocRef = doc(db, "users", user.uid);
  const snap = await getDoc(userDocRef);
  if (snap.exists()) return snap.data();

  const data = {
    email: user.email,
    name: user.displayName || "",
    role: "comensal",
    status: "active",
    createdAt: serverTimestamp(),
    ...extra,
  };
  await setDoc(userDocRef, data);
  return data;
};

// Página a la que vuelve el usuario tras pulsar el enlace de verificación
const getVerificationContinueUrl = () =>
  `${window.location.origin}/dashboard?section=reservas`;

class AuthService {
  // Método para login con email y contraseña
  async loginWithEmail(email, password) {
    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password,
      );
      const user = userCredential.user;
      await ensureUserDoc(user);
      return { success: true, user };
    } catch (error) {
      // Si el usuario no tiene contraseña pero existe con Google
      if (
        error.code === "auth/user-not-found" ||
        error.code === "auth/invalid-credential"
      ) {
        return {
          success: false,
          errorCode: error.code,
          error: "Usuario no encontrado. ¿Quieres registrarte ahora?",
          suggestion: "provider",
        };
      }
      if (error.code === "auth/wrong-password") {
        return {
          success: false,
          errorCode: error.code,
          error: "Contraseña incorrecta.",
          suggestion: "password",
        };
      }
      if (error.code === "auth/invalid-email") {
        return {
          success: false,
          errorCode: error.code,
          error: "El email no es válido. Revísalo e intenta de nuevo.",
          suggestion: "email",
        };
      }
      if (error.code === "auth/user-disabled") {
        return {
          success: false,
          errorCode: error.code,
          error: "Tu cuenta está deshabilitada. Contacta con soporte.",
        };
      }
      if (error.code === "auth/too-many-requests") {
        return {
          success: false,
          errorCode: error.code,
          error:
            "Has intentado iniciar sesión demasiadas veces. Intenta de nuevo más tarde.",
        };
      }
      console.error("Error en login:", error);
      return {
        success: false,
        error:
          "Error al iniciar sesión. Revisa tus datos y vuelve a intentarlo.",
      };
    }
  }

  // Método para registro con email y contraseña
  async registerWithEmail(email, password, name, phone) {
    try {
      // Validar que name no esté vacío
      if (!name || name.trim() === "") {
        throw new Error("El nombre es requerido para el registro");
      }

      // Validar teléfono
      if (!phone || phone.trim() === "") {
        throw new Error("El número de teléfono es requerido para el registro");
      }

      // 1. Crear usuario en Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );
      const user = userCredential.user;

      // Actualizar el displayName en el perfil de Auth para mantener coherencia
      if (user) {
        await updateProfile(user, { displayName: name.trim() });
      }

      // 2. Crear su ficha en Firestore. Se usa merge por si ya existiera.
      await setDoc(
        doc(db, "users", user.uid),
        {
          email: user.email,
          name: name.trim(),
          phone: phone.trim(),
          role: "comensal",
          status: "active",
          createdAt: serverTimestamp(),
        },
        { merge: true },
      );

      // 3. Correo de verificación (lo envía Firebase). Si falla, el registro
      // sigue siendo válido y se puede reenviar desde el formulario de reserva.
      try {
        await this.sendVerificationEmail();
      } catch (verificationError) {
        console.warn(
          "No se pudo enviar el correo de verificación:",
          verificationError,
        );
      }

      return { success: true, user };
    } catch (error) {
      console.error("❌ Error en registro:", error.code, error.message);

      // Manejar errores específicos de Firebase
      if (error.code === "auth/email-already-in-use") {
        return {
          success: false,
          errorCode: error.code,
          error: "Este email ya está registrado. ¿Quieres iniciar sesión?",
          suggestion: "login",
        };
      }
      if (error.code === "auth/weak-password") {
        return {
          success: false,
          errorCode: error.code,
          error: "La contraseña es demasiado débil. Usa al menos 6 caracteres.",
          suggestion: "password",
        };
      }
      if (error.code === "auth/invalid-email") {
        return {
          success: false,
          errorCode: error.code,
          error: "El email no es válido.",
          suggestion: "email",
        };
      }

      return { success: false, error: error.message };
    }
  }

  // Método para logout
  async logout() {
    try {
      await auth.signOut();
      return { success: true };
    } catch (error) {
      console.error("Error en logout:", error);
      return { success: false, error: error.message };
    }
  }

  // Envía (o reenvía) el correo para confirmar el email de la cuenta.
  async sendVerificationEmail() {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error("Usuario no autenticado");
    auth.languageCode = "es";
    await sendEmailVerification(currentUser, {
      url: getVerificationContinueUrl(),
    });
  }

  // Vuelve a leer la cuenta para saber si ya confirmó el email. Si lo ha
  // hecho, renueva el token para que las reglas de Firestore lo vean.
  async refreshEmailVerified() {
    const currentUser = auth.currentUser;
    if (!currentUser) return false;
    await currentUser.reload();
    if (auth.currentUser?.emailVerified) {
      await auth.currentUser.getIdToken(true);
      return true;
    }
    return false;
  }

  // Método para obtener el usuario actual
  getCurrentUser() {
    return auth.currentUser;
  }

  // Completa la ficha tras entrar con Google: teléfono obligatorio y
  // contraseña opcional (para poder entrar también con email).
  async completeProfile(phone, password = null) {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        return { success: false, error: "Usuario no autenticado" };
      }

      const userDocRef = doc(db, "users", currentUser.uid);
      // Primero el teléfono, para no perderlo si falla la contraseña
      await updateDoc(userDocRef, { phone: phone.trim() });

      if (password) {
        await updatePassword(currentUser, password);
      }

      return { success: true };
    } catch (error) {
      console.error("Error completando perfil:", error);
      return { success: false, error: error.message };
    }
  }

  // Método para login con Google
  async loginWithGoogle() {
    try {
      const googleProvider = new GoogleAuthProvider();
      const userCredential = await signInWithPopup(auth, googleProvider);
      const user = userCredential.user;

      const profile = await ensureUserDoc(user, {
        name: user.displayName || "",
        photoURL: user.photoURL || null,
      });

      // Solo hay que completar datos si falta el teléfono, que es lo que
      // se necesita para reservar.
      return {
        success: true,
        user,
        needsProfile: !profile.phone,
      };
    } catch (error) {
      console.error("Error en login con Google:", error);

      if (error?.code === "auth/popup-closed-by-user") {
        return {
          success: false,
          error: "Inicio de sesión cancelado. Si quieres, vuelve a intentarlo.",
          canceledByUser: true,
        };
      }

      if (error?.code === "auth/popup-blocked") {
        return {
          success: false,
          error:
            "El navegador bloqueó la ventana de Google. Comprueba la configuración de popups e inténtalo de nuevo.",
        };
      }

      if (error?.code === "auth/cancelled-popup-request") {
        return {
          success: false,
          error:
            "Ya hay un intento de inicio de sesión en curso. Por favor, inténtalo de nuevo.",
        };
      }

      return {
        success: false,
        error: error.message || "Error al iniciar sesión con Google.",
      };
    }
  }

  // Solicita un código de recuperación. El código lo genera y guarda la
  // Cloud Function; el navegador solo envía el email.
  async requestPasswordReset(email) {
    try {
      const response = await fetch(
        "https://us-central1-digitalizacion-tsinge-fusion.cloudfunctions.net/sendPasswordResetEmail",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        },
      );

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        return {
          success: false,
          error: data?.error || "Error al enviar el email de recuperación",
        };
      }

      return { success: true, message: data?.message };
    } catch (error) {
      console.error(
        "Error solicitando la recuperación de contraseña:",
        error.message,
      );
      return { success: false, error: error.message };
    }
  }

  // Método para validar token y resetear contraseña
  async resetPasswordWithToken(email, token, newPassword) {
    try {
      // La Cloud Function valida el token y cambia la contraseña con Admin SDK.
      const response = await fetch(
        "https://us-central1-digitalizacion-tsinge-fusion.cloudfunctions.net/resetPasswordWithToken",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: email,
            newPassword: newPassword,
            token: token.toUpperCase(),
          }),
        },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        console.error(
          "Error reseteando contraseña:",
          errorData || response.statusText,
        );
        return {
          success: false,
          error: errorData?.error || "Error al resetear la contraseña",
        };
      }

      const data = await response.json().catch(() => ({}));

      // El Cloud Function se encarga de eliminar el documento de reset
      // No necesitamos eliminarlo desde el cliente

      return {
        success: true,
        message: data.message || "Contraseña actualizada exitosamente",
      };
    } catch (error) {
      console.error("❌ Error validando token:", error.message);
      return { success: false, error: error.message };
    }
  }
}

const authService = new AuthService();
export default authService;
