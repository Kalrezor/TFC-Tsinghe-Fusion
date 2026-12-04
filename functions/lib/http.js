// lib/http.js
// Utilidades compartidas por las funciones HTTP: orígenes permitidos,
// comprobación de sesión y escapado de texto para los correos.

const { HttpsError } = require("firebase-functions/https");
const { admin, db } = require("./firebase");

const APP_URL = "https://digitalizacion-tsinge-fusion.web.app";

// Solo la web del restaurante (y el servidor de desarrollo) puede llamar a
// las funciones desde el navegador.
const ALLOWED_ORIGINS = [
  APP_URL,
  "https://digitalizacion-tsinge-fusion.firebaseapp.com",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

const HTTP_OPTIONS = {
  region: "us-central1",
  cors: ALLOWED_ORIGINS,
  invoker: "public",
};

// Devuelve el usuario que hace la petición a partir de su ID token de
// Firebase (cabecera "Authorization: Bearer <token>").
async function getRequestUser(req) {
  const match = (req.get("Authorization") || "").match(/^Bearer (.+)$/);
  if (!match) {
    throw new HttpsError("unauthenticated", "Hace falta iniciar sesión");
  }
  try {
    return await admin.auth().verifyIdToken(match[1]);
  } catch {
    throw new HttpsError("unauthenticated", "Sesión no válida");
  }
}

async function isAdmin(uid) {
  const snap = await db.collection("users").doc(uid).get();
  return snap.exists && snap.data().role === "admin";
}

const STATUS_BY_CODE = {
  "invalid-argument": 400,
  unauthenticated: 401,
  "permission-denied": 403,
  "not-found": 404,
  "already-exists": 409,
  "failed-precondition": 409,
};

// Envía la respuesta de error adecuada. Los errores inesperados no muestran
// detalles internos al navegador.
function sendError(res, logger, error, fallbackMessage) {
  if (error instanceof HttpsError) {
    res
      .status(STATUS_BY_CODE[error.code] || 400)
      .json({ error: error.message });
    return;
  }
  logger.error(fallbackMessage, error);
  res.status(500).json({ error: fallbackMessage });
}

// Comprueba el método y responde 405 si no coincide.
function requireMethod(req, res, method) {
  if (req.method === method) return true;
  res.status(405).json({ error: "Método no permitido" });
  return false;
}

module.exports = {
  APP_URL,
  HTTP_OPTIONS,
  getRequestUser,
  isAdmin,
  sendError,
  requireMethod,
};
