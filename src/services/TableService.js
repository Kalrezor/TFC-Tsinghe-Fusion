// Modelo: TableService.js
// Servicio para gestionar mesas en Firestore con actualizaciones en tiempo real.
// Incluye CRUD básico para mesas.

import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
} from "firebase/firestore";
import { db } from "../firebase";
import { occupiesTable } from "./reservationConstants";
import { todayLocalDateString } from "./dateUtils";

// Firestore devuelve las mesas por id del documento; se muestran por número
const byTableNumber = (a, b) =>
  Number(a.number ?? a.tableNumber ?? Infinity) -
  Number(b.number ?? b.tableNumber ?? Infinity);

class TableService {
  // Obtener todas las mesas
  async getAllTables() {
    try {
      const querySnapshot = await getDocs(collection(db, "tables"));
      const tables = [];
      querySnapshot.forEach((doc) => {
        tables.push({ id: doc.id, ...doc.data() });
      });
      return { success: true, tables: tables.sort(byTableNumber) };
    } catch (error) {
      console.error("Error obteniendo mesas:", error);
      return { success: false, error: error.message };
    }
  }

  // { idInterno: númeroDeMesa } para mostrar "Mesa 3" en vez del id.
  // Si falla, devuelve un mapa vacío y se muestra el id como antes.
  async getTableNumberMap() {
    const result = await this.getAllTables();
    const map = {};
    if (result.success) {
      result.tables.forEach((table) => {
        map[table.id] = table.tableNumber || table.number || table.id;
      });
    }
    return map;
  }

  // Obtener mesas disponibles
  async getAvailableTables() {
    try {
      const querySnapshot = await getDocs(collection(db, "tables"));
      const tables = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.available) {
          tables.push({ id: doc.id, ...data });
        }
      });
      return { success: true, tables: tables.sort(byTableNumber) };
    } catch (error) {
      console.error("Error obteniendo mesas disponibles:", error);
      return { success: false, error: error.message };
    }
  }

  // Crear una nueva mesa
  async createTable(tableData) {
    try {
      const docRef = await addDoc(collection(db, "tables"), tableData);
      return { success: true, id: docRef.id };
    } catch (error) {
      console.error("Error creando mesa:", error);
      return { success: false, error: error.message };
    }
  }

  // Actualizar una mesa
  async updateTable(id, tableData) {
    try {
      await updateDoc(doc(db, "tables", id), tableData);
      return { success: true };
    } catch (error) {
      console.error("Error actualizando mesa:", error);
      return { success: false, error: error.message };
    }
  }

  // Eliminar una mesa
  async deleteTable(id) {
    try {
      await deleteDoc(doc(db, "tables", id));
      return { success: true };
    } catch (error) {
      console.error("Error eliminando mesa:", error);
      return { success: false, error: error.message };
    }
  }

  // Escuchar cambios en tiempo real de todas las mesas
  subscribeToAllTables(callback) {
    try {
      const unsubscribe = onSnapshot(
        collection(db, "tables"),
        (querySnapshot) => {
          const tables = [];
          querySnapshot.forEach((doc) => {
            tables.push({ id: doc.id, ...doc.data() });
          });
          callback({ success: true, tables: tables.sort(byTableNumber) });
        },
        (error) => {
          console.error("Error en listener de mesas:", error);
          callback({ success: false, error: error.message });
        },
      );
      return unsubscribe;
    } catch (error) {
      console.error("Error subscripto a mesas:", error);
      return () => {};
    }
  }

  /**
   * VALIDACIÓN: Verificar si una mesa puede ser eliminada.
   * Solo permite eliminar si NO tiene reservas futuras.
   *
   * @param {string} tableId - ID de la mesa
   * @returns {Promise} { success: boolean, canDelete: boolean, error?: string }
   */
  async canDeleteTable(tableId) {
    if (!tableId) {
      return { success: false, error: "ID de mesa requerido" };
    }

    try {
      // Obtener la mesa
      const tableDoc = await getDoc(doc(db, "tables", tableId));
      if (!tableDoc.exists()) {
        return { success: true, canDelete: true };
      }

      // Buscar reservas que usen esta mesa (sin canceladas ni no-shows)
      const reservationsSnapshot = await getDocs(
        collection(db, "reservations"),
      );
      const today = todayLocalDateString();
      let hasActiveReservations = false;

      reservationsSnapshot.forEach((doc) => {
        const reservation = doc.data();
        const reservationDate =
          reservation.reservationDate || reservation.date || "";
        const status = reservation.status || "";

        // Si tiene reservas futuras que ocupan mesa
        if (reservationDate >= today && occupiesTable(status)) {
          const tableIds = Array.isArray(reservation.tableIds)
            ? reservation.tableIds
            : reservation.tableId
              ? [reservation.tableId]
              : [];

          if (tableIds.includes(tableId)) {
            hasActiveReservations = true;
          }
        }
      });

      return {
        success: true,
        canDelete: !hasActiveReservations,
        reason: hasActiveReservations
          ? "La mesa tiene reservas futuras"
          : undefined,
      };
    } catch (error) {
      console.error("Error validando eliminación de mesa:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * BÚSQUEDA: Obtener mesas por número visible.
   *
   * @param {number} tableNumber - Número de la mesa
   * @returns {Promise} { success: boolean, table?: object, error?: string }
   */
  async getTableByNumber(tableNumber) {
    if (tableNumber === undefined || tableNumber === null) {
      return { success: false, error: "Número de mesa requerido" };
    }

    try {
      const tablesSnapshot = await getDocs(collection(db, "tables"));
      let foundTable = null;

      tablesSnapshot.forEach((doc) => {
        const data = doc.data();
        const tableNum = data.number ?? data.tableNumber;
        if (Number(tableNum) === Number(tableNumber)) {
          foundTable = { id: doc.id, ...data };
        }
      });

      if (foundTable) {
        return { success: true, table: foundTable };
      } else {
        return { success: true, table: null };
      }
    } catch (error) {
      console.error("Error buscando mesa por número:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * CREAR CON VALIDACIÓN: Crea una mesa con campos requeridos.
   *
   * @param {object} tableData - { number, capacity, available }
   * @returns {Promise} { success: boolean, id?: string, error?: string }
   */
  async createTableWithValidation(tableData) {
    if (!tableData || typeof tableData !== "object") {
      return { success: false, error: "Datos de mesa requeridos" };
    }

    const { number, tableNumber, capacity, available } = tableData;
    const normalizedNumber = number ?? tableNumber;

    // Validaciones
    if (normalizedNumber === undefined || normalizedNumber === null) {
      return { success: false, error: "Número de mesa requerido" };
    }

    if (Number(capacity) <= 0) {
      return { success: false, error: "Capacidad debe ser mayor a 0" };
    }

    // Verificar que no exista una mesa con el mismo número
    const existingTable = await this.getTableByNumber(normalizedNumber);
    if (existingTable.table) {
      return {
        success: false,
        error: `Ya existe una mesa con el número ${normalizedNumber}`,
      };
    }

    try {
      const payload = {
        number: Number(normalizedNumber),
        tableNumber: Number(normalizedNumber),
        capacity: Number(capacity),
        available: available !== false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, "tables"), payload);
      return { success: true, id: docRef.id };
    } catch (error) {
      console.error("Error creando mesa con validación:", error);
      return { success: false, error: error.message };
    }
  }
}

const tableService = new TableService();
export default tableService;
