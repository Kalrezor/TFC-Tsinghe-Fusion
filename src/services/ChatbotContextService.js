import plateService from "./PlateService";
import offerService from "./OfferService";
import reservationService from "./ReservationService";
import tableService from "./TableService";
import tableAvailabilityService from "./TableAvailabilityService";
import reservationTableService from "./ReservationTableService";
import { toLocalDateString, todayLocalDateString } from "./dateUtils";
import { getStatusLabel } from "./reservationConstants";

const normalizeText = (value = "") =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const tokenize = (value = "") =>
  normalizeText(value)
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

const levenshteinDistance = (a, b) => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const matrix = Array.from({ length: b.length + 1 }, (_, row) => [row]);
  for (let column = 0; column <= a.length; column++) {
    matrix[0][column] = column;
  }

  for (let row = 1; row <= b.length; row++) {
    for (let column = 1; column <= a.length; column++) {
      const cost = b[row - 1] === a[column - 1] ? 0 : 1;
      matrix[row][column] = Math.min(
        matrix[row - 1][column] + 1,
        matrix[row][column - 1] + 1,
        matrix[row - 1][column - 1] + cost,
      );
    }
  }

  return matrix[b.length][a.length];
};

const isSimilarWord = (word, target) => {
  const normalizedWord = normalizeText(word);
  const normalizedTarget = normalizeText(target);

  if (normalizedWord === normalizedTarget) return true;
  // Las palabras cortas ("de", "la", "mes") solo valen si son exactas: con
  // las reglas de abajo "de" pasaba por "descuento" y "la" por "libre".
  if (normalizedWord.length < 4 || normalizedTarget.length < 4) return false;
  if (
    normalizedWord.includes(normalizedTarget) ||
    normalizedTarget.includes(normalizedWord)
  ) {
    return Math.min(normalizedWord.length, normalizedTarget.length) >= 4;
  }

  const compactWord = normalizedWord.replace(/[aeiou]/g, "");
  const compactTarget = normalizedTarget.replace(/[aeiou]/g, "");
  if (
    compactTarget.length >= 3 &&
    compactWord.length >= 3 &&
    (compactWord.includes(compactTarget) || compactTarget.includes(compactWord))
  ) {
    return true;
  }

  const distance = levenshteinDistance(normalizedWord, normalizedTarget);
  const maxLength = Math.max(normalizedWord.length, normalizedTarget.length);
  const allowedDistance = maxLength <= 5 ? 1 : 2;
  return distance <= allowedDistance;
};

const fuzzyIncludes = (message, words) => {
  const normalized = normalizeText(message);
  const messageTokens = tokenize(message);

  return words.some((word) => {
    const normalizedWord = normalizeText(word);
    if (normalized.includes(normalizedWord)) return true;

    const targetTokens = tokenize(word);
    return targetTokens.every((targetToken) =>
      messageTokens.some((messageToken) =>
        isSimilarWord(messageToken, targetToken),
      ),
    );
  });
};

const normalizeRole = (role) => {
  const normalized = normalizeText(role || "");
  if (["admin", "administrador", "administrator"].includes(normalized)) {
    return "admin";
  }
  return "comensal";
};

const todayString = todayLocalDateString;

const MONTHS = {
  enero: 0,
  febrero: 1,
  marzo: 2,
  abril: 3,
  mayo: 4,
  junio: 5,
  julio: 6,
  agosto: 7,
  septiembre: 8,
  setiembre: 8,
  octubre: 9,
  noviembre: 10,
  diciembre: 11,
};

const formatDate = toLocalDateString;

// Fecha escrita que no existe ("31 de febrero", "99/99")
const INVALID_DATE = "fecha-no-valida";
const INVALID_DATE_MESSAGE =
  'No reconozco esa fecha. Escríbela, por ejemplo, como "24/12", "24 de diciembre" o "mañana".';

// "AAAA-MM-DD" si la fecha existe; si no, INVALID_DATE
const buildDate = (year, month, day) => {
  const [y, m, d] = [Number(year), Number(month), Number(day)];
  const date = new Date(y, m - 1, d);
  const exists =
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === d;
  return exists ? formatDate(date) : INVALID_DATE;
};

const addDays = (date, days) => {
  const nextDate = new Date(date);
  nextDate.setDate(nextDate.getDate() + days);
  return nextDate;
};

const getHistoryMessages = (history = []) =>
  history
    .filter((item) => item.sender === "user")
    .map((item) => item.text || "")
    .filter(Boolean);

const getExplicitRequestedDate = (message = "", fallbackDate = new Date()) => {
  const normalized = normalizeText(message);

  if (fuzzyIncludes(normalized, ["pasado manana"])) {
    return formatDate(addDays(new Date(), 2));
  }

  if (fuzzyIncludes(normalized, ["manana"])) {
    return formatDate(addDays(new Date(), 1));
  }

  if (fuzzyIncludes(normalized, ["hoy"])) {
    return todayString();
  }

  const isoMatch = normalized.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const [, year, month, day] = isoMatch;
    return buildDate(year, month, day);
  }

  const numericMatch = normalized.match(
    /\b(\d{1,2})[-/](\d{1,2})(?:[-/](\d{4}))?\b/,
  );
  if (numericMatch) {
    const [, day, month, year] = numericMatch;
    return buildDate(year || fallbackDate.getFullYear(), month, day);
  }

  const spanishDateMatch = normalized.match(
    /\b(\d{1,2})\s*(?:de)?\s*(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s*(?:de)?\s*(\d{4}))?\b/,
  );
  if (spanishDateMatch) {
    const [, day, monthName, year] = spanishDateMatch;
    return buildDate(
      year || fallbackDate.getFullYear(),
      MONTHS[monthName] + 1,
      day,
    );
  }

  // "el 12" o "dia 12". Un número suelto ("mesa para 4") son personas.
  const dayOnlyMatch = normalized.match(/\b(?:el|dia)\s+(\d{1,2})\b/);
  if (dayOnlyMatch) {
    return buildDate(
      fallbackDate.getFullYear(),
      fallbackDate.getMonth() + 1,
      dayOnlyMatch[1],
    );
  }

  return null;
};

const getRequestedDate = (message = "", history = []) => {
  const historyMessages = getHistoryMessages(history);
  const reversedHistory = [...historyMessages].reverse();
  const now = new Date();

  let fallbackDate = now;
  for (const previousMessage of reversedHistory) {
    const previousDate = getExplicitRequestedDate(
      previousMessage,
      fallbackDate,
    );
    if (previousDate && previousDate !== INVALID_DATE) {
      fallbackDate = new Date(`${previousDate}T12:00:00`);
      break;
    }
  }

  const requestedDate = getExplicitRequestedDate(message, fallbackDate);
  if (requestedDate) return requestedDate;

  return todayString();
};

const getRequestedPeriod = (message = "", history = []) => {
  const normalized = normalizeText(message);
  const historyMessages = getHistoryMessages(history);
  const combined = `${historyMessages.slice(-2).join(" ")} ${normalized}`;
  const now = new Date();

  if (fuzzyIncludes(combined, ["este mes", "mes actual"])) {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return {
      type: "month",
      label: "este mes",
      from: formatDate(start),
      to: formatDate(end),
    };
  }

  if (fuzzyIncludes(combined, ["esta semana", "semana actual"])) {
    const day = now.getDay() || 7;
    const start = addDays(now, 1 - day);
    const end = addDays(start, 6);
    return {
      type: "week",
      label: "esta semana",
      from: formatDate(start),
      to: formatDate(end),
    };
  }

  const date = getRequestedDate(message, history);
  if (date === INVALID_DATE) return { type: "invalid" };
  return {
    type: "day",
    label: date === todayString() ? "hoy" : date,
    from: date,
    to: date,
  };
};

const getRequestedShift = (message = "", history = []) => {
  const historyMessages = getHistoryMessages(history);
  const combined = normalizeText(
    `${historyMessages.slice(-2).join(" ")} ${message}`,
  );

  if (fuzzyIncludes(combined, ["cena", "noche"])) return "cena";
  if (fuzzyIncludes(combined, ["comida", "almuerzo", "medio dia", "mediodia"]))
    return "comida";
  return null;
};

const filterReservationsByShift = (reservations = [], shift) => {
  if (!shift) return reservations;
  return reservations.filter((reservation) => {
    const reservationShift = reservation.shift;
    if (reservationShift) return reservationShift === shift;
    const time = reservation.time || reservation.reservationTime || "";
    const hour = Number(time.split(":")[0]);
    if (!Number.isFinite(hour)) return false;
    return shift === "cena" ? hour >= 18 : hour < 18;
  });
};

const compactList = (items, formatter, limit = 8) => {
  if (!Array.isArray(items) || items.length === 0) return "Ninguno.";
  const visibleItems = items.slice(0, limit).map(formatter);
  const remaining = items.length - visibleItems.length;
  return `${visibleItems.join("\n")}${remaining > 0 ? `\n...y ${remaining} más.` : ""}`;
};

const RESERVATION_WORDS = [
  "reserva",
  "reservas",
  "reservar",
  "reseva",
  "resevas",
];
const TABLE_WORDS = ["mesa", "mesas", "libre", "libres", "disponible"];
const OFFER_WORDS = ["oferta", "ofertas", "descuento"];
const MENU_TERMS = [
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
];
const MENU_WORDS = [
  "menu",
  "carta",
  "plato",
  "platos",
  "alergeno",
  "alergenos",
  "alergia",
  "alergias",
  "recomienda",
  ...MENU_TERMS,
];

// Tema de un mensaje, en el orden en que se comprueba
const getIntent = (message = "") => {
  if (fuzzyIncludes(message, OFFER_WORDS)) return "offers";
  if (fuzzyIncludes(message, RESERVATION_WORDS)) return "reservations";
  if (fuzzyIncludes(message, TABLE_WORDS)) return "tables";
  if (fuzzyIncludes(message, MENU_WORDS)) return "menu";
  return null;
};

class ChatbotContextService {
  // Tema de la última pregunta, para entender "¿y mañana?" o "¿y de cena?"
  getLastUserIntent(history = []) {
    const lastUserMessages = history
      .filter((item) => item.sender === "user")
      .slice(-3)
      .map((item) => normalizeText(item.text || ""))
      .reverse();

    for (const previousMessage of lastUserMessages) {
      const intent = getIntent(previousMessage);
      if (intent) return intent;
    }
    return null;
  }

  filterReservationsByPeriod(reservations = [], period) {
    return reservations.filter((reservation) => {
      const reservationDate =
        reservation.reservationDate || reservation.date || "";
      return reservationDate >= period.from && reservationDate <= period.to;
    });
  }

  async buildLocalAnswer({ message, role, user, history = [] }) {
    const cleanMessage = normalizeText(message);
    const isAdmin = normalizeRole(role) === "admin";
    // El tema de la pregunta actual manda; el anterior solo se usa si esta
    // no tiene tema propio ("¿y mañana?").
    const intent = getIntent(cleanMessage) || this.getLastUserIntent(history);

    switch (intent) {
      case "offers":
        return this.answerOffers();
      case "reservations":
        return isAdmin
          ? this.answerAdminReservations(cleanMessage, history)
          : this.answerComensalReservations(user?.uid, cleanMessage, history);
      case "tables":
        return isAdmin
          ? this.answerAdminTables(cleanMessage, history)
          : "Para consultar disponibilidad concreta, entra en tu panel y crea una reserva indicando fecha, hora y número de personas.";
      case "menu":
        return this.answerMenu(cleanMessage);
      default:
        return "Puedo ayudarte con carta, platos, alérgenos, reservas, mesas, ofertas y navegación del restaurante.";
    }
  }

  async answerOffers() {
    const result = await offerService.getActiveOffers();
    if (!result.success)
      return "No pude consultar las ofertas activas ahora mismo.";
    if (!result.offers.length)
      return "Ahora mismo no hay ofertas activas registradas.";

    return [
      "Ofertas activas:",
      compactList(
        result.offers,
        (offer) =>
          `- ${offer.title || offer.name || "Oferta"}: ${offer.description || "Sin descripción"}${offer.discount ? ` (${offer.discount}% descuento)` : ""}`,
        8,
      ),
    ].join("\n");
  }

  async answerComensalReservations(userId, message = "", history = []) {
    if (!userId)
      return "No pude identificar tu usuario para consultar tus reservas.";
    const result = await reservationService.getUserReservations(userId);
    if (!result.success) return "No pude consultar tus reservas ahora mismo.";
    const period = getRequestedPeriod(message, history);
    if (period.type === "invalid") return INVALID_DATE_MESSAGE;
    // "¿Cuáles son mis reservas?" sin fecha: las de hoy en adelante, no solo
    // las de hoy
    const upcoming =
      period.type === "day" && !getExplicitRequestedDate(message);
    const reservations = upcoming
      ? result.reservations
          .filter(
            (reservation) =>
              (reservation.reservationDate || reservation.date || "") >=
              todayString(),
          )
          .sort((a, b) =>
            `${a.reservationDate || a.date} ${a.reservationTime || a.time}`.localeCompare(
              `${b.reservationDate || b.date} ${b.reservationTime || b.time}`,
            ),
          )
      : this.filterReservationsByPeriod(result.reservations, period);
    if (!reservations.length) {
      return upcoming
        ? "No tienes reservas a partir de hoy."
        : `No tienes reservas propias registradas para ${period.label} (${period.from}${period.from !== period.to ? ` a ${period.to}` : ""}).`;
    }

    return [
      upcoming
        ? "Tus próximas reservas:"
        : `Tus reservas para ${period.label} (${period.from}${period.from !== period.to ? ` a ${period.to}` : ""}):`,
      compactList(
        reservations,
        (reservation) =>
          `- ${reservation.reservationDate || reservation.date || "sin fecha"} ${reservation.reservationTime || reservation.time || ""}: ${reservation.numberOfPeople || reservation.peopleCount || "?"} personas, estado ${getStatusLabel(reservation.status)}.`,
        8,
      ),
    ].join("\n");
  }

  async answerAdminReservations(message = "", history = []) {
    const period = getRequestedPeriod(message, history);
    if (period.type === "invalid") return INVALID_DATE_MESSAGE;
    const shift = getRequestedShift(message, history);
    const result =
      period.type === "day"
        ? await reservationTableService.getReservationsByDate(period.from, true)
        : await reservationTableService.getReservationsByDateRange(
            period.from,
            period.to,
            true,
          );
    if (!result.success)
      return `No pude consultar las reservas para ${period.label}.`;
    const reservations = filterReservationsByShift(result.reservations, shift);
    const tableNumbers = await tableService.getTableNumberMap();
    const tablesLabel = (reservation) => {
      const ids = reservation.tableIds?.length
        ? reservation.tableIds
        : reservation.tableId
          ? [reservation.tableId]
          : [];
      return ids.length
        ? `mesa ${ids.map((id) => tableNumbers[id] || id).join(", ")}`
        : "mesa sin asignar";
    };
    if (!reservations.length) {
      return `No hay reservas${shift ? ` de ${shift}` : ""} registradas para ${period.label} (${period.from}${period.from !== period.to ? ` a ${period.to}` : ""}).`;
    }

    return [
      `Reservas${shift ? ` de ${shift}` : ""} para ${period.label} (${period.from}${period.from !== period.to ? ` a ${period.to}` : ""}): ${reservations.length}.`,
      compactList(
        reservations,
        (reservation) =>
          `- ${reservation.time || reservation.reservationTime || ""}: ${reservation.userName || "Sin nombre"}, ${reservation.peopleCount || reservation.numberOfPeople || "?"} personas, estado ${getStatusLabel(reservation.status)}, ${tablesLabel(reservation)}.`,
        12,
      ),
    ].join("\n");
  }

  async answerAdminTables(message = "", history = []) {
    const requestedDate = getRequestedDate(message, history);
    if (requestedDate === INVALID_DATE) return INVALID_DATE_MESSAGE;
    const shift =
      getRequestedShift(message, history) ||
      (new Date().getHours() >= 18 ? "cena" : "comida");
    const result = await tableAvailabilityService.getTableStatusByDateAndShift(
      requestedDate,
      shift,
    );
    if (!result.success) return "No pude consultar la disponibilidad de mesas.";

    return [
      `Mesas para ${requestedDate}, turno ${shift}:`,
      `Libres: ${result.tables.active.length}. Ocupadas: ${result.tables.reserved.length}. Inactivas: ${result.tables.inactive.length}.`,
      `Mesas libres: ${result.tables.active.map((table) => table.number || table.tableNumber || table.id).join(", ") || "ninguna"}.`,
    ].join("\n");
  }

  async answerMenu(cleanMessage = "") {
    const [platesResult, allergensResult, categoriesResult] = await Promise.all(
      [
        plateService.getAllPlates(),
        plateService.getAllAllergens(),
        plateService.getAllCategories(),
      ],
    );
    if (!platesResult.success) return "No pude consultar la carta ahora mismo.";

    const allergens = allergensResult.success ? allergensResult.data : {};
    const categories = categoriesResult.success ? categoriesResult.data : [];
    const categoryById = new Map(
      categories.map((category) => [category.id, category]),
    );
    const requestedTerms = MENU_TERMS.filter((term) =>
      cleanMessage.includes(term),
    );
    // Para el texto, sin repetir singular y plural ("postre, postres")
    const requestedLabel = requestedTerms
      .filter(
        (term) =>
          !requestedTerms.some(
            (other) => other !== term && other.startsWith(term),
          ),
      )
      .join(", ");

    let availablePlates = platesResult.data.filter(
      (plate) => plate.disponible !== false,
    );
    if (requestedTerms.length) {
      availablePlates = availablePlates.filter((plate) => {
        const category = categoryById.get(plate.idCategoria);
        const searchable = normalizeText(
          `${plate.nombre || ""} ${plate.descripcion || ""} ${category?.nombre || ""}`,
        );
        return requestedTerms.some((term) =>
          searchable.includes(normalizeText(term)),
        );
      });
    }

    if (!availablePlates.length && requestedTerms.length) {
      return `No encontré ${requestedLabel} disponibles en la carta ahora mismo. Puedes revisar la carta completa en /menu o consultar con el restaurante.`;
    }
    if (!availablePlates.length)
      return "No hay platos disponibles registrados ahora mismo.";

    return [
      requestedTerms.length
        ? "Encontré estos resultados en carta:"
        : "Algunos platos disponibles:",
      compactList(
        availablePlates,
        (plate) => {
          const allergenNames =
            plate.alergenos
              ?.map((id) => allergens[id]?.nombre)
              .filter(Boolean)
              .join(", ") || "sin alérgenos indicados";
          return `- ${plate.nombre}: ${plate.precio || "sin precio"} EUR. Alérgenos: ${allergenNames}.`;
        },
        10,
      ),
    ].join("\n");
  }
}

const chatbotContextService = new ChatbotContextService();
export default chatbotContextService;
