// js/features/precios/pricesUI.js
// Qué hace este archivo: coordina la pantalla de precios. Escucha
// conceptos y precios, manda pintar las tablas y guarda cada cambio
// al salir de la casilla, sin botón de guardar. El pintado vive en
// preciosTabla.js, los datos puros en pricesService.js y Firestore
// en pricesRepository.js.

import { showConfirm, showAlert } from "../../shared/modalDialog.js";
import { quitarAvisoCargando } from "../../shared/cargando.js";
import {
  parseNumericPrice,
  normalizarMesVigencia,
  mesDeVigencia,
  etiquetaMesVigencia,
  buscarColumnaDelMismoMes
} from "./pricesService.js";
import {
  subscribeConceptsForPrices,
  subscribeFixedPrices,
  subscribeVariablePrices,
  createFixedPriceColumn,
  renameFixedPriceColumn,
  deleteFixedPriceColumn,
  saveFixedPriceValue,
  saveVariablePriceValue
} from "./pricesRepository.js";
import { pintarPreciosFijos, pintarPreciosVariables } from "./preciosTabla.js";

// Estado de la pantalla. Solo este archivo lo toca.
let usuarioActual = null;
let anioActivo = String(new Date().getFullYear());
let listaConceptos = [];
let columnasFijas = [];
let documentosVariables = [];
let dejarDeEscucharConceptos = null;
let dejarDeEscucharFijos = null;
let dejarDeEscucharVariables = null;
let botonesConectados = false;
let creandoColumnaFija = false;

// Columnas que se están moviendo o borrando: quedan deshabilitadas
// hasta terminar, para no operar dos veces sobre la misma.
const columnasEnOperacion = new Set();

/**
 * Qué hace: cancela una escucha de Firestore si estaba activa.
 * Recibe: la función de cancelación.
 * Devuelve: null, para dejar la variable limpia.
 */
function cancelarEscucha(funcionCancelar) {
  if (typeof funcionCancelar === "function") {
    funcionCancelar();
  }
  return null;
}

/**
 * Qué hace: cancela las tres escuchas de la pantalla.
 * Recibe: nada.
 * Devuelve: nada.
 */
function cancelarEscuchas() {
  dejarDeEscucharConceptos = cancelarEscucha(dejarDeEscucharConceptos);
  dejarDeEscucharFijos = cancelarEscucha(dejarDeEscucharFijos);
  dejarDeEscucharVariables = cancelarEscucha(dejarDeEscucharVariables);
}

/**
 * Qué hace: repinta la tabla de precios fijos con el estado actual.
 * Recibe: nada.
 * Devuelve: nada.
 */
export function renderPreciosFijos() {
  quitarAvisoCargando("cargando-precios");
  pintarPreciosFijos(listaConceptos, columnasFijas, columnasEnOperacion);
}

/**
 * Qué hace: repinta la tabla de precios variables con el estado actual.
 * Recibe: nada.
 * Devuelve: nada.
 */
export function renderPreciosVariables() {
  pintarPreciosVariables(listaConceptos, documentosVariables, anioActivo);
}

/**
 * Qué hace: cambia el mes de vigencia de una columna de precios
 *           fijos. Solo se eligen mes y año; por dentro se guarda
 *           el día 1. Avisa si ese mes ya tiene columna.
 * Recibe: el selector de mes que cambió.
 * Devuelve: una promesa que termina al mover o al avisar.
 */
async function cambiarFechaColumna(casillaFecha) {
  const oldId = casillaFecha.dataset.oldId;
  const newId = normalizarMesVigencia(casillaFecha.value);
  if (!oldId) return;

  if (!newId) {
    casillaFecha.value = mesDeVigencia(oldId) || "";
    await showAlert(
      "Elige un mes y un año válidos para la entrada en vigor.",
      "⚠️ MES NO VÁLIDO"
    );
    return;
  }

  if (mesDeVigencia(oldId) === mesDeVigencia(newId)) {
    casillaFecha.value = mesDeVigencia(oldId);
    return;
  }

  if (buscarColumnaDelMismoMes(columnasFijas, newId, oldId)) {
    casillaFecha.value = mesDeVigencia(oldId) || "";
    await showAlert(
      `Ya existe una columna de precios para ${etiquetaMesVigencia(newId)}. ` +
        "Cada mes solo puede tener una columna.",
      "⚠️ MES REPETIDO"
    );
    return;
  }

  if (columnasEnOperacion.has(oldId)) return;
  columnasEnOperacion.add(oldId);
  renderPreciosFijos();

  try {
    const docOld = columnasFijas.find((d) => d.id === oldId);
    if (docOld) {
      await renameFixedPriceColumn(usuarioActual, oldId, newId, docOld.data);
    }
  } finally {
    columnasEnOperacion.delete(oldId);
    renderPreciosFijos();
  }
}

/**
 * Qué hace: guarda el precio fijo escrito en una casilla, limpio.
 * Recibe: la casilla que cambió.
 * Devuelve: una promesa que termina al guardar.
 */
async function guardarPrecioFijo(casilla) {
  const dateId = casilla.dataset.id;
  const conceptoId = casilla.dataset.concepto;
  if (!dateId || !conceptoId) return;
  const numericValue = parseNumericPrice(casilla.value);
  casilla.value = String(numericValue);
  await saveFixedPriceValue(usuarioActual, dateId, conceptoId, numericValue);
}

/**
 * Qué hace: guarda el precio variable escrito en una casilla de mes.
 * Recibe: la casilla que cambió.
 * Devuelve: una promesa que termina al guardar.
 */
async function guardarPrecioVariable(casilla) {
  const idConcepto = casilla.dataset.idConcepto;
  const monthKey = casilla.dataset.mes;
  if (!idConcepto || !monthKey) return;
  const numericValue = parseNumericPrice(casilla.value);
  casilla.value = String(numericValue);
  const docId = `${idConcepto}_${anioActivo}`;
  await saveVariablePriceValue(
    usuarioActual,
    docId,
    idConcepto,
    monthKey,
    numericValue
  );
}

/**
 * Qué hace: atiende cualquier cambio en las tablas según la casilla:
 *           mes de columna, precio fijo o precio variable.
 * Recibe: el evento de cambio.
 * Devuelve: una promesa que termina al guardar o al avisar del error.
 */
async function alCambiarCasilla(e) {
  if (!usuarioActual) return;
  const target = e.target;
  if (!(target instanceof HTMLElement)) return;

  try {
    if (target.classList.contains("input-fecha-columna")) {
      await cambiarFechaColumna(target);
    } else if (target.classList.contains("input-valor-fijo")) {
      await guardarPrecioFijo(target);
    } else if (target.classList.contains("input-matriz-var")) {
      await guardarPrecioVariable(target);
    }
  } catch (err) {
    await showAlert(
      err?.message || "No se pudo guardar el cambio de precio.",
      "❌ ERROR"
    );
  }
}

/**
 * Qué hace: atiende el botón de eliminar una columna de precios
 *           fijos, pidiendo confirmación y bloqueándola mientras tanto.
 * Recibe: el evento de clic.
 * Devuelve: una promesa que termina al eliminar, cancelar o fallar.
 */
async function alHacerClic(e) {
  if (!usuarioActual) return;
  const target = e.target;
  if (!(target instanceof HTMLElement)) return;

  const delBtn = target.closest(".btn-eliminar-columna");
  if (!(delBtn instanceof HTMLButtonElement)) return;

  const fechaId = delBtn.dataset.fecha;
  if (!fechaId || columnasEnOperacion.has(fechaId)) return;

  const confirmed = await showConfirm(
    "¿Eliminar esta columna de precios fijos?",
    "⚠️ ELIMINAR COLUMNA"
  );
  if (!confirmed) return;

  columnasEnOperacion.add(fechaId);
  renderPreciosFijos();
  try {
    await deleteFixedPriceColumn(usuarioActual, fechaId);
  } catch (err) {
    await showAlert(
      err?.message || "No se pudo eliminar la columna de precios fijos.",
      "❌ ERROR"
    );
  } finally {
    columnasEnOperacion.delete(fechaId);
    renderPreciosFijos();
  }
}

/**
 * Qué hace: enseña u oculta el bloque de precios fijos.
 * Recibe: nada.
 * Devuelve: nada.
 */
function alternarBloqueFijo() {
  document.getElementById("bloque-fijo")?.classList.toggle("hidden");
}

/**
 * Qué hace: añade una columna de precios fijos para el mes y año
 *           elegidos en el selector. Por dentro entra en vigor el
 *           día 1. Avisa si ese mes ya tiene columna y un doble
 *           toque no crea dos columnas.
 * Recibe: nada.
 * Devuelve: una promesa que termina al crear o al avisar del error.
 */
async function anadirColumnaFija() {
  if (!usuarioActual || creandoColumnaFija) return;
  const btnAdd = document.getElementById("btnAñadirFijo");
  const selectorMes = document.getElementById("mes-nueva-columna-fija");
  const fechaVigor = normalizarMesVigencia(selectorMes?.value);

  if (!fechaVigor) {
    await showAlert(
      "Elige primero el mes y el año en que entrarán en vigor los precios.",
      "⚠️ MES NO VÁLIDO"
    );
    selectorMes?.focus();
    return;
  }

  if (buscarColumnaDelMismoMes(columnasFijas, fechaVigor)) {
    await showAlert(
      `Ya existe una columna de precios para ${etiquetaMesVigencia(fechaVigor)}. ` +
        "Cada mes solo puede tener una columna.",
      "⚠️ MES REPETIDO"
    );
    return;
  }

  creandoColumnaFija = true;
  if (btnAdd) btnAdd.disabled = true;
  try {
    await createFixedPriceColumn(usuarioActual, fechaVigor);
  } catch (err) {
    await showAlert(
      err?.message || "No se pudo añadir la columna de precios fijos.",
      "❌ ERROR"
    );
  } finally {
    creandoColumnaFija = false;
    if (btnAdd) btnAdd.disabled = false;
  }
}

/**
 * Qué hace: conecta botones y la escucha de cambios y clics de las
 *           tablas. Solo una vez.
 * Recibe: nada.
 * Devuelve: nada.
 */
function conectarEventos() {
  if (botonesConectados) return;
  botonesConectados = true;

  document
    .getElementById("btn-toggle-fijo")
    ?.addEventListener("click", alternarBloqueFijo);
  document
    .getElementById("btnAñadirFijo")
    ?.addEventListener("click", anadirColumnaFija);
  document.addEventListener("change", alCambiarCasilla);
  document.addEventListener("click", alHacerClic);
}

/**
 * Qué hace: desconecta botones y escuchas de la pantalla al salir,
 *           para que no sigan actuando en otras pantallas.
 * Recibe: nada.
 * Devuelve: nada.
 */
function desconectarEventos() {
  if (!botonesConectados) return;
  botonesConectados = false;

  document
    .getElementById("btn-toggle-fijo")
    ?.removeEventListener("click", alternarBloqueFijo);
  document
    .getElementById("btnAñadirFijo")
    ?.removeEventListener("click", anadirColumnaFija);
  document.removeEventListener("change", alCambiarCasilla);
  document.removeEventListener("click", alHacerClic);
}

/**
 * Qué hace: avisa de un error de carga con su mensaje.
 * Recibe: el error y el mensaje si no trae texto.
 * Devuelve: una promesa que termina al cerrar el aviso.
 */
async function avisarErrorCarga(err, mensaje) {
  await showAlert(err?.message || mensaje, "❌ ERROR");
}

/**
 * Qué hace: pone en marcha la pantalla de precios: escucha conceptos
 *           y precios y repinta cada tabla al cambiar sus datos.
 * Recibe: el usuario conectado y el año a mostrar si se pasa.
 * Devuelve: una función para apagar la pantalla al salir. Si no
 *           estamos en ella, una función vacía.
 */
export function initPricesUI(uid, year = null) {
  const hayTablas = Boolean(
    document.getElementById("tbodyPrecioFijo") ||
      document.getElementById("tbodyPrecioVariable")
  );
  if (!hayTablas || !uid) {
    return () => {};
  }

  const selectorMes = document.getElementById("mes-nueva-columna-fija");
  if (selectorMes && !selectorMes.value) {
    selectorMes.value = mesDeVigencia(new Date().toISOString());
  }

  cancelarEscuchas();
  usuarioActual = uid;
  anioActivo = year ? String(year) : String(new Date().getFullYear());
  conectarEventos();

  dejarDeEscucharConceptos = subscribeConceptsForPrices(
    uid,
    (concepts) => {
      listaConceptos = concepts;
      renderPreciosFijos();
      renderPreciosVariables();
    },
    (err) => avisarErrorCarga(err, "Error al cargar los conceptos para precios.")
  );

  dejarDeEscucharFijos = subscribeFixedPrices(
    uid,
    (docs) => {
      columnasFijas = docs;
      renderPreciosFijos();
    },
    (err) => avisarErrorCarga(err, "Error al cargar los precios fijos.")
  );

  dejarDeEscucharVariables = subscribeVariablePrices(
    uid,
    (docs) => {
      documentosVariables = docs;
      renderPreciosVariables();
    },
    (err) => avisarErrorCarga(err, "Error al cargar los precios variables.")
  );

  return () => {
    cancelarEscuchas();
    desconectarEventos();
    columnasEnOperacion.clear();
    creandoColumnaFija = false;
    usuarioActual = null;
  };
}
