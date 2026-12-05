// dateUtils.js
// Fechas "YYYY-MM-DD" según la hora local del navegador.
//
// toISOString() da la fecha en UTC: en España, entre medianoche y la 1 (las
// 2 en verano), devuelve todavía el día anterior. Las reservas guardan la
// fecha como texto local, así que hay que formatearla con la hora local.

const pad = (value) => String(value).padStart(2, "0");

export const toLocalDateString = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const todayLocalDateString = () => toLocalDateString(new Date());

// Suma días a una fecha "YYYY-MM-DD" (o a hoy si no se indica).
export const addDaysToDateString = (days, dateString) => {
  const base = dateString ? parseLocalDate(dateString) : new Date();
  base.setDate(base.getDate() + days);
  return toLocalDateString(base);
};

// new Date("YYYY-MM-DD") la interpreta como medianoche UTC, que en zonas
// con horario negativo es el día anterior. Así se lee como fecha local.
export const parseLocalDate = (dateString) => {
  const [year, month, day] = String(dateString).split("-").map(Number);
  return new Date(year, month - 1, day);
};
