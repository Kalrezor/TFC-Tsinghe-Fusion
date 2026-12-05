// handlers/reservations.js
// Funciones relacionadas con reservas: aviso de cambio de estado, contador de
// reservas por mesa y verificación de No-Shows.
//
// Las funciones de correo reciben solo el id de la reserva y leen el resto de
// Firestore, para que nadie pueda usarlas para mandar correos inventados.

const { onRequest, HttpsError } = require("firebase-functions/https");
const { onDocumentWritten } = require("firebase-functions/firestore");
const { onSchedule } = require("firebase-functions/scheduler");
const { auth, db, logger, Timestamp } = require("../lib/firebase");
const {
  transporter,
  buildReservationStatusEmailHtml,
} = require("../lib/email");
const {
  HTTP_OPTIONS,
  getRequestUser,
  isAdmin,
  sendError,
  requireMethod,
} = require("../lib/http");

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
      const user = await auth.getUser(reservation.userId);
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
      const now = Timestamp.now();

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
            noShowAt: Timestamp.now(),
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
  checkNoShows,
};
