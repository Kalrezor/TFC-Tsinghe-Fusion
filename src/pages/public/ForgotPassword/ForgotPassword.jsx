// Vista: ForgotPassword.js
// Recuperación de contraseña con código
// También se usa para completar el perfil tras entrar con Google:
// teléfono obligatorio y contraseña opcional

import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import {
  toastSuccess,
  toastError,
  toastInfo,
} from "../../../services/ToastService/ToastService";
import AuthService from "../../../services/AuthService";
import styles from "./ForgotPassword.module.css";

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialEmail = searchParams.get("email") || "";
  const isGoogleSetup = searchParams.get("setup") === "google";

  const [email, setEmail] = useState(initialEmail);
  const [phone, setPhone] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [, setError] = useState(null);
  const [step, setStep] = useState(isGoogleSetup ? 2 : 1);

  const validateEmail = (emailValue) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(emailValue);
  };

  const getPasswordErrorMessage = (err) => {
    const message =
      typeof err === "string" ? err : err?.message || err?.error || "";
    const code = err?.code || err?.errorCode || "";

    if (
      code === "auth/weak-password" ||
      message.includes("auth/weak-password")
    ) {
      return "La contraseña debe tener al menos 6 caracteres";
    }

    return message || "Error inesperado";
  };

  const requestToken = async (emailValue) => {
    setLoading(true);
    try {
      await AuthService.requestPasswordReset(emailValue);
      setStep(2);
      toastSuccess("Si el email está registrado, recibirás un código");
    } catch {
      setStep(2);
      toastInfo(
        "Si hay una cuenta registrada, recibirás el código en tu email.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isGoogleSetup) return;
    const currentUser = AuthService.getCurrentUser();
    if (currentUser?.email) {
      setEmail(currentUser.email);
    }
  }, [isGoogleSetup]);

  const handleRequestToken = async (e) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      toastError("Por favor ingresa tu email");
      return;
    }

    if (!validateEmail(email)) {
      toastError("Por favor ingresa un email válido");
      return;
    }

    await requestToken(email);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError(null);

    if (!isGoogleSetup && !token.trim()) {
      toastError("Introduce el código recibido en tu email");
      return;
    }

    if (!isGoogleSetup && token.trim().length !== 6) {
      toastError("El código debe tener 6 caracteres");
      return;
    }

    if (isGoogleSetup) {
      if (!phone.trim()) {
        toastError("El número de teléfono es obligatorio");
        return;
      }
      const phoneRegex = /^\+?[0-9\s\-()]{7,15}$/;
      if (!phoneRegex.test(phone.trim())) {
        toastError("Por favor ingresa un número de teléfono válido");
        return;
      }
    }

    // Al completar el perfil de Google la contraseña es opcional
    const passwordRequired = !isGoogleSetup || newPassword || confirmPassword;
    if (passwordRequired) {
      if (!newPassword) {
        toastError("Ingresa una nueva contraseña");
        return;
      }

      if (newPassword.length < 6) {
        toastError("La contraseña debe tener al menos 6 caracteres");
        return;
      }

      if (!confirmPassword) {
        toastError("Confirma tu nueva contraseña");
        return;
      }

      if (newPassword !== confirmPassword) {
        toastError("Las contraseñas no coinciden");
        return;
      }
    }

    setLoading(true);

    try {
      const result = isGoogleSetup
        ? await AuthService.completeProfile(phone.trim(), newPassword || null)
        : await AuthService.resetPasswordWithToken(email, token, newPassword);

      if (result.success) {
        sessionStorage.removeItem("profileSetupPending");
        toastSuccess(
          isGoogleSetup
            ? "Perfil completado"
            : "Contraseña actualizada exitosamente",
        );
        setTimeout(() => {
          navigate(isGoogleSetup ? "/dashboard" : "/login");
        }, 2000);
      } else {
        toastError(getPasswordErrorMessage(result));
      }
    } catch (err) {
      toastError(getPasswordErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="editorial-auth-page">
      <div className="editorial-auth-card">
        <div className={styles.header}>
          <h1>
            {isGoogleSetup ? "Completar Registro" : "Recuperar Contraseña"}
          </h1>
          <p>
            {isGoogleSetup
              ? "Añade tu teléfono para poder reservar. La contraseña es opcional: sirve para entrar también con tu email."
              : step === 1
                ? "Introduce tu email para recibir un código"
                : "Introduce el código y tu nueva contraseña"}
          </p>
        </div>

        {step === 1 && (
          <form
            noValidate
            onSubmit={handleRequestToken}
            className={styles.form}
          >
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`btn btn-primary ${styles.fullWidthButton}`}
            >
              {loading ? "Enviando..." : "Enviar código"}
            </button>
          </form>
        )}

        {step === 2 && (
          <form
            noValidate
            onSubmit={handleResetPassword}
            className={styles.form}
          >
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isGoogleSetup}
              />
            </div>

            {isGoogleSetup && (
              <div className="form-group">
                <label>Número de Teléfono *</label>
                <input
                  type="tel"
                  placeholder="Ej: +34 600 123 456"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            )}

            {!isGoogleSetup && (
              <div className="form-group">
                <label>Código (6 caracteres)</label>
                <input
                  type="text"
                  placeholder="Ej: K7M2QX"
                  value={token}
                  onChange={(e) => setToken(e.target.value.toUpperCase())}
                  maxLength="6"
                />
                <small className={styles.tokenHint}>
                  Revisa tu email y copia el código
                </small>
              </div>
            )}

            <div className="form-group">
              <label>
                {isGoogleSetup ? "Contraseña (opcional)" : "Nueva Contraseña"}
              </label>
              <input
                type="password"
                placeholder="Mínimo 6 caracteres"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Confirmar Contraseña</label>
              <input
                type="password"
                placeholder="Repite tu contraseña"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className={`btn btn-primary ${styles.fullWidthButton}`}
            >
              {loading
                ? "Guardando..."
                : isGoogleSetup
                  ? "Guardar y continuar"
                  : "Actualizar Contraseña"}
            </button>
          </form>
        )}

        <div className="editorial-auth-links">
          {isGoogleSetup ? null : step === 1 ? (
            <>
              ¿Recuerdas tu contraseña? <Link to="/login">Inicia sesión</Link>
            </>
          ) : (
            <>
              ¿Necesitas un nuevo código?{" "}
              <button
                onClick={() => {
                  setStep(1);
                  setToken("");
                  setPhone("");
                  setNewPassword("");
                  setConfirmPassword("");
                  setError(null);
                }}
                className={styles.backButton}
              >
                Volver
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
