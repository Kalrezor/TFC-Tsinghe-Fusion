// handlers/passwords.js
// Recuperación de contraseña con código de un solo uso.
//
// 1. sendPasswordResetEmail: genera el código en el servidor, guarda su hash
//    en Firestore (passwordResets, inaccesible desde el navegador) y lo envía
//    por correo.
// 2. resetPasswordWithToken: comprueba el código y cambia la contraseña.
//
// Las respuestas no revelan si un email está registrado o no.

const crypto = require("crypto");
const { onRequest } = require("firebase-functions/https");
const { admin, db, logger } = require("../lib/firebase");
const { transporter, EMAIL_STYLES, EMAIL_INLINE } = require("../lib/email");

const CODE_LENGTH = 6;
// Sin caracteres que se confunden (0/O, 1/I/L)
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_TTL_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;
const MIN_PASSWORD_LENGTH = 6;

const GENERIC_REQUEST_MESSAGE =
  "Si hay una cuenta registrada con ese email, recibirás un código de recuperación.";
const INVALID_CODE_MESSAGE = "El código no es válido o ha caducado";

const normalizeEmail = (email) =>
  String(email || "")
    .trim()
    .toLowerCase();

const generateCode = () => {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  }
  return code;
};

const hashCode = (code) =>
  crypto
    .createHash("sha256")
    .update(String(code).trim().toUpperCase())
    .digest("hex");

const sameHash = (a, b) => {
  const bufA = Buffer.from(String(a), "hex");
  const bufB = Buffer.from(String(b), "hex");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

const setCors = (res) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type");
};

const buildResetEmailHtml = (name, code) => `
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
        <h1 style="${EMAIL_INLINE.title}">Tsinghe Cocina Fusión</h1>
      </div>
      <div class="content" style="${EMAIL_INLINE.content}">
        <h2 style="${EMAIL_INLINE.subtitle}">Recuperación de contraseña</h2>
        <p style="${EMAIL_INLINE.paragraph}">Hola ${name},</p>
        <p style="${EMAIL_INLINE.paragraph}">Hemos recibido una solicitud para restablecer tu contraseña.</p>

        <div class="info-box" style="${EMAIL_INLINE.panel}">
          <p style="${EMAIL_INLINE.paragraph}"><strong>Tu código de recuperación es:</strong></p>
          <p style="${EMAIL_INLINE.paragraph} font-size: 18px; letter-spacing: 0.15em;"><strong>${code}</strong></p>
        </div>

        <p style="${EMAIL_INLINE.paragraph}">Introdúcelo en la página de recuperación de contraseña. El código caduca en 15 minutos.</p>

        <p class="muted" style="${EMAIL_INLINE.muted} margin-top: 24px;">
          Si no solicitaste este cambio, puedes ignorar este mensaje.
        </p>
      </div>
      <div class="footer" style="${EMAIL_INLINE.footer}">
        <p style="${EMAIL_INLINE.footerText}">© 2026 Tsinghe Cocina Fusión. Todos los derechos reservados.</p>
      </div>
    </div>
  </body>
  </html>
`;

const buildPasswordChangedEmailHtml = () => `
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
        <h1 style="${EMAIL_INLINE.title}">Contraseña actualizada</h1>
      </div>
      <div class="content" style="${EMAIL_INLINE.content}">
        <p>Tu contraseña se ha actualizado correctamente.</p>
        <p>Ya puedes iniciar sesión con tu nueva contraseña en Tsinghe Cocina Fusión.</p>
        <p class="muted" style="${EMAIL_INLINE.muted}">Si no has sido tú, contacta con el restaurante lo antes posible.</p>
      </div>
      <div class="footer" style="${EMAIL_INLINE.footer}">
        <p style="${EMAIL_INLINE.footerText}">© 2026 Tsinghe Cocina Fusión. Todos los derechos reservados.</p>
      </div>
    </div>
  </body>
  </html>
`;

const sendPasswordResetEmail = onRequest(
  {
    region: "us-central1",
    cors: "*",
    invoker: "public",
  },
  async (req, res) => {
    setCors(res);

    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }

    if (req.method !== "POST") {
      res.status(405).json({ error: "Método no permitido" });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    if (!email) {
      res.status(400).json({ error: "El email es obligatorio" });
      return;
    }

    try {
      let userRecord;
      try {
        userRecord = await admin.auth().getUserByEmail(email);
      } catch (error) {
        if (error.code === "auth/user-not-found") {
          // Misma respuesta que si existiera, para no revelar cuentas
          res.status(200).json({ success: true, message: GENERIC_REQUEST_MESSAGE });
          return;
        }
        throw error;
      }

      const resetRef = db.collection("passwordResets").doc(email);
      const existing = await resetRef.get();
      const lastSent = existing.exists
        ? existing.data().createdAt?.toMillis?.() || 0
        : 0;

      if (Date.now() - lastSent < RESEND_COOLDOWN_MS) {
        res.status(200).json({ success: true, message: GENERIC_REQUEST_MESSAGE });
        return;
      }

      const code = generateCode();
      await resetRef.set({
        codeHash: hashCode(code),
        attempts: 0,
        createdAt: admin.firestore.Timestamp.now(),
        expiresAt: admin.firestore.Timestamp.fromMillis(Date.now() + CODE_TTL_MS),
      });

      const name = userRecord.displayName || email.split("@")[0];
      await transporter.sendMail({
        to: email,
        subject: "Recuperación de contraseña - Tsinghe Cocina Fusión",
        html: buildResetEmailHtml(name, code),
      });

      logger.info("Código de recuperación enviado", { to: email });
      res.status(200).json({ success: true, message: GENERIC_REQUEST_MESSAGE });
    } catch (error) {
      logger.error("Error enviando el código de recuperación:", error);
      res.status(500).json({ error: "No se pudo enviar el código de recuperación" });
    }
  },
);

const resetPasswordWithToken = onRequest(
  {
    region: "us-central1",
    cors: "*",
    invoker: "public",
  },
  async (req, res) => {
    setCors(res);

    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }

    if (req.method !== "POST") {
      res.status(405).json({ error: "Método no permitido" });
      return;
    }

    const email = normalizeEmail(req.body?.email);
    const code = String(req.body?.token || "").trim();
    const newPassword = String(req.body?.newPassword || "");

    if (!email || !code || !newPassword) {
      res.status(400).json({ error: "Email, código y nueva contraseña son obligatorios" });
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({
        error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`,
      });
      return;
    }

    try {
      const resetRef = db.collection("passwordResets").doc(email);

      // Se valida y se consume el código dentro de una transacción para que
      // dos peticiones simultáneas no puedan usar el mismo código.
      const result = await db.runTransaction(async (tx) => {
        const snap = await tx.get(resetRef);
        if (!snap.exists) return "invalid";

        const data = snap.data();
        if (data.expiresAt.toMillis() < Date.now()) {
          tx.delete(resetRef);
          return "invalid";
        }

        if (!sameHash(data.codeHash, hashCode(code))) {
          const attempts = (data.attempts || 0) + 1;
          if (attempts >= MAX_ATTEMPTS) {
            tx.delete(resetRef);
          } else {
            tx.update(resetRef, { attempts });
          }
          return "invalid";
        }

        tx.delete(resetRef);
        return "ok";
      });

      if (result !== "ok") {
        res.status(400).json({ error: INVALID_CODE_MESSAGE });
        return;
      }

      const userRecord = await admin.auth().getUserByEmail(email);
      await admin.auth().updateUser(userRecord.uid, { password: newPassword });
      logger.info("Contraseña actualizada", { uid: userRecord.uid });

      try {
        await transporter.sendMail({
          to: email,
          subject: "Tu contraseña ha sido actualizada - Tsinghe Cocina Fusión",
          html: buildPasswordChangedEmailHtml(),
        });
      } catch (emailError) {
        logger.warn("No se pudo enviar el aviso de cambio de contraseña:", emailError);
      }

      res.status(200).json({
        success: true,
        message: "Contraseña actualizada correctamente",
      });
    } catch (error) {
      logger.error("Error en resetPasswordWithToken:", error);
      res.status(500).json({ error: "No se pudo actualizar la contraseña" });
    }
  },
);

module.exports = {
  sendPasswordResetEmail,
  resetPasswordWithToken,
};
