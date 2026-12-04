// Modelo: OfferService.js
// Servicio para gestionar ofertas en Firestore.
// Incluye CRUD completo para ofertas con operaciones admin-only para escritura.

import {
  collection,
  doc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../firebase";

class OfferService {
  // Obtener todas las ofertas (lectura pública)
  async getAllOffers() {
    try {
      const querySnapshot = await getDocs(collection(db, "offers"));
      const offers = [];
      querySnapshot.forEach((doc) => {
        offers.push({ id: doc.id, ...doc.data() });
      });
      return { success: true, offers };
    } catch (error) {
      console.error("Error obteniendo ofertas:", error);
      return { success: false, error: error.message };
    }
  }

  // Obtener ofertas activas (lectura pública)
  async getActiveOffers() {
    try {
      const querySnapshot = await getDocs(collection(db, "offers"));
      const offers = [];
      const now = new Date();
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        const startDate =
          data.startDate?.toDate?.() || new Date(data.startDate);
        const endDate = data.endDate?.toDate?.() || new Date(data.endDate);
        if (data.active && startDate <= now && now <= endDate) {
          offers.push({ id: doc.id, ...data });
        }
      });
      return { success: true, offers };
    } catch (error) {
      console.error("Error obteniendo ofertas activas:", error);
      return { success: false, error: error.message };
    }
  }

  // Crear una nueva oferta (admin-only)
  async createOffer(offerData, isAdmin = false) {
    try {
      if (!isAdmin) {
        return {
          success: false,
          error: "Solo administradores pueden crear ofertas",
        };
      }
      const docRef = await addDoc(collection(db, "offers"), {
        ...offerData,
        createdAt: new Date(),
        active: true,
      });
      return { success: true, id: docRef.id };
    } catch (error) {
      console.error("Error creando oferta:", error);
      return { success: false, error: error.message };
    }
  }

  // Actualizar una oferta (admin-only)
  async updateOffer(id, offerData, isAdmin = false) {
    try {
      if (!isAdmin) {
        return {
          success: false,
          error: "Solo administradores pueden actualizar ofertas",
        };
      }
      await updateDoc(doc(db, "offers", id), {
        ...offerData,
        updatedAt: new Date(),
      });
      return { success: true };
    } catch (error) {
      console.error("Error actualizando oferta:", error);
      return { success: false, error: error.message };
    }
  }

  // Eliminar una oferta (admin-only)
  async deleteOffer(id, isAdmin = false) {
    try {
      if (!isAdmin) {
        return {
          success: false,
          error: "Solo administradores pueden eliminar ofertas",
        };
      }
      await deleteDoc(doc(db, "offers", id));
      return { success: true };
    } catch (error) {
      console.error("Error eliminando oferta:", error);
      return { success: false, error: error.message };
    }
  }
}

const offerService = new OfferService();
export default offerService;
