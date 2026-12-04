// lib/params.js
// Configuración de las Cloud Functions que no debe estar en el código.
//
//   GMAIL_USER          Cuenta de Gmail que envía los correos.
//                       Se define en functions/.env (no se sube al repositorio).
//   GMAIL_APP_PASSWORD  Contraseña de aplicación de esa cuenta.
//                       Se guarda en Secret Manager:
//                       firebase functions:secrets:set GMAIL_APP_PASSWORD

const { defineString, defineSecret } = require("firebase-functions/params");

const GMAIL_USER = defineString("GMAIL_USER");
const GMAIL_APP_PASSWORD = defineSecret("GMAIL_APP_PASSWORD");

module.exports = { GMAIL_USER, GMAIL_APP_PASSWORD };
