// lib/firebase.js
// Inicialización compartida de Firebase Admin y opciones globales.
// Se importa desde index.js antes que cualquier handler para garantizar
// que initializeApp() y setGlobalOptions() se ejecuten una sola vez.

const { setGlobalOptions } = require("firebase-functions");
const logger = require("firebase-functions/logger");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");
const { GMAIL_APP_PASSWORD } = require("./params");

initializeApp();
const db = getFirestore();
const auth = getAuth();

setGlobalOptions({
  maxInstances: 10,
  region: "us-central1",
  secrets: [GMAIL_APP_PASSWORD],
});

module.exports = { auth, db, Timestamp, logger };
