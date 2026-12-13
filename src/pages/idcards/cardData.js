/* =========================================================================
   ID CARDS — data and pictures for the renderer (update 95).
   cardData(person, settings, school, card?) builds what renderCard.js prints; pictures (photos, logo,
   signature) are loaded once through the API (so they draw on a canvas without cross-origin trouble).
========================================================================= */
import API from "../../api";

export { SAMPLE_PERSON, SAMPLE_STAFF, cardData } from "./cardFields";

export function imageFromUrl(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function imageFromBlob(blob) {
  if (!blob || !blob.size) return null;
  if (typeof createImageBitmap === "function") {
    try { return await createImageBitmap(blob); } catch { /* fall back to <img> */ }
  }
  const url = URL.createObjectURL(blob);
  const img = await imageFromUrl(url);
  return img;
}

const cache = new Map();
/* A picture from our own API (e.g. "/id-cards/photo/student/9"), cached for the session. null when missing. */
export function apiImage(path) {
  if (!path) return Promise.resolve(null);
  if (!cache.has(path)) {
    cache.set(path, API.get(path, { responseType: "blob", noCache: true, background: true })
      .then((r) => imageFromBlob(r.data)).catch(() => null));
  }
  return cache.get(path);
}
export const forgetImage = (path) => cache.delete(path);

/* A picked file -> { image, dataUrl }, scaled down so it stays small (photos 600 px, signatures 600 x 200). */
export function readImageFile(file, { maxW = 600, maxH = 750, type = "image/jpeg", quality = 0.9 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) return reject(new Error("Pick a picture (JPG or PNG)."));
    const fr = new FileReader();
    fr.onerror = () => reject(new Error("Could not read the picture."));
    fr.onload = async () => {
      const img = await imageFromUrl(fr.result);
      if (!img) return reject(new Error("Could not read the picture."));
      const s = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * s));
      c.height = Math.max(1, Math.round(img.naturalHeight * s));
      const ctx = c.getContext("2d");
      if (type === "image/jpeg") { ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL(type, quality);
      resolve({ image: await imageFromUrl(dataUrl), dataUrl });
    };
    fr.readAsDataURL(file);
  });
}

export const errText = (e, fallback) => e?.response?.data?.message || e?.message || fallback;
