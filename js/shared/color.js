// js/shared/color.js
// Qué hace este archivo: las cuentas de colores que usa la app:
// limpiar un color hexadecimal, pasarlo a rojo/verde/azul, medir
// si un texto se lee bien sobre un fondo y aclarar u oscurecer un
// color. Son funciones puras, sin pantalla, y se pueden probar solas.

/**
 * Qué hace: deja un color hexadecimal en su forma completa y en
 *           minúsculas, por ejemplo "#abc" pasa a "#aabbcc".
 * Recibe: el color tal como venga guardado o elegido.
 * Devuelve: el color limpio, o null si no es un color válido.
 */
export function normalizeHex(hex) {
  if (typeof hex !== "string") return null;
  const limpio = hex.trim().replace(/^#/, "");

  if (/^[0-9a-fA-F]{3}$/.test(limpio)) {
    const expandido = limpio
      .split("")
      .map((letra) => letra + letra)
      .join("");
    return `#${expandido.toLowerCase()}`;
  }

  if (/^[0-9a-fA-F]{6}$/.test(limpio)) {
    return `#${limpio.toLowerCase()}`;
  }

  return null;
}

/**
 * Qué hace: convierte un color hexadecimal en sus tres partes:
 *           rojo, verde y azul, cada una de 0 a 255.
 * Recibe: el color hexadecimal.
 * Devuelve: { r, g, b }, o null si el color no vale.
 */
export function hexToRgb(hex) {
  const normalizado = normalizeHex(hex);
  if (!normalizado) return null;

  const numero = parseInt(normalizado.slice(1), 16);
  return {
    r: (numero >> 16) & 255,
    g: (numero >> 8) & 255,
    b: numero & 255
  };
}

/**
 * Qué hace: deja un canal de color dentro de su rango, de 0 a 255
 *           y sin decimales.
 * Recibe: el valor del canal.
 * Devuelve: el valor ya dentro del rango.
 */
function limitarCanal(valor) {
  return Math.max(0, Math.min(255, Math.round(Number(valor) || 0)));
}

/**
 * Qué hace: convierte rojo, verde y azul en un color hexadecimal.
 * Recibe: los tres canales, de 0 a 255.
 * Devuelve: el color como "#rrggbb".
 */
export function rgbToHex(r, g, b) {
  const aHex = (valor) => limitarCanal(valor).toString(16).padStart(2, "0");
  return `#${aHex(r)}${aHex(g)}${aHex(b)}`;
}

/**
 * Qué hace: pasa un canal de color a la escala que usa la fórmula
 *           de luminancia, para que el ojo humano cuente bien.
 * Recibe: el canal, de 0 a 255.
 * Devuelve: el canal convertido, de 0 a 1.
 */
function canalALineal(canal) {
  const srgb = Math.max(0, Math.min(255, canal)) / 255;
  return srgb <= 0.03928
    ? srgb / 12.92
    : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

/**
 * Qué hace: mide cuánto brilla un color para el ojo: 0 es negro
 *           puro y 1 es blanco puro. Es la luminancia WCAG.
 * Recibe: el color en hexadecimal o ya en { r, g, b }.
 * Devuelve: la luminancia, de 0 a 1.
 */
export function getRelativeLuminance(hexOrRgb) {
  const rgb = typeof hexOrRgb === "string" ? hexToRgb(hexOrRgb) : hexOrRgb;
  if (!rgb) return 0;

  return (
    0.2126 * canalALineal(rgb.r) +
    0.7152 * canalALineal(rgb.g) +
    0.0722 * canalALineal(rgb.b)
  );
}

/**
 * Qué hace: mide el contraste entre dos colores: 1 es ninguno y
 *           21 es el máximo, negro sobre blanco.
 * Recibe: los dos colores.
 * Devuelve: el ratio de contraste.
 */
export function getContrastRatio(colorA, colorB) {
  const luminanciaA = getRelativeLuminance(colorA);
  const luminanciaB = getRelativeLuminance(colorB);
  const masClara = Math.max(luminanciaA, luminanciaB);
  const masOscura = Math.min(luminanciaA, luminanciaB);
  return (masClara + 0.05) / (masOscura + 0.05);
}

/**
 * Qué hace: elige si sobre un fondo se lee mejor el texto claro o
 *           el oscuro, comparando el contraste de cada uno.
 * Recibe: el color de fondo y, si se quiere, los dos candidatos.
 * Devuelve: el color de texto que mejor se lee.
 */
export function getContrastingTextColor(
  backgroundHex,
  lightColor = "#ffffff",
  darkColor = "#111827"
) {
  const contrasteConClaro = getContrastRatio(backgroundHex, lightColor);
  const contrasteConOscuro = getContrastRatio(backgroundHex, darkColor);
  return contrasteConClaro >= contrasteConOscuro ? lightColor : darkColor;
}

/**
 * Qué hace: aclara u oscurece un color un porcentaje: positivo
 *           aclara hacia el blanco y negativo oscurece al negro.
 * Recibe: el color y el factor, de -1 a 1.
 * Devuelve: el color nuevo, o null si el color no vale.
 */
export function adjustHexBrightness(hex, factor = 0) {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;

  const ajustarCanal = (canal) => {
    if (factor >= 0) {
      return canal + (255 - canal) * factor;
    }
    return canal * (1 + factor);
  };

  return rgbToHex(
    ajustarCanal(rgb.r),
    ajustarCanal(rgb.g),
    ajustarCanal(rgb.b)
  );
}
