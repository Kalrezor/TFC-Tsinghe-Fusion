// Llamadas a las Cloud Functions HTTP del proyecto.
// Si hay sesión iniciada se envía el ID token para que la función sepa
// quién hace la petición.

import { auth } from "../firebase";

const FUNCTIONS_BASE_URL =
  "https://us-central1-digitalizacion-tsinge-fusion.cloudfunctions.net";

export async function callFunction(name, { method = "POST", body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const user = auth.currentUser;
  if (user) headers.Authorization = `Bearer ${await user.getIdToken()}`;

  const response = await fetch(`${FUNCTIONS_BASE_URL}/${name}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);

  return { ok: response.ok, status: response.status, data };
}
