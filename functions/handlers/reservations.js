// handlers/reservations.js
// Funciones relacionadas con reservas: notificaciones, triggers, confirmación
// por token y verificación de No-Shows.
//
// Las funciones de correo reciben solo el id de la reserva y leen el resto de
// Firestore, para que nadie pueda usarlas para mandar correos inventados.

const crypto = require("crypto");
const { onRequest, HttpsError } = require("firebase-functions/https");
const { onDocumentWritten } = require("firebase-functions/firestore");
const { onSchedule } = require("firebase-functions/scheduler");
const { admin, db, logger } = require("../lib/firebase");
const {
  transporter,
  EMAIL_STYLES,
  EMAIL_INLINE,
  buildReservationStatusEmailHtml,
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

const CONFIRMATION_TTL_HOURS = 24;

// Lee la reserva y comprueba que quien llama es su dueño o un administrador.
async function loadReservationForCaller(req) {
  const caller = await getRequestUser(req);
  const reservationId = String(req.body?.reservationId || "").trim();
  if (!reservationId) {
    throw new HttpsError("invalid-argument", "Falta el id de la reserva");
  }

  const ref = db.collection("reservations").doc(reservationId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", "La reserva no existe");
  }

  const reservation = snap.data();
  const callerIsAdmin = await isAdmin(caller.uid);
  if (!callerIsAdmin && reservation.userId !== caller.uid) {
    throw new HttpsError(
      "permission-denied",
      "No puedes gestionar esta reserva",
    );
  }

  return { ref, reservation, callerIsAdmin };
}

// El correo va siempre a la cuenta dueña de la reserva, no a una dirección
// que mande el navegador.
async function getRecipientEmail(reservation) {
  if (reservation.userId) {
    try {
      const user = await admin.auth().getUser(reservation.userId);
      if (user.email) return user.email;
    } catch {
      logger.warn("No se encontró el usuario de la reserva", {
        userId: reservation.userId,
      });
    }
  }
  return reservation.userEmail || reservation.email || null;
}

const formatDate = (value) => {
  if (!value) return "";
  if (typeof value.toDate === "function") {
    return value.toDate().toLocaleDateString("es-ES", {
      timeZone: "Europe/Madrid",
    });
  }
  return String(value);
};

async function getTableLabel(reservation) {
  const ids =
    Array.isArray(reservation.tableIds) && reservation.tableIds.length
      ? reservation.tableIds
      : reservation.tableId
        ? [reservation.tableId]
        : [];
  if (!ids.length) return "Por asignar";

  const snaps = await Promise.all(
    ids.map((id) => db.collection("tables").doc(String(id)).get()),
  );
  return snaps
    .map((snap, i) => (snap.exists && snap.data().tableNumber) || ids[i])
    .join(", ");
}

async function buildReservationDetails(reservation, recipientEmail) {
  return {
    userName:
      reservation.userName || reservation.name || recipientEmail.split("@")[0],
    date: formatDate(reservation.reservationDate || reservation.date),
    time: reservation.reservationTime || reservation.time || "",
    numberOfPeople: reservation.numberOfPeople ?? reservation.peopleCount ?? "",
    table: await getTableLabel(reservation),
    specialRequests: reservation.specialRequests || "",
  };
}

// Avisa al cliente cuando su reserva pasa a confirmada o cancelada.
// Solo se envía una vez por cada estado.
const sendReservationStatusNotification = onRequest(
  HTTP_OPTIONS,
  async (req, res) => {
    if (!requireMethod(req, res, "POST")) return;

    try {
      const { ref, reservation, callerIsAdmin } =
        await loadReservationForCaller(req);
      const status = reservation.status;

      if (!["confirmada", "cancelada"].includes(status)) {
        throw new HttpsError(
          "failed-precondition",
          "La reserva no está confirmada ni cancelada",
        );
      }
      // El comensal solo puede cancelar; confirmar es cosa del restaurante.
      if (!callerIsAdmin && status !== "cancelada") {
        throw new HttpsError("permission-denied", "No puedes hacer este aviso");
      }
      if (reservation.notifiedStatus === status) {
        res.status(200).json({ success: true, alreadySent: true });
        return;
      }

      const email = await getRecipientEmail(reservation);
      if (!email) {
        throw new HttpsError(
          "failed-precondition",
          "La reserva no tiene email",
        );
      }

      const details = await buildReservationDetails(reservation, email);
      await transporter.sendMail({
        to: email,
        subject:
          status === "confirmada"
            ? "✅ Tu reserva ha sido confirmada"
            : "❌ Tu reserva ha sido cancelada",
        html: buildReservationStatusEmailHtml({
          name: details.userName,
          status,
          reservationDetails: details,
        }),
      });
      await ref.update({ notifiedStatus: status });

      logger.info("Aviso de estado de reserva enviado", {
        reservationId: ref.id,
        status,
      });
      res.status(200).json({ success: true });
    } catch (error) {
      sendError(res, logger, error, "No se pudo enviar el aviso de la reserva");
    }
  },
);

// TRIGGER: cuando se escribe una reserva → actualizar campo reservationCount
const onReservationWrite = onDocumentWritten(
  "reservations/{reservationId}",
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();

    // Determinar que mesa(s) afectar
    const tableIdBefore = before?.tableId || null;
    const tableIdAfter = after?.tableId || null;

    // Funcion para recalcular el numero de reservas activas de una mesa
    const updateTableCount = async (tableId) => {
      if (!tableId) return;
      try {
        const snap = await db
          .collection("reservations")
          .where("tableId", "==", tableId)
          .where("status", "!=", "cancelada")
          .get();

        await db.collection("tables").doc(tableId).update({
          reservationCount: snap.size,
        });

        logger.info("Mesa actualizada:", {
          tableId,
          reservationCount: snap.size,
        });
      } catch (err) {
        logger.error("Error actualizando mesa:", { tableId, err: err.message });
      }
    };

    // Actualizar la mesa anterior (si cambio de mesa)
    if (tableIdBefore && tableIdBefore !== tableIdAfter) {
      await updateTableCount(tableIdBefore);
    }
    // Actualizar la mesa nueva/actual
    if (tableIdAfter) {
      await updateTableCount(tableIdAfter);
    }
  },
);

// Envía al cliente el enlace para confirmar una reserva pendiente.
// El token se genera aquí y solo lo conoce el destinatario del correo.
const sendReservationConfirmation = onRequest(
  HTTP_OPTIONS,
  async (req, res) => {
    if (!requireMethod(req, res, "POST")) return;

    try {
      const { ref, reservation } = await loadReservationForCaller(req);

      if (reservation.status !== "pendiente") {
        throw new HttpsError(
          "failed-precondition",
          "La reserva no está pendiente de confirmar",
        );
      }

      const existing = await db
        .collection("reservationConfirmations")
        .where("reservationId", "==", ref.id)
        .limit(1)
        .get();
      if (!existing.empty) {
        res.status(200).json({ success: true, alreadySent: true });
        return;
      }

      const email = await getRecipientEmail(reservation);
      if (!email) {
        throw new HttpsError(
          "failed-precondition",
          "La reserva no tiene email",
        );
      }

      const token = crypto.randomBytes(32).toString("hex");
      await db.collection("reservationConfirmations").add({
        reservationId: ref.id,
        email,
        token,
        used: false,
        createdAt: admin.firestore.Timestamp.now(),
      });

      const details = await buildReservationDetails(reservation, email);
      const confirmationLink = `${APP_URL}/confirm-reservation?token=${token}`;
      const emailHtml = `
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
              <h1 style="${EMAIL_INLINE.title}">Confirma tu reserva 📅</h1>
            </div>
            <div class="content" style="${EMAIL_INLINE.content}">
            <p>Hola ${escapeHtml(details.userName)},</p>
            <p>Tu reserva en <strong>Tsinghe Cocina Fusión</strong> ha sido registrada.</p>

            <div class="reservation-details" style="${EMAIL_INLINE.panel}">
              <h3>Detalles de tu reserva:</h3>
              <p><strong>Fecha:</strong> ${escapeHtml(details.date)}</p>
              <p><strong>Hora:</strong> ${escapeHtml(details.time)}</p>
              <p><strong>Personas:</strong> ${escapeHtml(details.numberOfPeople)}</p>
              <p><strong>Mesa:</strong> ${escapeHtml(details.table)}</p>
              ${details.specialRequests ? `<p><strong>Solicitudes especiales:</strong> ${escapeHtml(details.specialRequests)}</p>` : ""}
            </div>

            <p>Para confirmar tu reserva, haz clic en el botón de abajo:</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${confirmationLink}" class="button" style="${EMAIL_INLINE.button}">Confirmar reserva</a>
            </div>

            <p class="muted" style="${EMAIL_INLINE.muted} margin-top: 30px;">
              O copia este enlace en tu navegador:<br>
              <small class="link-copy">${confirmationLink}</small>
            </p>

            <p class="muted" style="${EMAIL_INLINE.muted}">
              El enlace caduca en ${CONFIRMATION_TTL_HOURS} horas. Si no realizaste esta reserva, ignora este email.
            </p>

            </div>
            <div class="footer" style="${EMAIL_INLINE.footer}">
              <p style="${EMAIL_INLINE.footerText}">
                Tsinghe Cocina Fusión - Auténtica Cocina China<br>
                © 2026 Todos los derechos reservados
              </p>
            </div>
          </div>
        </body>
        </html>
      `;

      await transporter.sendMail({
        to: email,
        subject: "📅 Confirma tu reserva en Tsinghe Cocina Fusión",
        html: emailHtml,
      });

      logger.info("Enlace de confirmación enviado", { reservationId: ref.id });
      res.status(200).json({ success: true });
    } catch (error) {
      sendError(
        res,
        logger,
        error,
        "No se pudo enviar el correo de confirmación",
      );
    }
  },
);

// Confirma la reserva cuando el cliente abre el enlace del correo.
const confirmReservationToken = onRequest(HTTP_OPTIONS, async (req, res) => {
  if (!requireMethod(req, res, "POST")) return;

  try {
    const token = String(req.body?.token || "").trim();
    if (!token) {
      throw new HttpsError("invalid-argument", "Token es obligatorio");
    }

    const snapshot = await db
      .collection("reservationConfirmations")
      .where("token", "==", token)
      .where("used", "==", false)
      .limit(1)
      .get();

    if (snapshot.empty) {
      throw new HttpsError(
        "invalid-argument",
        "Token no válido o ya fue usado",
      );
    }

    const tokenDoc = snapshot.docs[0];
    const tokenData = tokenDoc.data();

    const expiresAt =
      tokenData.createdAt.toMillis() + CONFIRMATION_TTL_HOURS * 3600 * 1000;
    if (Date.now() > expiresAt) {
      throw new HttpsError("invalid-argument", "El token ha expirado");
    }

    const reservationRef = db
      .collection("reservations")
      .doc(tokenData.reservationId);
    const reservationSnap = await reservationRef.get();
    if (!reservationSnap.exists) {
      throw new HttpsError("not-found", "La reserva ya no existe");
    }
    if (reservationSnap.data().status !== "pendiente") {
      throw new HttpsError(
        "failed-precondition",
        "La reserva ya no está pendiente",
      );
    }

    const now = admin.firestore.Timestamp.now();
    const batch = db.batch();
    batch.update(tokenDoc.ref, { used: true, usedAt: now });
    batch.update(reservationRef, { status: "confirmada", confirmedAt: now });
    await batch.commit();

    const userQuery = await db
      .collection("users")
      .where("email", "==", tokenData.email)
      .limit(1)
      .get();
    const userExists = !userQuery.empty;

    logger.info("Reserva confirmada con token", {
      reservationId: tokenData.reservationId,
    });

    res.status(200).json({
      success: true,
      email: tokenData.email,
      userExists,
      registerUrl: userExists
        ? null
        : `${APP_URL}/register?email=${encodeURIComponent(tokenData.email)}`,
      message: userExists
        ? "Reserva confirmada exitosamente"
        : "Reserva confirmada. Crea tu perfil para gestionar tus reservas",
    });
  } catch (error) {
    sendError(res, logger, error, "No se pudo confirmar la reserva");
  }
});

// SCHEDULED: verificar No-Show cada 15 minutos
// Se ejecuta cada 15 minutos via Pub/Sub
// Marca como "no-asistió" las reservas confirmadas cuya hora pasó
// sin que el usuario confirmara en persona
const checkNoShows = onSchedule(
  {
    schedule: "every 15 minutes",
    region: "us-central1",
    timeout: "60s",
  },
  async () => {
    logger.info("Iniciando verificación de No-Shows...");

    try {
      const now = admin.firestore.Timestamp.now();

      // Buscar reservas confirmadas cuya hora ya pasó
      const snapshot = await db
        .collection("reservations")
        .where("status", "==", "confirmada")
        .get();

      let noShowCount = 0;
      const noShowReservations = [];

      for (const doc of snapshot.docs) {
        const reservation = doc.data();

        // Convertir la fecha de la reserva a objeto Date
        const reservationDate = reservation.date.toDate
          ? reservation.date.toDate()
          : new Date(reservation.date);

        // Combinar fecha + hora de la reserva
        const [hours, minutes] = (reservation.time || "20:00").split(":");
        reservationDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);

        // Añadir 15 minutos de gracia
        const graceTime = new Date(reservationDate.getTime() + 15 * 60 * 1000);

        // Si pasó la hora + 15 min de gracia, marcar como no-asistió
        if (now.toDate() > graceTime) {
          await doc.ref.update({
            status: "no-asistio",
            noShowAt: admin.firestore.Timestamp.now(),
            noShowReason:
              "No confirmado en persona dentro de los 15 minutos de gracia",
          });

          noShowCount++;
          noShowReservations.push({
            reservationId: doc.id,
            email: reservation.email,
            tableId: reservation.tableId,
            date: reservation.date,
            time: reservation.time,
          });

          logger.info("Reserva marcada como no-asistió:", {
            reservationId: doc.id,
            email: reservation.email,
          });
        }
      }

      logger.info("Verificación de No-Shows completada:", {
        totalCheck: snapshot.size,
        noShowsFound: noShowCount,
      });

      return {
        success: true,
        checked: snapshot.size,
        noShowsMarked: noShowCount,
        noShowReservations,
      };
    } catch (error) {
      logger.error("Error en verificación de No-Shows:", error);
      throw error;
    }
  },
);

module.exports = {
  sendReservationStatusNotification,
  onReservationWrite,
  sendReservationConfirmation,
  confirmReservationToken,
  checkNoShows,
};
