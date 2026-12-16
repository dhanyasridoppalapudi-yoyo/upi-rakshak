import jsQR from "jsqr";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export type ImageErrorCode = "TYPE" | "SIZE" | "READ";

export function validateImageFile(file: File): ImageErrorCode | null {
  const typeOk =
    ALLOWED_TYPES.has(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name.trim());
  if (!typeOk) return "TYPE";
  if (file.size > MAX_IMAGE_BYTES) return "SIZE";
  if (file.size === 0) return "READ";
  return null;
}

interface LoadedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

async function loadImage(file: File): Promise<LoadedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // Fall through to the <img> loader.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("IMAGE_LOAD_FAILED"));
      img.src = url;
    });
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/**
 * Decodes a QR code from a user-supplied image entirely in the browser.
 * Tries a detailed copy first, then a smaller copy which can help with noisy screenshots.
 */
export async function decodeQrFromFile(file: File): Promise<string | null> {
  const image = await loadImage(file);
  try {
    if (!image.width || !image.height) return null;
    const longest = Math.max(image.width, image.height);
    const scales = [Math.min(1, 1600 / longest), Math.min(1, 900 / longest)].filter(
      (scale, index, all) => scale > 0 && all.indexOf(scale) === index,
    );

    for (const scale of scales) {
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("CANVAS_UNAVAILABLE");
      context.drawImage(image.source, 0, 0, width, height);
      const imageData = context.getImageData(0, 0, width, height);
      const decoded = jsQR(imageData.data, width, height, {
        inversionAttempts: "attemptBoth",
      });
      if (decoded?.data) return decoded.data;
    }
    return null;
  } finally {
    image.release();
  }
}

/**
 * Reads English text from a screenshot with Tesseract.js. The library, worker
 * and language pack are loaded lazily; the image never leaves the browser.
 */
export async function recognizeTextFromFile(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<string> {
  const module = await import("tesseract.js");
  const Tesseract = module.default ?? module;
  const result = await Tesseract.recognize(file, "eng", {
    logger: (message: { status: string; progress: number }) => {
      if (message.status === "recognizing text" && onProgress) {
        onProgress(Math.max(0, Math.min(100, Math.round(message.progress * 100))));
      }
    },
  });
  return result.data.text.replace(/[ \t]+\n/g, "\n").trim();
}
