/**
 * SERVICIO: TableAvailabilityService.js
 *
 * Responsabilidad: Lógica completa de disponibilidad real de mesas.
 *
 * INDEPENDENCIA DE RESERVAS:
 * - Disponibilidad basada en: fecha, hora, turno, margen de 2 horas, reservas activas, capacidad
 * - El campo 'available' de la mesa indica si está ACTIVA o INACTIVA (no influye en disponibilidad real)
 *
 * FUNCIONES:
 * - getTableStatusByDateAndShift(date, shift)
 *   → Retorna todas las mesas categorizadas por estado
 *
 * - getTablesAvailabilityForTime(date, time)
 *   → Retorna estado de disponibilidad de cada mesa para una hora específica
 */

import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase";
import {
  hasTimeConflict,
  isValidReservationTime,
  getShiftFromTime,
  occupiesTable,
} from "./ReservationTableService";

class TableAvailabilityService {
  /**
   * Obtiene TODAS las mesas categorizadas por estado (libres, ocupadas, inactivas)
   * para una fecha y turno específico.
   *
   * @param {string} date - Fecha (YYYY-MM-DD)
   * @param {string} shift - Turno ('comida' | 'cena')
   * @returns {Promise} { success, tables: { active, reserved, inactive }, error }
   */
  async getTableStatusByDateAndShift(date, shift) {
    if (!date) {
      return { success: false, error: "Fecha requerida" };
    }

    try {
      // Obtener todas las mesas
      const tablesSnapshot = await getDocs(collection(db, "tables"));
      const allTables = [];
      tablesSnapshot.forEach((doc) => {
        allTables.push({ id: doc.id, ...doc.data() });
      });

      // Obtener reservas para esa fecha y turno
      // NOTA: Se necesita índice compuesto en Firestore: (reservationDate, status)
      // Ver: https://console.firebase.google.com para crear el índice
      const reservationsSnapshot = await getDocs(
        query(
          collection(db, "reservations"),
          where("reservationDate", "==", date),
          // Temporalmente se filtra el status en memoria para evitar error de índice
        ),
      );

      const reservations = [];
      reservationsSnapshot.forEach((doc) => {
        const data = doc.data();
        // Las canceladas y los no-shows no ocupan mesa
        if (occupiesTable(data.status)) {
          reservations.push({ id: doc.id, ...data });
        }
      });

      // Categorizar mesas
      const active = [];
      const reserved = [];
      const inactive = [];

      allTables.forEach((table) => {
        const isActive = table.available !== false;

        if (!isActive) {
          inactive.push({ ...table, status: "no-disponible" });
          return;
        }

        // Verificar si tiene reservas activas en este turno con conflicto horario
        const hasConflict = reservations.some((res) => {
          const resShift =
            res.shift || getShiftFromTime(res.time || res.reservationTime);
          const tableIds = Array.isArray(res.tableIds)
            ? res.tableIds
            : res.tableId
              ? [res.tableId]
              : [];

          const usesThisTable = tableIds.includes(table.id);
          const shiftMatches = resShift === shift;

          return usesThisTable && shiftMatches;
        });

        if (hasConflict) {
          reserved.push({ ...table, status: "ocupada" });
        } else {
          active.push({ ...table, status: "libre" });
        }
      });

      return {
        success: true,
        tables: {
          active: active.sort((a, b) => (a.number || 0) - (b.number || 0)),
          reserved: reserved.sort((a, b) => (a.number || 0) - (b.number || 0)),
          inactive: inactive.sort((a, b) => (a.number || 0) - (b.number || 0)),
        },
      };
    } catch (error) {
      console.error("Error obteniendo estado de mesas por turno:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Obtiene estado de disponibilidad de TODAS las mesas para una hora específica.
   *
   * @param {string} date - Fecha (YYYY-MM-DD)
   * @param {string} time - Hora (HH:MM)
   * @returns {Promise} { success, tables: [{ id, number, capacity, available, status }], error }
   */
  async getTablesAvailabilityForTime(date, time) {
    if (!date || !time) {
      return { success: false, error: "Fecha y hora requeridas" };
    }

    if (!isValidReservationTime(time)) {
      return { success: false, error: "Hora de reserva no válida" };
    }

    try {
      // Obtener todas las mesas
      const tablesSnapshot = await getDocs(collection(db, "tables"));
      const allTables = [];
      tablesSnapshot.forEach((doc) => {
        allTables.push({ id: doc.id, ...doc.data() });
      });

      // Obtener reservas para esa fecha (no canceladas)
      // NOTA: Se necesita índice compuesto en Firestore: (reservationDate, status)
      const reservationsSnapshot = await getDocs(
        query(
          collection(db, "reservations"),
          where("reservationDate", "==", date),
        ),
      );

      const reservations = [];
      reservationsSnapshot.forEach((doc) => {
        const data = doc.data();
        // Las canceladas y los no-shows no ocupan mesa
        if (occupiesTable(data.status)) {
          reservations.push({ id: doc.id, ...data });
        }
      });

      // Evaluar cada mesa
      const tablesWithStatus = allTables.map((table) => {
        const isActive = table.available !== false;

        if (!isActive) {
          return { ...table, status: "no-disponible" };
        }

        // Verificar conflicto horario
        const hasConflict = reservations.some((res) => {
          const tableIds = Array.isArray(res.tableIds)
            ? res.tableIds
            : res.tableId
              ? [res.tableId]
              : [];

          const usesThisTable = tableIds.includes(table.id);
          const resTime = res.time || res.reservationTime;

          return usesThisTable && hasTimeConflict(resTime, time);
        });

        return { ...table, status: hasConflict ? "ocupada" : "libre" };
      });

      return {
        success: true,
        tables: tablesWithStatus.sort(
          (a, b) => (a.number || 0) - (b.number || 0),
        ),
      };
    } catch (error) {
      console.error("Error obteniendo disponibilidad de mesas:", error);
      return { success: false, error: error.message };
    }
  }
}

export default new TableAvailabilityService();
