// js/features/configuracion-visual/visualConfigService.js
import { doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";
import { db } from "../../core/firebase-init.js";
import { normalizeHex, getContrastingTextColor, adjustHexBrightness } from "../../shared/color.js";

export const DEFAULT_VISUAL_CONFIG = Object.freeze({
    tema: "claro",             // "claro" | "oscuro"
    colorPrimario: "#2563eb",  // Color principal de acento
    densidad: "normal"         // "compacta" | "normal" | "amplia"
});

/**
 * Normaliza y completa un objeto de configuración visual con valores por defecto seguros.
 */
export function sanitizeVisualConfig(raw = {}) {
    const tema = raw?.tema === "oscuro" ? "oscuro" : "claro";
    const colorPrimario = normalizeHex(raw?.colorPrimario) || DEFAULT_VISUAL_CONFIG.colorPrimario;
    const densidad = ["compacta", "normal", "amplia"].includes(raw?.densidad)
        ? raw.densidad
        : DEFAULT_VISUAL_CONFIG.densidad;

    return {
        tema,
        colorPrimario,
        densidad
    };
}

/**
 * Aplica la configuración visual al documento (variables CSS y atributos data-*).
 */
export function applyVisualConfigToDom(config = DEFAULT_VISUAL_CONFIG) {
    const safe = sanitizeVisualConfig(config);

    if (typeof document === "undefined" || !document.documentElement) {
        return safe;
    }

    const root = document.documentElement;
    const primaryHover = adjustHexBrightness(safe.colorPrimario, safe.tema === "oscuro" ? 0.12 : -0.12) || safe.colorPrimario;
    const primaryContrast = getContrastingTextColor(safe.colorPrimario);

    const spacingMap = {
        compacta: "0.35rem",
        normal: "0.6rem",
        amplia: "0.9rem"
    };

    root.dataset.theme = safe.tema;
    root.dataset.density = safe.densidad;

    root.style.setProperty("--primary-color", safe.colorPrimario);
    root.style.setProperty("--primary-hover", primaryHover);
    root.style.setProperty("--primary-contrast", primaryContrast);
    root.style.setProperty("--ui-spacing", spacingMap[safe.densidad] || spacingMap.normal);

    return safe;
}

/**
 * Carga la configuración visual del usuario desde Firestore.
 */
export async function loadVisualConfig(uid) {
    if (!uid) {
        return { ...DEFAULT_VISUAL_CONFIG };
    }

    const userRef = doc(db, "usuarios", uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
        return { ...DEFAULT_VISUAL_CONFIG };
    }

    const data = snap.data();
    return sanitizeVisualConfig(data?.configuracionVisual);
}

/**
 * Guarda la configuración visual del usuario en Firestore.
 */
export async function saveVisualConfig(uid, config) {
    if (!uid) {
        throw new Error("No hay un usuario autenticado para guardar la configuración visual.");
    }

    const safe = sanitizeVisualConfig(config);
    const userRef = doc(db, "usuarios", uid);

    await setDoc(
        userRef,
        {
            configuracionVisual: safe,
            actualizadoEn: serverTimestamp()
        },
        { merge: true }
    );

    return safe;
}
