import jsQR from "jsqr";

const FATAL_PERMISSION_ERRORS = new Set(["NotAllowedError", "SecurityError", "PermissionDeniedError"]);

const isFatal = (err) => FATAL_PERMISSION_ERRORS.has(err?.name);

/**
 * What the current browser can actually do.
 *
 * getUserMedia only exists in a secure context (HTTPS or localhost), so a phone
 * opening the site over a LAN IP such as http://192.168.1.10 will not have it.
 * The photo-capture fallback does not need a secure context and works there.
 */
export const getCameraSupport = () => {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return { usable: false, hasApi: false, secure: false };
  }
  const hasApi = !!(
    navigator.mediaDevices?.getUserMedia ||
    navigator.getUserMedia ||
    navigator.webkitGetUserMedia ||
    navigator.mozGetUserMedia
  );
  const secure =
    window.isSecureContext ||
    ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);
  return { usable: hasApi && secure, hasApi, secure };
};

const getLegacyGetUserMedia = () => {
  if (typeof navigator === "undefined") return null;
  const legacy =
    navigator.getUserMedia ||
    navigator.webkitGetUserMedia ||
    navigator.mozGetUserMedia;
  return legacy ? legacy.bind(navigator) : null;
};

/**
 * Request a camera stream with progressively looser constraints so it also
 * works on desktops with a single webcam and phones that reject facingMode.
 */
export async function openCameraStream() {
  const attempts = [
    {
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    },
    { video: { facingMode: "environment" }, audio: false },
    { video: true, audio: false },
  ];

  let lastError = null;

  if (navigator.mediaDevices?.getUserMedia) {
    for (const constraints of attempts) {
      try {
        return await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        lastError = err;
        if (isFatal(err)) throw err;
      }
    }
  }

  const legacy = getLegacyGetUserMedia();
  if (legacy) {
    return new Promise((resolve, reject) => legacy({ video: true, audio: false }, resolve, reject));
  }

  throw lastError || new Error("Camera is not available in this browser.");
}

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
      reject(new Error("Could not read that image."));
    };
    img.src = url;
  });

/**
 * Decode a QR from a photo taken with the native camera (file input fallback).
 * This path works on every phone browser, including insecure origins and
 * in-app browsers where live getUserMedia is blocked.
 */
export async function decodeQrFromFile(file) {
  const img = await loadImage(file);
  const longest = Math.max(img.width || 0, img.height || 0);
  const scale = longest > 1600 ? 1600 / longest : 1;
  const width = Math.max(1, Math.round((img.width || 1) * scale));
  const height = Math.max(1, Math.round((img.height || 1) * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);

  const code = jsQR(data, width, height, { inversionAttempts: "attemptBoth" });
  return code?.data?.trim() || "";
}
