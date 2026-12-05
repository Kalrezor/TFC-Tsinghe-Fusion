// handlers/users.js
// Funciones relacionadas con usuarios: correo de bienvenida y listado de
// usuarios para el administrador.

const { onRequest, HttpsError } = require("firebase-functions/https");
const { onDocumentCreated } = require("firebase-functions/firestore");
const { auth, db, logger } = require("../lib/firebase");
const { transporter, buildWelcomeEmailHtml } = require("../lib/email");
const {
  HTTP_OPTIONS,
  getRequestUser,
  isAdmin,
  sendError,
  requireMethod,
} = require("../lib/http");

// Trigger: enviar email de bienvenida cuando se crea un documento en 'users/{uid}'
const onUserCreated = onDocumentCreated(
  {
    document: "users/{userId}",
    region: "us-central1",
  },
  async (event) => {
    try {
      const data = event.data?.data() || {};
      const email = data.email;
      if (!email) {
        logger.warn(
          "Nuevo usuario sin email en Firestore, saltando welcome email",
          { id: event.params.userId },
        );
        return null;
      }

      const name = data.name || String(email).split("@")[0];

      const info = await transporter.sendMail({
        to: email,
        subject: "Bienvenido a Tsinghe Cocina Fusión",
        html: buildWelcomeEmailHtml(name),
      });

      logger.info("EMAIL DE BIENVENIDA (trigger Firestore) enviado:", {
        to: email,
        name,
        messageId: info && info.messageId,
      });
      return null;
    } catch (err) {
      logger.error(
        "Error enviando welcome email desde trigger Firestore:",
        err,
      );
      return null;
    }
  },
);

// Listar usuarios de Firebase Auth para administradores.
const listUsersAdmin = onRequest(HTTP_OPTIONS, async (req, res) => {
  if (!requireMethod(req, res, "GET")) return;

  try {
    const caller = await getRequestUser(req);
    if (!(await isAdmin(caller.uid))) {
      throw new HttpsError("permission-denied", "Solo administradores");
    }

    const [authUsers, firestoreUsers] = await Promise.all([
      auth.listUsers(1000),
      db.collection("users").get(),
    ]);

    const firestoreById = new Map();
    const firestoreByEmail = new Map();
    firestoreUsers.forEach((doc) => {
      const data = doc.data();
      firestoreById.set(doc.id, { id: doc.id, ...data });
      if (data.email) {
        firestoreByEmail.set(String(data.email).toLowerCase(), {
          id: doc.id,
          ...data,
        });
      }
    });

    const users = authUsers.users
      .filter((userRecord) => userRecord.email)
      .map((userRecord) => {
        const firestoreUser =
          firestoreById.get(userRecord.uid) ||
          firestoreByEmail.get(String(userRecord.email).toLowerCase()) ||
          {};
        return {
          id: userRecord.uid,
          email: userRecord.email,
          name:
            firestoreUser.name ||
            userRecord.displayName ||
            userRecord.email.split("@")[0],
          displayName:
            userRecord.displayName || firestoreUser.displayName || "",
          role: firestoreUser.role || "comensal",
          emailVerified:
            firestoreUser.emailVerified ?? userRecord.emailVerified ?? false,
        };
      })
      .sort((a, b) => a.email.localeCompare(b.email));

    res.status(200).json({ success: true, users });
  } catch (error) {
    sendError(res, logger, error, "No se pudieron listar los usuarios");
  }
});

module.exports = {
  onUserCreated,
  listUsersAdmin,
};
