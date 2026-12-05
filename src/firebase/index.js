// Configuración de Firebase.
//
// Por defecto se conecta al proyecto de la demo online; la API key se lee de
// VITE_FIREBASE_API_KEY. Para usar otro proyecto, rellena las variables
// VITE_FIREBASE_* del .env (ver .env.example).

import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const env = import.meta.env;

// Proyecto de la demo online. No son secretos: identifican el proyecto y la
// seguridad la ponen las reglas de Firestore y Storage.
const DEMO_PROJECT = {
  authDomain: "digitalizacion-tsinge-fusion.firebaseapp.com",
  projectId: "digitalizacion-tsinge-fusion",
  storageBucket: "digitalizacion-tsinge-fusion.firebasestorage.app",
  messagingSenderId: "887873128698",
  appId: "1:887873128698:web:d6712b585b72abd05fa143",
};

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || DEMO_PROJECT.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || DEMO_PROJECT.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || DEMO_PROJECT.storageBucket,
  messagingSenderId:
    env.VITE_FIREBASE_MESSAGING_SENDER_ID || DEMO_PROJECT.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || DEMO_PROJECT.appId,
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
// Fotos de platos y ofertas
export const storage = getStorage(app);

// Dirección base de las Cloud Functions HTTP
export const functionsBaseUrl = `https://us-central1-${firebaseConfig.projectId}.cloudfunctions.net`;
