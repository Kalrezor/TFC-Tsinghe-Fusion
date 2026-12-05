// Modelo: ReservationService.js
// Servicio para gestionar reservas en Firestore

import {
  collection,
  getDocs,
  query,
  where,
  onSnapshot,
} from "firebase/firestore";
import { db } from "../firebase";

class ReservationService {
  // Obtener reservas del usuario
  async getUserReservations(userId) {
    try {
      const querySnapshot = await getDocs(
        query(collection(db, "reservations"), where("userId", "==", userId)),
      );

      const reservations = [];
      querySnapshot.forEach((doc) => {
        reservations.push({ id: doc.id, ...doc.data() });
      });

      return { success: true, reservations };
    } catch (error) {
      console.error("Error obteniendo reservas:", error);
      return { success: false, error: error.message };
    }
  }

  // Escuchar cambios en tiempo real de reservas del usuario
  subscribeToUserReservations(userId, callback) {
    try {
      const unsubscribe = onSnapshot(
        query(collection(db, "reservations"), where("userId", "==", userId)),
        (querySnapshot) => {
          const reservations = [];
          querySnapshot.forEach((doc) => {
            reservations.push({ id: doc.id, ...doc.data() });
          });
          callback({ success: true, reservations });
        },
        (error) => {
          console.error("Error en listener de reservas del usuario:", error);
          callback({ success: false, error: error.message });
        },
      );
      return unsubscribe;
    } catch (error) {
      console.error("Error subscripto a reservas del usuario:", error);
      return () => {};
    }
  }

  // Alias: getReservationsByUser (para compatibilidad con el controlador)
  async getReservationsByUser(userId) {
    return this.getUserReservations(userId);
  }

  // Obtener todas las reservas (para admin)
  async getAllReservations() {
    try {
      const querySnapshot = await getDocs(collection(db, "reservations"));
      const reservations = [];
      querySnapshot.forEach((doc) => {
        reservations.push({ id: doc.id, ...doc.data() });
      });

      return { success: true, reservations };
    } catch (error) {
      console.error("Error obteniendo reservas:", error);
      return { success: false, error: error.message };
    }
  }

  // Escuchar cambios en tiempo real de todas las reservas
  subscribeToAllReservations(callback) {
    try {
      const unsubscribe = onSnapshot(
        collection(db, "reservations"),
        (querySnapshot) => {
          const reservations = [];
          querySnapshot.forEach((doc) => {
            reservations.push({ id: doc.id, ...doc.data() });
          });
          callback({ success: true, reservations });
        },
        (error) => {
          console.error("Error en listener de reservas:", error);
          callback({ success: false, error: error.message });
        },
      );
      return unsubscribe;
    } catch (error) {
      console.error("Error subscripto a reservas:", error);
      return () => {};
    }
  }
}

const reservationService = new ReservationService();
export default reservationService;
