// js/shared/color.js

/**
 * Normaliza un color hexadecimal (#RGB o #RRGGBB) a formato #RRGGBB en minúsculas.
 * Devuelve null si no es un hex válido.
 */
export function normalizeHex(hex) {
    if (typeof hex !== "string") return null;
    const cleaned = hex.trim().replace(/^#/, "");

    if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
        const expanded = cleaned
            .split("")
            .map((ch) => ch + ch)
            .join("");
        return `#${expanded.toLowerCase()}`;
    }

    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
        return `#${cleaned.toLowerCase()}`;
    }

    return null;
}

/**
 * Convierte un color hexadecimal (#RGB o #RRGGBB) a { r, g, b } (0-255).
 */
export function hexToRgb(hex) {
    const normalized = normalizeHex(hex);
    if (!normalized) return null;

    const num = parseInt(normalized.slice(1), 16);
    return {
        r: (num >> 16) & 255,
        g: (num >> 8) & 255,
        b: num & 255
    };
}

/**
 * Convierte valores RGB (0-255) a hexadecimal #rrggbb.
 */
export function rgbToHex(r, g, b) {
    const clamp = (n) => Math.max(0, Math.min(255, Math.round(Number(n) || 0)));
    const toHex = (n) => clamp(n).toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Calcula la luminancia relativa según el estándar WCAG (0 en negro puro, 1 en blanco puro).
 */
export function getRelativeLuminance(hexOrRgb) {
    const rgb = typeof hexOrRgb === "string" ? hexToRgb(hexOrRgb) : hexOrRgb;
    if (!rgb) return 0;

    const toLinear = (channel) => {
        const srgb = Math.max(0, Math.min(255, channel)) / 255;
        return srgb <= 0.03928
            ? srgb / 12.92
            : Math.pow((srgb + 0.055) / 1.055, 2.4);
    };

    const rLin = toLinear(rgb.r);
    const gLin = toLinear(rgb.g);
    const bLin = toLinear(rgb.b);

    return 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
}

/**
 * Calcula el ratio de contraste WCAG entre dos colores (de 1 a 21).
 */
export function getContrastRatio(colorA, colorB) {
    const lumA = getRelativeLuminance(colorA);
    const lumB = getRelativeLuminance(colorB);
    const lighter = Math.max(lumA, lumB);
    const darker = Math.min(lumA, lumB);
    return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Devuelve "#111827" (oscuro) o "#ffffff" (claro) según cuál tenga mayor contraste sobre el fondo dado.
 */
export function getContrastingTextColor(backgroundHex, lightColor = "#ffffff", darkColor = "#111827") {
    const contrastWithLight = getContrastRatio(backgroundHex, lightColor);
    const contrastWithDark = getContrastRatio(backgroundHex, darkColor);
    return contrastWithLight >= contrastWithDark ? lightColor : darkColor;
}

/**
 * Aclara u oscurece un color hexadecimal un porcentaje (-1 a 1).
 * Ej.: adjustHexBrightness("#2563eb", 0.2) aclara; -0.2 oscurece.
 */
export function adjustHexBrightness(hex, factor = 0) {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;

    const adjustChannel = (c) => {
        if (factor >= 0) {
            return c + (255 - c) * factor;
        }
        return c * (1 + factor);
    };

    return rgbToHex(
        adjustChannel(rgb.r),
        adjustChannel(rgb.g),
        adjustChannel(rgb.b)
    );
}