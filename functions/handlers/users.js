// handlers/users.js
// Funciones relacionadas con usuarios: bienvenida, alta por el administrador
// y listado de usuarios.

const { onRequest, HttpsError } = require("firebase-functions/https");
const { onDocumentCreated } = require("firebase-functions/firestore");
const { admin, db, logger } = require("../lib/firebase");
const {
  transporter,
  EMAIL_STYLES,
  EMAIL_INLINE,
  buildWelcomeEmailHtml,
  escapeHtml,
} = require("../lib/email");
const {
  APP_URL,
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

      // Las cuentas que crea el administrador ya reciben su propio correo
      if (data.createdByAdmin) return null;

      const name = data.name || String(email).split("@")[0];

      const info = await transporter.sendMail({
        to: email,
        subject: "Bienvenido a Tsinghe Cocina Fusion",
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
      admin.auth().listUsers(1000),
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

// El administrador da de alta a un cliente (por ejemplo, al reservar por
// teléfono). Se crea la cuenta sin contraseña y se le envía un correo para
// que la elija con el código de recuperación.
const sendVerificationEmail = onRequest(HTTP_OPTIONS, async (req, res) => {
  if (!requireMethod(req, res, "POST")) return;

  try {
    const caller = await getRequestUser(req);
    if (!(await isAdmin(caller.uid))) {
      throw new HttpsError("permission-denied", "Solo administradores");
    }

    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const name = String(req.body?.name || "").trim() || email.split("@")[0];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new HttpsError("invalid-argument", "Email no válido");
    }

    let userRecord;
    try {
      userRecord = await admin.auth().createUser({ email, displayName: name });
    } catch (error) {
      if (error.code === "auth/email-already-exists") {
        throw new HttpsError("already-exists", "Este email ya está registrado");
      }
      throw error;
    }

    await db.collection("users").doc(userRecord.uid).set({
      email,
      name,
      role: "comensal",
      status: "active",
      createdByAdmin: true,
      createdAt: admin.firestore.Timestamp.now(),
    });

    const setupLink = `${APP_URL}/forgot-password?email=${encodeURIComponent(email)}`;
    await transporter.sendMail({
      to: email,
      subject: "Activa tu cuenta - Tsinghe Cocina Fusión",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            ${EMAIL_STYLES}
          </style>
        </head>
        <body style="${EMAIL_INLINE.body}">
          <div class="container" style="${EMAIL_INLINE.container}">
            <div class="header" style="${EMAIL_INLINE.header}">
              <h1 style="${EMAIL_INLINE.title}">🍜 Tsinghe Cocina Fusión</h1>
            </div>
            <div class="content" style="${EMAIL_INLINE.content}">
              <h2 style="${EMAIL_INLINE.subtitle}">¡Hola ${escapeHtml(name)}!</h2>
              <p>El restaurante <strong>Tsinghe Cocina Fusión</strong> te ha creado una cuenta para gestionar tus reservas.</p>

              <div class="info-box" style="${EMAIL_INLINE.panel}">
                <strong>Para activarla, elige tu contraseña:</strong>
                <ul>
                  <li>Abre el enlace de abajo.</li>
                  <li>Pide el código de recuperación y te llegará por correo.</li>
                  <li>Introdúcelo junto con tu nueva contraseña.</li>
                </ul>
              </div>

              <a href="${setupLink}" class="button" style="${EMAIL_INLINE.button}">Elegir mi contraseña</a>

              <p class="muted" style="${EMAIL_INLINE.muted} margin-top: 30px;">
                Si no conoces el restaurante, puedes ignorar este mensaje.
              </p>
            </div>
            <div class="footer" style="${EMAIL_INLINE.footer}">
              <p style="${EMAIL_INLINE.footerText}">© 2026 Tsinghe Cocina Fusión. Todos los derechos reservados.</p>
            </div>
          </div>
        </body>
        </html>
      `,
    });

    logger.info("Cuenta creada por el administrador", { uid: userRecord.uid });
    res.status(200).json({ success: true, uid: userRecord.uid });
  } catch (error) {
    sendError(res, logger, error, "No se pudo crear la cuenta");
  }
});

module.exports = {
  onUserCreated,
  listUsersAdmin,
  sendVerificationEmail,
};
