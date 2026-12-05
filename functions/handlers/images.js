// handlers/images.js
// Recomprime las fotos de platos y ofertas que ya están en Storage.
//
// Muchas se subieron tal cual desde la cámara (1-5 MB). Esta función las
// reduce a WebP de 1200 px y las sobrescribe en el mismo sitio, manteniendo
// el token de descarga, así que las URLs guardadas en Firestore siguen
// valiendo y no hay que tocar ningún documento. Antes de sobrescribir guarda
// una copia del original en "originales/". Se puede lanzar varias veces:
// las que ya están optimizadas se saltan.

const { onRequest, HttpsError } = require("firebase-functions/https");
const { getStorage } = require("firebase-admin/storage");
const sharp = require("sharp");
const { db, logger } = require("../lib/firebase");
const {
  HTTP_OPTIONS,
  getRequestUser,
  isAdmin,
  sendError,
  requireMethod,
} = require("../lib/http");

const MAX_SIDE = 1200;
const QUALITY = 80;
// Las que ya son WebP y pesan menos que esto no se tocan
const ALREADY_OPTIMIZED_BYTES = 500 * 1024;
const BACKUP_PREFIX = "originales/";
const CACHE_CONTROL = "public, max-age=2592000";
const CONCURRENCY = 4;

// Campos de Firestore que guardan una foto subida a Storage
const SOURCES = [
  { collection: "plate", field: "imagen" },
  { collection: "offers", field: "imageUrl" },
];

// Devuelve la ruta del archivo dentro del bucket a partir de su URL de
// descarga (.../b/<bucket>/o/<ruta codificada>?alt=media&token=...).
function storagePathFromUrl(url, bucketName) {
  const match = String(url || "").match(/\/b\/([^/]+)\/o\/([^?]+)/);
  if (!match || match[1] !== bucketName) return null;
  const path = decodeURIComponent(match[2]);
  return path.startsWith(BACKUP_PREFIX) ? null : path;
}

async function collectPaths(bucketName) {
  const paths = new Set();
  for (const { collection, field } of SOURCES) {
    const snap = await db.collection(collection).get();
    snap.forEach((doc) => {
      const path = storagePathFromUrl(doc.get(field), bucketName);
      if (path) paths.add(path);
    });
  }
  return [...paths];
}

async function optimizeFile(bucket, path) {
  const file = bucket.file(path);
  const [exists] = await file.exists();
  if (!exists) return { path, status: "missing" };

  const [metadata] = await file.getMetadata();
  const before = Number(metadata.size);
  if (
    metadata.contentType === "image/webp" &&
    before <= ALREADY_OPTIMIZED_BYTES
  ) {
    return { path, status: "skipped", before, after: before };
  }

  const [original] = await file.download();
  const optimized = await sharp(original)
    .rotate()
    .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: QUALITY })
    .toBuffer();

  if (optimized.length >= before) {
    return { path, status: "skipped", before, after: before };
  }

  // Copia del original por si hubiera que volver atrás
  const backup = bucket.file(BACKUP_PREFIX + path);
  const [backupExists] = await backup.exists();
  if (!backupExists) await file.copy(backup);

  // Se conserva el token para que la URL de descarga siga funcionando
  const token = metadata.metadata?.firebaseStorageDownloadTokens;
  await file.save(optimized, {
    resumable: false,
    metadata: {
      contentType: "image/webp",
      cacheControl: CACHE_CONTROL,
      metadata: token ? { firebaseStorageDownloadTokens: token } : {},
    },
  });

  return { path, status: "optimized", before, after: optimized.length };
}

const optimizeStorageImages = onRequest(
  { ...HTTP_OPTIONS, timeoutSeconds: 540, memory: "1GiB" },
  async (req, res) => {
    if (!requireMethod(req, res, "POST")) return;

    try {
      const caller = await getRequestUser(req);
      if (!(await isAdmin(caller.uid))) {
        throw new HttpsError("permission-denied", "Solo administradores");
      }

      const bucket = getStorage().bucket();
      const paths = await collectPaths(bucket.name);
      const results = [];

      // Unas pocas a la vez para no agotar la memoria
      for (let i = 0; i < paths.length; i += CONCURRENCY) {
        const batch = paths.slice(i, i + CONCURRENCY);
        const done = await Promise.all(
          batch.map((path) =>
            optimizeFile(bucket, path).catch((error) => {
              logger.error("No se pudo optimizar la imagen", { path, error });
              return { path, status: "error" };
            }),
          ),
        );
        results.push(...done);
      }

      const sum = (key) =>
        results.reduce((total, r) => total + (r[key] || 0), 0);
      const count = (status) =>
        results.filter((r) => r.status === status).length;
      const summary = {
        total: results.length,
        optimized: count("optimized"),
        skipped: count("skipped"),
        missing: count("missing"),
        errors: count("error"),
        bytesBefore: sum("before"),
        bytesAfter: sum("after"),
      };

      logger.info("Imágenes optimizadas", summary);
      res.status(200).json({ success: true, ...summary });
    } catch (error) {
      sendError(res, logger, error, "No se pudieron optimizar las imágenes");
    }
  },
);

module.exports = { optimizeStorageImages };
