/**
 * Tsinghe Cocina Fusión - Cloud Functions
 * Punto de entrada que reexporta las funciones modularizadas por dominio.
 *
 * La lógica vive en:
 *   - handlers/users.js         (bienvenida y listado admin)
 *   - handlers/passwords.js     (recuperación y reseteo de contraseña)
 *   - handlers/reservations.js  (avisos de estado de la reserva)
 *   - handlers/images.js        (recomprimir las fotos de la carta)
 *   - lib/firebase.js           (admin/db/logger y setGlobalOptions)
 *   - lib/email.js              (transporter y plantillas de correo)
 *   - lib/http.js               (CORS, sesión y errores de las funciones HTTP)
 *
 * IMPORTANTE: mantener exactamente los mismos nombres de export para no romper
 * el despliegue de las Cloud Functions.
 *
 * DEPLOY: firebase deploy --only functions
 */

// Inicializa Firebase Admin y las opciones globales una sola vez.
require("./lib/firebase");

const users = require("./handlers/users");
const passwords = require("./handlers/passwords");
const reservations = require("./handlers/reservations");
const images = require("./handlers/images");

// Usuarios
exports.onUserCreated = users.onUserCreated;
exports.listUsersAdmin = users.listUsersAdmin;

// Contraseñas
exports.sendPasswordResetEmail = passwords.sendPasswordResetEmail;
exports.resetPasswordWithToken = passwords.resetPasswordWithToken;

// Reservas
exports.sendReservationStatusNotification =
  reservations.sendReservationStatusNotification;

// Imágenes
exports.optimizeStorageImages = images.optimizeStorageImages;
