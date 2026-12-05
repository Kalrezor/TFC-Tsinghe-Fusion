// Carga los datos de ejemplo en los emuladores de Firebase.
// Lo lanza "npm run demo"; no toca ningún proyecto real.
//
//   - Carta, categorías, alérgenos y ofertas de demo/datos/
//   - Dos usuarios de prueba (admin y comensal) con el email ya confirmado
//   - Mesas y reservas inventadas, con fechas relativas a hoy

const path = require("path");
const fs = require("fs");
const { createRequire } = require("module");

// firebase-admin está instalado en functions/
const requireFromFunctions = createRequire(
  path.join(__dirname, "../functions/package.json"),
);
const { initializeApp } = requireFromFunctions("firebase-admin/app");
const { getAuth } = requireFromFunctions("firebase-admin/auth");
const { getFirestore } = requireFromFunctions("firebase-admin/firestore");

const PROJECT_ID = "demo-tsinghe";
process.env.FIRESTORE_EMULATOR_HOST =
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080";
process.env.FIREBASE_AUTH_EMULATOR_HOST =
  process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";

// Nunca contra un proyecto real
if (process.env.GCLOUD_PROJECT && process.env.GCLOUD_PROJECT !== PROJECT_ID) {
  console.error(`Proyecto inesperado: ${process.env.GCLOUD_PROJECT}`);
  process.exit(1);
}

initializeApp({ projectId: PROJECT_ID });
const db = getFirestore();
const auth = getAuth();

const PASSWORD = "demo1234";

const readData = (name) =>
  JSON.parse(
    fs.readFileSync(path.join(__dirname, "datos", `${name}.json`), "utf8"),
  );

// Fecha local "AAAA-MM-DD" a n días de hoy
const day = (offset) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

async function loadCollection(collection, file) {
  const docs = readData(file);
  const batch = db.batch();
  for (const [id, data] of Object.entries(docs)) {
    batch.set(db.collection(collection).doc(id), data);
  }
  await batch.commit();
  return Object.keys(docs).length;
}

async function createUser(email, name, role, phone) {
  const { uid } = await auth.createUser({
    email,
    password: PASSWORD,
    displayName: name,
    emailVerified: true,
  });
  await db.doc(`users/${uid}`).set({ email, name, role, phone });
  return uid;
}

async function seed() {
  console.log("Cargando datos de ejemplo...");
  const counts = {
    platos: await loadCollection("plate", "platos"),
    categorías: await loadCollection("category", "categorias"),
    alérgenos: await loadCollection("allergen", "alergenos"),
    ofertas: await loadCollection("offers", "ofertas"),
  };

  await createUser("admin@example.com", "Administración", "admin", "600000001");
  const dinerUid = await createUser(
    "comensal@example.com",
    "Lucía Fernández",
    "comensal",
    "600123456",
  );

  // Mesas: [número, capacidad]; la 9 está fuera de servicio
  const tables = [
    [1, 2],
    [2, 2],
    [3, 4],
    [4, 4],
    [5, 4],
    [6, 4],
    [7, 6],
    [8, 6],
    [9, 2],
    [10, 8],
  ];
  for (const [number, capacity] of tables) {
    await db.doc(`tables/m${number}`).set({
      number,
      tableNumber: number,
      capacity,
      available: number !== 9,
    });
  }

  // Clientes inventados; el primero es el comensal de prueba
  const people = [
    ["Lucía Fernández", "600123456", "comensal@example.com", dinerUid],
    ["Marcos Ruiz", "611234567", "marcos@example.com", "cliente-marcos"],
    ["Elena Gómez", "622345678", "elena@example.com", "cliente-elena"],
    ["Javier Ortega", "633456789", "javier@example.com", "cliente-javier"],
    ["Sara Molina", "644567890", "sara@example.com", "cliente-sara"],
    ["David Navarro", "655678901", "david@example.com", "cliente-david"],
  ];
  // Cuenta (sin contraseña, no pueden entrar) y ficha de los clientes
  // inventados, para que los avisos de sus reservas tengan destinatario
  for (const [name, phone, email, uid] of people.slice(1)) {
    await auth.createUser({ uid, email, displayName: name });
    await db.doc(`users/${uid}`).set({ email, name, role: "comensal", phone });
  }
  const reservations = [
    // [cliente, día, hora, personas, estado, mesas, solicitudes]
    [1, 0, "14:00", 4, "confirmada", ["m3"]],
    [2, 0, "14:30", 2, "confirmada", ["m1"]],
    [3, 0, "21:00", 6, "confirmada", ["m7"], "Cumpleaños, traemos tarta"],
    [4, 0, "21:30", 2, "pendiente", []],
    [5, 0, "21:30", 10, "pendiente", [], "Cena de empresa"],
    [5, 1, "14:00", 3, "pendiente", []],
    [0, 7, "21:00", 2, "confirmada", ["m2"], "Mesa junto a la ventana"],
    [0, 19, "21:30", 4, "pendiente", []],
    [0, -15, "14:00", 2, "asistio", []],
    [1, -1, "21:00", 4, "asistio", ["m4"]],
    [2, -1, "14:00", 2, "no-asistio", []],
    [3, -2, "21:00", 5, "cancelada", []],
  ];
  for (const [
    p,
    offset,
    time,
    count,
    status,
    tableIds,
    notes,
  ] of reservations) {
    const [userName, userPhone, userEmail, userId] = people[p];
    const date = day(offset);
    await db.collection("reservations").add({
      userId,
      userName,
      userPhone,
      userEmail,
      date,
      reservationDate: date,
      time,
      reservationTime: time,
      shift: time < "17:00" ? "comida" : "cena",
      peopleCount: count,
      numberOfPeople: count,
      status,
      tableIds,
      ...(tableIds.length ? { tableId: tableIds[0] } : {}),
      ...(notes ? { specialRequests: notes } : {}),
      createdAt: new Date(),
    });
  }

  await db.doc("appSettings/chatbot").set({ comensal: true, admin: true });

  console.log(
    Object.entries(counts)
      .map(([name, n]) => `${n} ${name}`)
      .join(", ") +
      `, ${tables.length} mesas y ${reservations.length} reservas.`,
  );
  console.log(
    `Usuarios: admin@example.com y comensal@example.com (contraseña ${PASSWORD})`,
  );
}

seed().catch((error) => {
  console.error("No se pudieron cargar los datos de ejemplo:", error);
  process.exit(1);
});
