// Modelo: UserService.js
// Servicio para gestionar usuarios en Firestore.
// Incluye CRUD básico para usuarios.

import { collection, getDocs } from "firebase/firestore";
import { auth, db } from "../firebase";
import { callFunction } from "./cloudFunctions";

class UserService {
  // Obtener todos los usuarios
  async getAllUsers() {
    try {
      const querySnapshot = await getDocs(collection(db, "users"));
      const users = [];
      querySnapshot.forEach((doc) => {
        users.push({ id: doc.id, ...doc.data() });
      });

      if (users.length > 0) {
        return { success: true, users };
      }

      return this.getAllUsersFromAuth();
    } catch (error) {
      console.error("Error obteniendo usuarios:", error);
      return this.getAllUsersFromAuth();
    }
  }

  async getAllUsersFromAuth() {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        return { success: false, error: "Usuario no autenticado" };
      }

      const { ok, data } = await callFunction("listUsersAdmin", {
        method: "GET",
      });
      if (!ok) {
        return {
          success: false,
          error: data?.error || "Error obteniendo usuarios de Firebase Auth",
        };
      }

      return { success: true, users: data.users || [] };
    } catch (error) {
      console.error("Error obteniendo usuarios de Auth:", error);
      return { success: false, error: error.message };
    }
  }
}

const userService = new UserService();
export default userService;
