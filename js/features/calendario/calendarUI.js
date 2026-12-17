// js/features/calendario/calendarUI.js
// Qué hace este archivo: es el director de orquesta de la pantalla del
// diario. Guarda el estado (mes mostrado, datos, categorías y columnas),
// escucha los cambios en Firestore y manda pintar. El pintado de la
// lista vive en diarioLista.js y las columnas en diarioColumnas.js;
// los datos, en calendarRepository.js. Aquí solo se coordina.

import { showAlert } from "../../shared/modalDialog.js";
import { quitarAvisoCargando } from "../../shared/cargando.js";
import { abrirEditorDia } from "./dayEditorUI.js";
import { renderizarTotales } from "./totalsUI.js";
import { pintarListaDiario } from "./diarioLista.js";
import {
  abrirConfiguracionColumnas,
  leerConfiguracionColumnas,
  cerrarConfiguracionColumnas
} from "./diarioColumnas.js";
import {
  formatMonthKey,
  subscribeCategories,
  subscribeMonthData,
  subscribeCalendarSlotsConfig,
  crearConfiguracionColumnasSiNoExiste,
  saveCalendarSlotsConfig
} from "./calendarRepository.js";

// Estado de la pantalla. Solo este archivo lo toca; las demás piezas
// reciben los datos que necesitan como parámetros.
let usuarioActual = null;
let configColumnas = {};
let datosMesActual = {};
let categorias = {};
let fechaActual = new Date();

// Funciones para dejar de escuchar Firestore cuando se sale de la
// pantalla o se cambia de mes. Guardarlas evita escuchas duplicadas.
let dejarDeEscucharMes = null;
let dejarDeEscucharCategorias = null;
let dejarDeEscucharColumnas = null;
let botonesConectados = false;

/**
 * Qué hace: cancela una escucha de Firestore si estaba activa.
 * Recibe: la función de cancelación que devolvió la escucha.
 * Devuelve: null, para dejar la variable limpia.
 */
function cancelarEscucha(funcionCancelar) {
  if (typeof funcionCancelar === "function") {
    funcionCancelar();
  }
  return null;
}

/**
 * Qué hace: cancela todas las escuchas de la pantalla del diario.
 * Recibe: nada.
 * Devuelve: nada.
 */
function cancelarTodasLasEscuchas() {
  dejarDeEscucharMes = cancelarEscucha(dejarDeEscucharMes);
  dejarDeEscucharCategorias = cancelarEscucha(dejarDeEscucharCategorias);
  dejarDeEscucharColumnas = cancelarEscucha(dejarDeEscucharColumnas);
}

/**
 * Qué hace: muestra un error al usuario en una ventana.
 * Recibe: el error ocurrido y el mensaje a mostrar si no trae texto.
 * Devuelve: una promesa que termina cuando el usuario cierra la ventana.
 */
async function mostrarError(error, mensajeAlternativo) {
  await showAlert(error?.message || mensajeAlternativo, "❌ ERROR");
}

/**
 * Qué hace: empieza a escuchar los datos del mes mostrado. Cada vez
 *           que cambien en Firestore, repinta la pantalla.
 * Recibe: nada; usa el usuario y el mes del estado.
 * Devuelve: nada.
 */
function escucharMesActual() {
  if (!usuarioActual) return;
  dejarDeEscucharMes = cancelarEscucha(dejarDeEscucharMes);

  const claveMes = formatMonthKey(fechaActual);
  dejarDeEscucharMes = subscribeMonthData(
    usuarioActual,
    claveMes,
    (datos) => {
      datosMesActual = datos || {};
      actualizarPantallaCompleta();
    },
    (error) => mostrarError(error, "Error al cargar los datos del mes.")
  );
}

/**
 * Qué hace: cambia al mes anterior o al siguiente y lo escucha.
 * Recibe: -1 para el mes anterior, 1 para el siguiente.
 * Devuelve: nada.
 */
function cambiarMes(delta) {
  fechaActual = new Date(
    fechaActual.getFullYear(),
    fechaActual.getMonth() + delta,
    1
  );
  datosMesActual = {};
  escucharMesActual();
}

/**
 * Qué hace: guarda la configuración de columnas elegida en la ventana.
 * Recibe: nada; lee la ventana y guarda en Firestore.
 * Devuelve: una promesa que termina al guardar o al mostrar el error.
 */
async function guardarConfiguracionColumnas() {
  if (!usuarioActual) return;

  const nuevoMapa = leerConfiguracionColumnas();

  try {
    await saveCalendarSlotsConfig(usuarioActual, nuevoMapa);
    configColumnas = nuevoMapa;
    cerrarConfiguracionColumnas();
    renderizarCalendarioCompleto();
  } catch (error) {
    await mostrarError(
      error,
      "No se pudo guardar la configuración de columnas."
    );
  }
}

/**
 * Qué hace: abre el editor de un día cuando se toca su fila.
 * Recibe: el número del día tocado.
 * Devuelve: nada.
 */
function alTocarDia(numeroDia) {
  abrirEditorDia(
    numeroDia,
    fechaActual,
    datosMesActual,
    categorias,
    renderizarCalendarioCompleto
  );
}

/**
 * Qué hace: repinta la lista del diario con el estado actual.
 * Recibe: nada.
 * Devuelve: nada.
 */
export function renderizarCalendarioCompleto() {
  quitarAvisoCargando("cargando-calendario");
  pintarListaDiario(
    fechaActual,
    datosMesActual,
    categorias,
    configColumnas,
    alTocarDia
  );
}

/**
 * Qué hace: repinta la lista y el resumen de totales del mes.
 * Recibe: nada.
 * Devuelve: nada.
 */
function actualizarPantallaCompleta() {
  renderizarCalendarioCompleto();
  renderizarTotales(datosMesActual, categorias, fechaActual);
}

/**
 * Qué hace: conecta los botones fijos de la pantalla (mes anterior,
 *           mes siguiente, configurar columnas y guardar o cancelar).
 *           Solo se conectan una vez, aunque se entre varias veces.
 * Recibe: nada.
 * Devuelve: nada.
 */
function conectarBotones() {
  if (botonesConectados) return;
  botonesConectados = true;

  const botonAnterior = document.getElementById("btn-prev");
  const botonSiguiente = document.getElementById("btn-next");
  const botonConfigurar = document.getElementById("btn-config-visual");
  const botonCancelarConfig = document.getElementById("btn-cerrar-config");
  const botonGuardarConfig = document.getElementById("btn-guardar-config");

  if (botonAnterior) botonAnterior.onclick = () => cambiarMes(-1);
  if (botonSiguiente) botonSiguiente.onclick = () => cambiarMes(1);
  if (botonConfigurar) {
    botonConfigurar.onclick = () =>
      abrirConfiguracionColumnas(categorias, configColumnas);
  }
  if (botonCancelarConfig) {
    botonCancelarConfig.onclick = cerrarConfiguracionColumnas;
  }
  if (botonGuardarConfig) {
    botonGuardarConfig.onclick = guardarConfiguracionColumnas;
  }
}

/**
 * Qué hace: si la cuenta entra por primera vez y aún no tiene
 *           configuración de columnas, la crea con los valores por
 *           defecto (Lista_TipoDia, Lista_Turnos y notas visibles) y
 *           la aplica en pantalla en esta misma visita, sin recargar.
 *           Si ya tenía configuración, no se toca nada.
 * Recibe: el identificador del usuario.
 * Devuelve: nada.
 */
function asegurarConfiguracionPorDefecto(uid) {
  crearConfiguracionColumnasSiNoExiste(uid)
    .then((configuracionVigente) => {
      // Solo se aplica si seguimos con el mismo usuario y la escucha
      // no ha traído ya una configuración: así nunca se pisa lo que
      // el usuario tenga guardado o acabe de elegir.
      if (usuarioActual !== uid) return;
      if (Object.keys(configColumnas).length > 0) return;
      configColumnas = configuracionVigente || {};
      actualizarPantallaCompleta();
    })
    .catch((error) =>
      mostrarError(error, "Error al crear la configuración de columnas.")
    );
}

/**
 * Qué hace: empieza a escuchar la configuración de columnas y las
 *           categorías. Cada cambio repinta la pantalla.
 * Recibe: el identificador del usuario.
 * Devuelve: nada.
 */
function escucharConfiguracionYCategorias(uid) {
  dejarDeEscucharColumnas = subscribeCalendarSlotsConfig(
    uid,
    (datosColumnas) => {
      configColumnas = datosColumnas || {};
      actualizarPantallaCompleta();
    },
    (error) =>
      mostrarError(error, "Error al cargar la configuración de columnas.")
  );

  dejarDeEscucharCategorias = subscribeCategories(
    uid,
    (mapaCategorias) => {
      categorias = mapaCategorias || {};
      actualizarPantallaCompleta();
    },
    (error) => mostrarError(error, "Error al cargar las categorías.")
  );
}

/**
 * Qué hace: pone en marcha la pantalla del diario para un usuario.
 * Recibe: el identificador del usuario conectado.
 * Devuelve: una función para apagar la pantalla (cancelar escuchas)
 *           cuando se sale de ella o se cierra sesión. Si no estamos
 *           en la pantalla del diario, devuelve una función vacía.
 */
export function initCalendarUI(uid) {
  const estamosEnDiario = Boolean(document.getElementById("calendar-grid"));
  if (!estamosEnDiario || !uid) {
    return () => {};
  }

  cancelarTodasLasEscuchas();
  usuarioActual = uid;
  conectarBotones();
  escucharMesActual();
  escucharConfiguracionYCategorias(uid);
  asegurarConfiguracionPorDefecto(uid);

  return () => {
    cancelarTodasLasEscuchas();
    usuarioActual = null;
  };
}
