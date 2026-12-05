import chatbotContextService from "./ChatbotContextService";
import { CONTACT_RESTAURANT } from "./reservationConstants";

const RESTAURANT_KEYWORDS = [
  "alergeno",
  "alergenos",
  "alergia",
  "alergias",
  "carta",
  "cena",
  "comida",
  "menu",
  "mesa",
  "mesas",
  "oferta",
  "ofertas",
  "plato",
  "platos",
  "postre",
  "postres",
  "bebida",
  "bebidas",
  "entrante",
  "entrantes",
  "arroz",
  "arroces",
  "sopa",
  "sopas",
  "ensalada",
  "ensaladas",
  "fideo",
  "fideos",
  "tallarines",
  "pato",
  "pollo",
  "ternera",
  "cerdo",
  "marisco",
  "mariscos",
  "vegano",
  "vegetariano",
  "precio",
  "precios",
  "reserva",
  "reservas",
  "reservar",
  "reseva",
  "resevas",
  "restaurante",
  "tsinghe",
  "usuario",
  "usuarios",
];

const EXTERNAL_KEYWORDS = [
  "clima",
  "tiempo",
  "noticias",
  "futbol",
  "bolsa",
  "bitcoin",
  "pelicula",
  "musica",
  "capital de",
  "presidente",
];

const ADMIN_KEYWORDS = [
  "base de datos",
  "bd",
  "libres ahora",
  "mesa libre",
  "mesas libres",
  "reservas del dia",
  "todas las reservas",
  "usuarios",
];

const GREETING_KEYWORDS = ["hola", "buenas", "buenos dias", "buenas tardes"];
const COURTESY_KEYWORDS = [
  "gracias",
  "muchas gracias",
  "ok",
  "vale",
  "perfecto",
  "genial",
];

// Límites para que nadie cuelgue la pestaña con un texto enorme ni dispare
// lecturas de Firestore sin parar pulsando "Enviar".
export const MAX_MESSAGE_LENGTH = 300;
const MIN_INTERVAL_MS = 1000;
const MAX_MESSAGES_PER_MINUTE = 15;

const UNCLEAR_MESSAGE = `No he entendido bien la consulta. ¿Podrías hacer la pregunta nuevamente? Por ejemplo: "qué reservas hay hoy?", "qué ofertas hay?" o "qué platos tienen alérgenos?". Si necesitas ayuda directa, ${CONTACT_RESTAURANT}.`;

const normalizeRole = (role) => {
  const normalized = normalizeText(role || "").trim();
  if (["admin", "administrador", "administrator"].includes(normalized)) {
    return "admin";
  }
  return "comensal";
};

// Minúsculas, sin tildes y sin signos: "¡Hola, Vale!" -> " hola vale "
const normalizeText = (value) =>
  ` ${value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;

// Busca palabras o frases completas: "ok" no debe saltar con "poke" ni
// "bd" con "subdirector".
const containsAny = (message, keywords) => {
  const normalized = normalizeText(message);
  return keywords.some((keyword) =>
    normalized.includes(normalizeText(keyword)),
  );
};

class ChatbotService {
  constructor() {
    this.sentAt = [];
  }

  // Frena los envíos muy seguidos. Devuelve un aviso o null si se puede enviar.
  checkRateLimit(now = Date.now()) {
    this.sentAt = this.sentAt.filter((time) => now - time < 60000);
    const last = this.sentAt[this.sentAt.length - 1];
    if (
      (last && now - last < MIN_INTERVAL_MS) ||
      this.sentAt.length >= MAX_MESSAGES_PER_MINUTE
    ) {
      return "Has enviado muchos mensajes seguidos. Espera un momento y vuelve a preguntar.";
    }
    this.sentAt.push(now);
    return null;
  }

  validateMessage(message, role) {
    const cleanMessage = message.trim();
    const effectiveRole = normalizeRole(role);

    if (cleanMessage.length <= 2) {
      return { allowed: false, reason: UNCLEAR_MESSAGE };
    }

    if (cleanMessage.length > MAX_MESSAGE_LENGTH) {
      return {
        allowed: false,
        reason: `El mensaje es demasiado largo. Escribe la pregunta en menos de ${MAX_MESSAGE_LENGTH} caracteres.`,
      };
    }

    if (
      effectiveRole !== "admin" &&
      containsAny(cleanMessage, ADMIN_KEYWORDS)
    ) {
      return {
        allowed: false,
        reason:
          "Esa consulta contiene información interna. Desde un perfil de comensal puedo ayudarte con carta, reservas, ofertas y alérgenos.",
      };
    }

    // Si pregunta algo del restaurante se responde, aunque empiece con
    // "hola", "vale" o lleve palabras como "tiempo".
    if (containsAny(cleanMessage, RESTAURANT_KEYWORDS)) {
      return { allowed: true };
    }

    if (containsAny(cleanMessage, GREETING_KEYWORDS)) {
      return {
        allowed: false,
        reason:
          effectiveRole === "admin"
            ? "Hola. Puedo ayudarte con carta, reservas, mesas, usuarios y consultas internas del restaurante."
            : "Hola. Puedo ayudarte con la carta, alérgenos, reservas, ofertas y navegación por la web.",
      };
    }

    if (containsAny(cleanMessage, COURTESY_KEYWORDS)) {
      return {
        allowed: false,
        reason:
          "Con gusto. Si necesitas algo más, puedo ayudarte con carta, postres, alérgenos, reservas, mesas u ofertas del restaurante.",
      };
    }

    if (containsAny(cleanMessage, EXTERNAL_KEYWORDS)) {
      return {
        allowed: false,
        reason:
          "Solo puedo responder preguntas relacionadas con Tsinghe, su carta, reservas, mesas, ofertas y alérgenos.",
      };
    }

    return { allowed: true };
  }

  // Respuestas con los datos de Firestore, sin IA. Lo que cada usuario puede
  // leer lo deciden las reglas de Firestore, no este archivo.
  async sendMessage({ message, user, role, history = [] }) {
    const validation = this.validateMessage(message, role);
    if (!validation.allowed) {
      return { success: true, answer: validation.reason, blocked: true };
    }

    const rateLimitMessage = this.checkRateLimit();
    if (rateLimitMessage) {
      return { success: true, answer: rateLimitMessage, blocked: true };
    }

    const answer = await chatbotContextService.buildLocalAnswer({
      message,
      role: normalizeRole(role),
      user,
      history,
    });
    return { success: true, answer };
  }
}

const chatbotService = new ChatbotService();
export default chatbotService;
