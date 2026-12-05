// imageCompression.js
// Reduce las fotos que sube el admin (platos y ofertas) y las guarda en
// Storage. Así la carta descarga cada imagen solo cuando hace falta y el
// navegador la guarda en caché, en vez de llevar fotos de varios MB.

import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";

const MAX_SIDE = 1200;
// Las reglas de Storage rechazan imágenes de 1 MB o más
const MAX_RESULT_BYTES = 900 * 1024;
// Fotos de móvil o cámara grandes se aceptan: se reducen igualmente
const MAX_INPUT_BYTES = 25 * 1024 * 1024;
// Cada subida tiene un nombre nuevo, así que se puede guardar un año
const CACHE_CONTROL = "public, max-age=31536000";

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo leer la imagen."));
    };
    img.src = url;
  });

const toBlob = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

const encode = async (img, maxSide, quality) => {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  // WebP si el navegador lo soporta; si no, JPEG, que siempre está
  const webp = await toBlob(canvas, "image/webp", quality);
  if (webp?.type === "image/webp") return webp;
  return toBlob(canvas, "image/jpeg", quality);
};

// Devuelve { success, blob } o { success: false, error }.
export const compressImage = async (file) => {
  if (!file?.type?.startsWith("image/")) {
    return { success: false, error: "El archivo no es una imagen." };
  }
  if (file.size > MAX_INPUT_BYTES) {
    return {
      success: false,
      error: "La imagen es demasiado grande (máx. 25 MB).",
    };
  }

  try {
    const img = await loadImage(file);
    // Si aún pesa mucho (fotos con mucho detalle), se reduce otro paso
    for (const [side, quality] of [
      [MAX_SIDE, 0.8],
      [1000, 0.7],
      [800, 0.6],
    ]) {
      const blob = await encode(img, side, quality);
      if (blob && blob.size <= MAX_RESULT_BYTES) {
        return { success: true, blob };
      }
    }
    return {
      success: false,
      error:
        "No se ha podido reducir la imagen lo suficiente. Prueba con otra.",
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

// Comprime la foto y la sube a la carpeta indicada ("plate" u "offers").
// Devuelve { success, url } o { success: false, error }.
export const uploadCompressedImage = async (file, folder) => {
  const compressed = await compressImage(file);
  if (!compressed.success) return compressed;

  const { blob } = compressed;
  const extension = blob.type === "image/webp" ? "webp" : "jpg";
  const baseName =
    file.name
      .replace(/\.[^.]+$/, "")
      .normalize("NFD")
      // Quita las tildes (marcas que NFD separa de la letra)
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^\w-]+/g, "_")
      .slice(0, 40) || "imagen";
  const path = `${folder}/${Date.now()}_${baseName}.${extension}`;

  try {
    const fileRef = ref(storage, path);
    await uploadBytes(fileRef, blob, {
      contentType: blob.type,
      cacheControl: CACHE_CONTROL,
    });
    return { success: true, url: await getDownloadURL(fileRef) };
  } catch (error) {
    console.error("Error subiendo la imagen:", error);
    return { success: false, error: "No se pudo subir la imagen." };
  }
};
