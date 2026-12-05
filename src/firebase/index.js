// Configuración de Firebase.
// La API key se lee de las variables de entorno (ver .env.example).

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "digitalizacion-tsinge-fusion.firebaseapp.com",
  databaseURL:
    "https://digitalizacion-tsinge-fusion-default-rtdb.firebaseio.com",
  projectId: "digitalizacion-tsinge-fusion",
  storageBucket: "digitalizacion-tsinge-fusion.firebasestorage.app",
  messagingSenderId: "887873128698",
  appId: "1:887873128698:web:d6712b585b72abd05fa143",
  measurementId: "G-YVD5CX2BMV",
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);

// Obtener la instancia de Auth
export const auth = getAuth(app);

// Obtener la instancia de Firestore
export const db = getFirestore(app);

// Obtener la instancia de Storage (fotos de platos y ofertas)
export const storage = getStorage(app);
