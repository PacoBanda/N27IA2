// js/features/configuracion-visual/visualConfigUI.js
// Qué hace este archivo: coordina la configuración visual en
// pantalla: carga la del usuario al entrar, la aplica, rellena los
// controles si la pantalla los tiene y guarda los cambios con
// vista previa en directo. Los valores seguros viven en
// configuracionVisualDatos.js y Firestore en visualConfigService.js.

import {
  DEFAULT_VISUAL_CONFIG,
  sanitizeVisualConfig,
  applyVisualConfigToDom,
  loadVisualConfig,
  saveVisualConfig
} from "./visualConfigService.js";
import { setState } from "../../core/state.js";
import { showAlert } from "../../shared/modalDialog.js";

// Cada carga lleva un número: si llega una respuesta vieja después
// de pedir otra, se descarta para no aplicar la configuración de
// otro usuario o de un momento anterior.
let numeroDeCarga = 0;
let guardando = false;
let desconectarControles = null;

/**
 * Qué hace: saca el identificador del usuario de lo que pase quien
 *           inicializa: una función que lo devuelve, el texto
 *           suelto o un objeto con uid.
 * Recibe: la fuente del identificador.
 * Devuelve: el identificador, o null si no hay.
 */
function resolverUid(fuenteUid) {
  if (typeof fuenteUid === "function") {
    return fuenteUid() || null;
  }
  if (typeof fuenteUid === "string" && fuenteUid.trim()) {
    return fuenteUid.trim();
  }
  if (fuenteUid && typeof fuenteUid === "object" && fuenteUid.uid) {
    return fuenteUid.uid;
  }
  return null;
}

/**
 * Qué hace: busca los controles de configuración visual en la
 *           pantalla actual. Muchas pantallas no los tienen; en
 *           ese caso quedan a null y no pasa nada.
 * Recibe: nada.
 * Devuelve: tema, color, densidad y botón de guardar encontrados.
 */
function buscarControles() {
  return {
    tema: document.querySelector("[data-visual-theme]"),
    color: document.querySelector("[data-visual-primary]"),
    densidad: document.querySelector("[data-visual-density]"),
    botonGuardar: document.querySelector("[data-visual-save]")
  };
}

/**
 * Qué hace: rellena los controles con la configuración actual, si
 *           la pantalla los tiene.
 * Recibe: la configuración a mostrar.
 * Devuelve: nada.
 */
export function populateVisualControls(configuracion = DEFAULT_VISUAL_CONFIG) {
  const segura = sanitizeVisualConfig(configuracion);
  const controles = buscarControles();

  if (controles.tema) controles.tema.value = segura.tema;
  if (controles.color) controles.color.value = segura.colorPrimario;
  if (controles.densidad) controles.densidad.value = segura.densidad;
}

/**
 * Qué hace: aplica una configuración a la página, la deja en el
 *           estado compartido y rellena los controles.
 * Recibe: la configuración a aplicar.
 * Devuelve: la configuración segura que ha quedado aplicada.
 */
function aplicarYRecordar(configuracion) {
  const aplicada = applyVisualConfigToDom(configuracion);
  setState({ visualConfig: aplicada });
  populateVisualControls(aplicada);
  return aplicada;
}

/**
 * Qué hace: carga la configuración visual del usuario al entrar, o
 *           la de por defecto si no hay sesión, y la aplica. Si la
 *           carga falla, aplica la de por defecto para que la app
 *           se vea bien igualmente.
 * Recibe: el identificador del usuario, o nada sin sesión.
 * Devuelve: la configuración que ha quedado aplicada.
 */
export async function syncVisualConfigForUser(uid = null) {
  const miCarga = ++numeroDeCarga;
  const uidPedido = uid || null;

  try {
    const configuracion = uidPedido
      ? await loadVisualConfig(uidPedido)
      : { ...DEFAULT_VISUAL_CONFIG };

    if (miCarga !== numeroDeCarga) {
      return sanitizeVisualConfig(configuracion);
    }

    return aplicarYRecordar(configuracion);
  } catch (error) {
    if (miCarga !== numeroDeCarga) {
      return { ...DEFAULT_VISUAL_CONFIG };
    }

    const aplicada = aplicarYRecordar(DEFAULT_VISUAL_CONFIG);
    console.error("[visualConfigUI] Error cargando configuración visual:", error);
    return aplicada;
  }
}

/**
 * Qué hace: lee la configuración elegida en los controles, usando
 *           los valores de por defecto en los que falten.
 * Recibe: los controles de la pantalla.
 * Devuelve: la configuración segura elegida.
 */
function leerControles(controles) {
  return sanitizeVisualConfig({
    tema: controles.tema ? controles.tema.value : DEFAULT_VISUAL_CONFIG.tema,
    colorPrimario: controles.color
      ? controles.color.value
      : DEFAULT_VISUAL_CONFIG.colorPrimario,
    densidad: controles.densidad
      ? controles.densidad.value
      : DEFAULT_VISUAL_CONFIG.densidad
  });
}

/**
 * Qué hace: conecta los controles de configuración visual si la
 *           pantalla los tiene: al tocarlos se ve el cambio en
 *           directo y el botón lo guarda en la cuenta del usuario.
 * Recibe: cómo saber quién está conectado al guardar.
 * Devuelve: la función para desconectar los controles.
 */
export function initVisualConfigUI(fuenteUid) {
  if (typeof desconectarControles === "function") {
    desconectarControles();
    desconectarControles = null;
  }

  const controles = buscarControles();
  const hayControles =
    controles.tema || controles.color || controles.densidad || controles.botonGuardar;
  if (!hayControles) {
    return () => {};
  }

  // Aplica en directo lo elegido, sin guardarlo todavía.
  const vistaPrevia = () => {
    const aplicada = applyVisualConfigToDom(leerControles(controles));
    setState({ visualConfig: aplicada });
  };

  // Guarda lo elegido en la cuenta; sin sesión solo lo aplica.
  const alGuardar = async () => {
    if (guardando) return;

    const uid = resolverUid(fuenteUid);
    const elegida = leerControles(controles);

    guardando = true;
    if (controles.botonGuardar) controles.botonGuardar.disabled = true;

    try {
      const guardada = uid
        ? await saveVisualConfig(uid, elegida)
        : applyVisualConfigToDom(elegida);

      aplicarYRecordar(guardada);
      await showAlert("Configuración visual guardada correctamente.", "✅ GUARDADO");
    } catch (error) {
      await showAlert(
        error?.message || "No se pudo guardar la configuración visual.",
        "❌ ERROR"
      );
    } finally {
      guardando = false;
      if (controles.botonGuardar) controles.botonGuardar.disabled = false;
    }
  };

  controles.tema?.addEventListener("change", vistaPrevia);
  controles.color?.addEventListener("input", vistaPrevia);
  controles.densidad?.addEventListener("change", vistaPrevia);
  controles.botonGuardar?.addEventListener("click", alGuardar);

  desconectarControles = () => {
    controles.tema?.removeEventListener("change", vistaPrevia);
    controles.color?.removeEventListener("input", vistaPrevia);
    controles.densidad?.removeEventListener("change", vistaPrevia);
    controles.botonGuardar?.removeEventListener("click", alGuardar);
  };

  return desconectarControles;
}
