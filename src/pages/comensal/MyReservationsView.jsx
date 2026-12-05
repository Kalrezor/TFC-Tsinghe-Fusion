import React, { useEffect, useState } from "react";
import useReservations from "../../hooks/useReservations";
import ReservationTableService from "../../services/ReservationTableService";
import TableService from "../../services/TableService";
import {
  RESERVATION_STATUS,
  getStatusLabel,
} from "../../services/reservationConstants";

// Solo se pueden cancelar las reservas pendientes o confirmadas que aún no
// han pasado.
const canCancel = (reservation) => {
  if (
    ![RESERVATION_STATUS.PENDING, RESERVATION_STATUS.CONFIRMED].includes(
      reservation.status,
    )
  ) {
    return false;
  }
  const date = reservation.date || reservation.reservationDate;
  const time = reservation.time || reservation.reservationTime || "00:00";
  if (!date) return false;
  return new Date(`${date}T${time}`) > new Date();
};

const MyReservationsView = ({ userId }) => {
  const { reservations, loading, error } = useReservations(userId);
  const [cancelingId, setCancelingId] = useState(null);
  const [cancelError, setCancelError] = useState(null);
  const [tableNumbers, setTableNumbers] = useState({});

  // Números de mesa para no enseñar el id interno ("m1")
  useEffect(() => {
    let active = true;
    TableService.getTableNumberMap().then((map) => {
      if (active) setTableNumbers(map);
    });
    return () => {
      active = false;
    };
  }, []);

  // La lista se actualiza sola al cambiar el estado (escucha en tiempo real).
  const handleCancel = async (reservation) => {
    const confirmed = window.confirm(
      "¿Seguro que quieres cancelar esta reserva? Esta acción no se puede deshacer.",
    );
    if (!confirmed) return;

    setCancelingId(reservation.id);
    setCancelError(null);
    const result = await ReservationTableService.updateReservation(
      reservation.id,
      { status: RESERVATION_STATUS.CANCELED },
    );
    setCancelingId(null);
    if (!result.success) {
      setCancelError("No se pudo cancelar la reserva. Inténtalo de nuevo.");
    }
  };

  if (loading) {
    return (
      <div className="my-reservations-loading">Cargando tus reservas...</div>
    );
  }

  return (
    <div className="my-reservations-page">
      <h2 className="my-reservations-title">Mis Reservas</h2>

      {error && <div className="my-reservations-error">{error}</div>}
      {cancelError && (
        <div className="my-reservations-error">{cancelError}</div>
      )}

      {reservations.length === 0 ? (
        <div className="my-reservations-empty">
          Aún no tienes reservas. Puedes crear una nueva desde la sección
          "Reservas".
        </div>
      ) : (
        <div className="my-reservations-grid">
          {reservations
            .sort(
              (a, b) =>
                a.date.localeCompare(b.date) || a.time.localeCompare(b.time),
            )
            .map((reservation) => {
              const assignedTables = Array.isArray(reservation.tableIds)
                ? reservation.tableIds
                : reservation.tableId
                  ? [reservation.tableId]
                  : [];

              return (
                <div key={reservation.id} className="my-reservation-card">
                  <div>
                    <div className="my-reservation-title-row">
                      <h3 className="my-reservation-card-title">
                        Reserva {reservation.id.slice(-6).toUpperCase()}
                      </h3>
                      <span style={statusBadge(reservation.status)}>
                        {getStatusLabel(reservation.status)}
                      </span>
                    </div>
                    <p className="my-reservation-meta">
                      <strong>Fecha:</strong>{" "}
                      {reservation.date || reservation.reservationDate}
                    </p>
                    <p className="my-reservation-meta">
                      <strong>Hora:</strong>{" "}
                      {reservation.time || reservation.reservationTime}
                    </p>
                    <p className="my-reservation-meta">
                      <strong>Personas:</strong>{" "}
                      {reservation.peopleCount || reservation.numberOfPeople}
                    </p>
                    <p className="my-reservation-meta">
                      <strong>
                        {assignedTables.length > 1 ? "Mesas:" : "Mesa:"}
                      </strong>{" "}
                      {assignedTables.length > 0
                        ? assignedTables
                            .map((id) => tableNumbers[id] || id)
                            .join(", ")
                        : "Pendiente"}
                    </p>
                    {reservation.specialRequests && (
                      <p className="my-reservation-meta">
                        <strong>Solicitudes:</strong>{" "}
                        {reservation.specialRequests}
                      </p>
                    )}
                  </div>
                  {canCancel(reservation) && (
                    <button
                      type="button"
                      className="my-reservation-cancel"
                      onClick={() => handleCancel(reservation)}
                      disabled={cancelingId === reservation.id}
                    >
                      {cancelingId === reservation.id
                        ? "Cancelando..."
                        : "Cancelar reserva"}
                    </button>
                  )}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
};

const BADGE_COLORS = {
  confirmada: { background: "#d4edda", color: "#155724" },
  cancelada: { background: "#f8d7da", color: "#721c24" },
  pendiente: { background: "#fff3cd", color: "#856404" },
  asistio: { background: "#d1ecf1", color: "#0c5460" },
  "no-asistio": { background: "#e2e3e5", color: "#383d41" },
};

const statusBadge = (status) => ({
  ...(BADGE_COLORS[status] || BADGE_COLORS.pendiente),
  padding: "6px 10px",
  borderRadius: "999px",
  fontSize: "12px",
});

export default MyReservationsView;
