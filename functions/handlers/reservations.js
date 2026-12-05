// handlers/reservations.js
// Funciones relacionadas con reservas: aviso al cliente cuando cambia el
// estado de su reserva. Los no-shows los marca el admin a mano.
//
// Las funciones de correo reciben solo el id de la reserva y leen el resto de
// Firestore, para que nadie pueda usarlas para mandar correos inventados.

const { onRequest, HttpsError } = require("firebase-functions/https");
const { auth, db, logger } = require("../lib/firebase");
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

module.exports = {
  sendReservationStatusNotification,
};
