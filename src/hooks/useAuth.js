// Controlador: useAuth.js
// Sesión del usuario y su ficha de Firestore (users/{uid}): rol y nombre.
// La ficha se escucha en tiempo real, así que los cambios (por ejemplo, la
// ficha que se crea justo después del registro) se ven sin recargar.

import { useState, useEffect } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase";
import AuthService from "../services/AuthService";

const useAuth = () => {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  // Ficha de Firestore junto al uid al que pertenece, para no mezclar la
  // de una sesión anterior con la actual.
  const [profile, setProfile] = useState({ uid: null, data: null });
  const [error, setError] = useState(null);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const uid = user?.uid || null;

  useEffect(() => {
    if (!uid) {
      setProfile({ uid: null, data: null });
      return undefined;
    }

    return onSnapshot(
      doc(db, "users", uid),
      (snap) => setProfile({ uid, data: snap.exists() ? snap.data() : null }),
      (err) => {
        console.error("Error leyendo la ficha del usuario:", err);
        setProfile({ uid, data: null });
      },
    );
  }, [uid]);

  const profileLoaded = !uid || profile.uid === uid;
  const data = profileLoaded ? profile.data : null;

  const logout = async () => {
    const result = await AuthService.logout();
    if (!result.success) setError(result.error);
  };

  return {
    user,
    userName: data?.name || user?.displayName || null,
    userEmail: user?.email || null,
    role: uid ? (data?.role === "admin" ? "admin" : "comensal") : null,
    // initializing: aún no se sabe si hay sesión (solo al arrancar la app).
    // loading: además se está leyendo la ficha del usuario.
    initializing: !authReady,
    loading: !authReady || !profileLoaded,
    error,
    logout,
  };
};

export default useAuth;
