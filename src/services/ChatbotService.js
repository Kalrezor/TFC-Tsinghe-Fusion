import chatbotContextService from "./ChatbotContextService";

const SUPPORT_PHONE =
  import.meta.env.VITE_RESTAURANT_SUPPORT_PHONE || "+34 600 123 456";

const RESTAURANT_KEYWORDS = [
  "alergeno",
  "alergenos",
  "carta",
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

const UNCLEAR_MESSAGE = `No he entendido bien la consulta. ¿Podrías hacer la pregunta nuevamente? Por ejemplo: "qué reservas hay hoy?", "qué ofertas hay?" o "qué platos tienen alérgenos?". Si necesitas ayuda directa, contacta con soporte del restaurante: ${SUPPORT_PHONE}.`;

const normalizeRole = (role) => {
  const normalized = normalizeText(role || "");
  if (["admin", "administrador", "administrator"].includes(normalized)) {
    return "admin";
  }
  return "comensal";
};

const normalizeText = (value) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const containsAny = (message, keywords) => {
  const normalized = normalizeText(message);
  return keywords.some((keyword) =>
    normalized.includes(normalizeText(keyword)),
  );
};

class ChatbotService {
  validateMessage(message, role) {
    const cleanMessage = message.trim();
    const effectiveRole = normalizeRole(role);

    if (!cleanMessage) {
      return {
        allowed: false,
        reason: UNCLEAR_MESSAGE,
      };
    }

    if (cleanMessage.length <= 2) {
      return {
        allowed: false,
        reason: UNCLEAR_MESSAGE,
      };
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

    if (!containsAny(cleanMessage, RESTAURANT_KEYWORDS)) {
      return { allowed: true };
    }

    return { allowed: true };
  }

  // Respuestas con los datos de Firestore, sin IA. El asistente con IA se
  // conectará más adelante a través de una Cloud Function.
  async sendMessage({ message, user, role, history = [] }) {
    const validation = this.validateMessage(message, role);
    if (!validation.allowed) {
      return { success: true, answer: validation.reason, blocked: true };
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
