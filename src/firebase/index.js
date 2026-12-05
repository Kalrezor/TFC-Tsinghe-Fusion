// Configuración de Firebase.
//
// Por defecto se conecta al proyecto de la demo online; la API key se lee de
// VITE_FIREBASE_API_KEY. Para usar otro proyecto, rellena las variables
// VITE_FIREBASE_* del .env (ver .env.example). Con VITE_USE_EMULATORS=true
// (npm run demo) todo va a los emuladores locales y no hace falta ninguna
// cuenta de Firebase.

import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectStorageEmulator, getStorage } from "firebase/storage";

const env = import.meta.env;
const useEmulators = env.VITE_USE_EMULATORS === "true";

// Proyecto de la demo online. No son secretos: identifican el proyecto y la
// seguridad la ponen las reglas de Firestore y Storage.
const DEMO_PROJECT = {
  authDomain: "digitalizacion-tsinge-fusion.firebaseapp.com",
  projectId: "digitalizacion-tsinge-fusion",
  storageBucket: "digitalizacion-tsinge-fusion.firebasestorage.app",
  messagingSenderId: "887873128698",
  appId: "1:887873128698:web:d6712b585b72abd05fa143",
};

// Con los emuladores basta un id que empiece por "demo-"
const EMULATOR_PROJECT = {
  apiKey: "demo-key",
  authDomain: "demo-tsinghe.firebaseapp.com",
  projectId: "demo-tsinghe",
  storageBucket: "demo-tsinghe.appspot.com",
  appId: "demo-app",
};

const firebaseConfig = useEmulators
  ? EMULATOR_PROJECT
  : {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || DEMO_PROJECT.authDomain,
      projectId: env.VITE_FIREBASE_PROJECT_ID || DEMO_PROJECT.projectId,
      storageBucket:
        env.VITE_FIREBASE_STORAGE_BUCKET || DEMO_PROJECT.storageBucket,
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
export const functionsBaseUrl = useEmulators
  ? `http://127.0.0.1:5001/${firebaseConfig.projectId}/us-central1`
  : `https://us-central1-${firebaseConfig.projectId}.cloudfunctions.net`;

if (useEmulators) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099");
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
}
