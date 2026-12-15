// js/features/configuracion-visual/configuracionVisualDatos.js
// Qué hace este archivo: define la configuración visual de la app
// (tema, color principal y densidad) y deja cualquier valor que
// llegue en una forma segura. Son datos puros: no toca la pantalla
// ni Firestore, así que se puede probar solo.

import {
  normalizeHex,
  getContrastingTextColor,
  adjustHexBrightness
} from "../../shared/color.js";

// Configuración que se usa cuando el usuario aún no ha elegido nada.
export const DEFAULT_VISUAL_CONFIG = Object.freeze({
  tema: "claro", // "claro" | "oscuro"
  colorPrimario: "#2563eb", // Color principal de acento
  densidad: "normal" // "compacta" | "normal" | "amplia"
});

// Espacio entre elementos según la densidad elegida.
const ESPACIADO_POR_DENSIDAD = {
  compacta: "0.35rem",
  normal: "0.6rem",
  amplia: "0.9rem"
};

/**
 * Qué hace: deja el tema en un valor válido.
 * Recibe: el tema guardado o elegido.
 * Devuelve: "oscuro" si era oscuro; "claro" en cualquier otro caso.
 */
function temaSeguro(tema) {
  return tema === "oscuro" ? "oscuro" : "claro";
}

/**
 * Qué hace: deja la densidad en un valor válido.
 * Recibe: la densidad guardada o elegida.
 * Devuelve: la densidad si es conocida; la normal si no.
 */
function densidadSegura(densidad) {
  return ["compacta", "normal", "amplia"].includes(densidad)
    ? densidad
    : DEFAULT_VISUAL_CONFIG.densidad;
}

/**
 * Qué hace: completa y limpia una configuración visual, poniendo
 *           los valores de por defecto donde falte algo o no valga.
 * Recibe: la configuración tal como llega de Firestore o del formulario.
 * Devuelve: la configuración segura, lista para aplicar y guardar.
 */
export function sanitizeVisualConfig(configuracion = {}) {
  return {
    tema: temaSeguro(configuracion?.tema),
    colorPrimario:
      normalizeHex(configuracion?.colorPrimario) ||
      DEFAULT_VISUAL_CONFIG.colorPrimario,
    densidad: densidadSegura(configuracion?.densidad)
  };
}

/**
 * Qué hace: calcula las variables de estilo que salen de la
 *           configuración: color principal, su tono al pasar por
 *           encima, el texto que se lee sobre él y el espaciado.
 * Recibe: la configuración ya limpia.
 * Devuelve: el mapa de variables CSS con sus valores.
 */
function variablesDeEstilo(configuracionSegura) {
  const aclararOscurecer = configuracionSegura.tema === "oscuro" ? 0.12 : -0.12;
  return {
    "--primary-color": configuracionSegura.colorPrimario,
    "--primary-hover":
      adjustHexBrightness(configuracionSegura.colorPrimario, aclararOscurecer) ||
      configuracionSegura.colorPrimario,
    "--primary-contrast": getContrastingTextColor(
      configuracionSegura.colorPrimario
    ),
    "--ui-spacing":
      ESPACIADO_POR_DENSIDAD[configuracionSegura.densidad] ||
      ESPACIADO_POR_DENSIDAD.normal
  };
}

/**
 * Qué hace: aplica la configuración visual a la página: marca el
 *           tema y la densidad y pone las variables de estilo que
 *           usan las pantallas.
 * Recibe: la configuración a aplicar.
 * Devuelve: la configuración segura que ha quedado aplicada.
 */
export function applyVisualConfigToDom(configuracion = DEFAULT_VISUAL_CONFIG) {
  const segura = sanitizeVisualConfig(configuracion);

  if (typeof document === "undefined" || !document.documentElement) {
    return segura;
  }

  const raiz = document.documentElement;
  raiz.dataset.theme = segura.tema;
  raiz.dataset.density = segura.densidad;

  Object.entries(variablesDeEstilo(segura)).forEach(([variable, valor]) => {
    raiz.style.setProperty(variable, valor);
  });

  return segura;
}
