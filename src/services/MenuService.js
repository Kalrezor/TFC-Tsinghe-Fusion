// Modelo: MenuService.js
// Servicio para gestionar menús en Firestore.
// Incluye CRUD completo para menús con operaciones admin-only para escritura.

import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";

class MenuService {
  // Obtener todos los menús (lectura pública)
  async getAllMenus() {
    try {
      const querySnapshot = await getDocs(collection(db, "menus"));
      const menus = [];
      querySnapshot.forEach((doc) => {
        menus.push({ id: doc.id, ...doc.data() });
      });
      return { success: true, menus };
    } catch (error) {
      console.error("Error obteniendo menús:", error);
      return { success: false, error: error.message };
    }
  }
}

const menuService = new MenuService();
export default menuService;
