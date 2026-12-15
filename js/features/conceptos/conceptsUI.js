// js/features/conceptos/conceptsUI.js
// Qué hace este archivo: coordina la pantalla de conceptos. Escucha
// conceptos y variables, manda pintar la lista o la fila de edición
// y guarda o elimina. El pintado vive en conceptosTabla.js, los
// datos puros en conceptsService.js y Firestore en
// conceptsRepository.js.

import { showConfirm, showAlert } from "../../shared/modalDialog.js";
import {
  buildVariablesFromCategoryDocs,
  sortConcepts,
  createEmptyConcept,
  prepareConceptSave
} from "./conceptsService.js";
import {
  subscribeConceptVariables,
  subscribeConcepts,
  saveConceptDoc,
  deleteConceptDoc
} from "./conceptsRepository.js";
import { pintarListaConceptos, pintarFilaEdicion } from "./conceptosTabla.js";

// Estado de la pantalla. Solo este archivo lo toca.
let usuarioActual = null;
let dejarDeEscucharVariables = null;
let dejarDeEscucharConceptos = null;
let botonesConectados = false;

const estadoVista = {
  variables: [],
  conceptos: [],
  modoEdicion: null // null | "NUEVO" | id_concepto
};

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
 * Qué hace: cancela las escuchas de variables y conceptos.
 * Recibe: nada.
 * Devuelve: nada.
 */
function cancelarEscuchas() {
  dejarDeEscucharVariables = cancelarEscucha(dejarDeEscucharVariables);
  dejarDeEscucharConceptos = cancelarEscucha(dejarDeEscucharConceptos);
}

/**
 * Qué hace: lee qué pastilla está activa en un grupo de la fila de
 *           edición.
 * Recibe: el cuerpo de la tabla y el campo.
 * Devuelve: el valor elegido, o texto vacío si no hay ninguno.
 */
function valorPastillaActiva(tbody, campo) {
  return (
    tbody.querySelector(`.btn-pill-brutal[data-campo="${campo}"].active`)
      ?.dataset.val || ""
  );
}

/**
 * Qué hace: recoge lo escrito en la fila de edición tal cual, sin
 *           validar todavía.
 * Recibe: el cuerpo de la tabla.
 * Devuelve: los datos del formulario.
 */
function leerFormulario(tbody) {
  return {
    codigo_empresa: document.getElementById("input-concepto-codigo")?.value || "",
    concepto: document.getElementById("input-concepto-nombre")?.value || "",
    clase: valorPastillaActiva(tbody, "clase"),
    variable_cantidad: valorPastillaActiva(tbody, "variable_cantidad"),
    tipo_precio: valorPastillaActiva(tbody, "tipo_precio"),
    forma_pago: valorPastillaActiva(tbody, "forma_pago")
  };
}

/**
 * Qué hace: guarda el concepto de la fila de edición, nuevo o
 *           editado, validando antes con el servicio de datos.
 * Recibe: nada; usa el estado de la pantalla.
 * Devuelve: una promesa que termina al guardar o al avisar del error.
 */
async function guardarConcepto() {
  if (!usuarioActual) return;

  const tbody = document.getElementById("tbody-conceptos");
  if (!tbody) return;

  const editingId = estadoVista.modoEdicion;
  const isEditingExisting = editingId && editingId !== "NUEVO";
  if (isEditingExisting && !estadoVista.conceptos.some((c) => c.id === editingId)) {
    estadoVista.modoEdicion = null;
    renderConceptsUI();
    await showAlert(
      "El concepto que estabas editando ya no existe.",
      "⚠️ AVISO"
    );
    return;
  }

  const btnGuardar = document.getElementById("btn-guardar-inline");
  const btnCancelar = document.getElementById("btn-cancelar-inline");

  try {
    if (btnGuardar) btnGuardar.disabled = true;
    if (btnCancelar) btnCancelar.disabled = true;

    const { conceptId, payload } = prepareConceptSave(
      editingId,
      editingId,
      leerFormulario(tbody)
    );
    await saveConceptDoc(usuarioActual, conceptId, payload);
    estadoVista.modoEdicion = null;
    renderConceptsUI();
  } catch (err) {
    await showAlert(
      err?.message || "Error guardando el concepto.",
      "⚠️ REVISAR DATOS"
    );
  } finally {
    if (btnGuardar) btnGuardar.disabled = false;
    if (btnCancelar) btnCancelar.disabled = false;
  }
}

/**
 * Qué hace: pide confirmación y elimina un concepto, nombrándolo en
 *           el aviso para que no haya duda de cuál es.
 * Recibe: el concepto y el botón que lo pidió.
 * Devuelve: una promesa que termina al eliminar, cancelar o fallar.
 */
async function eliminarConcepto(conceptId, triggerButton = null) {
  if (!usuarioActual || !conceptId) return;

  const conceptObj = estadoVista.conceptos.find((c) => c.id === conceptId);
  const label = conceptObj?.concepto ? `"${conceptObj.concepto}"` : "este concepto";

  const confirmed = await showConfirm(
    `¿Seguro que deseas eliminar ${label}? Esta acción no se puede deshacer.`,
    "⚠️ ELIMINAR CONCEPTO"
  );
  if (!confirmed) return;

  try {
    if (triggerButton) triggerButton.disabled = true;
    await deleteConceptDoc(usuarioActual, conceptId);
  } catch (err) {
    await showAlert(
      err?.message || "Error eliminando el concepto.",
      "❌ ERROR"
    );
  } finally {
    if (triggerButton) triggerButton.disabled = false;
  }
}

/**
 * Qué hace: sale de la edición sin guardar y vuelve a la lista.
 * Recibe: nada.
 * Devuelve: nada.
 */
function salirDeEdicion() {
  estadoVista.modoEdicion = null;
  renderConceptsUI();
}

/**
 * Qué hace: abre la edición de un concepto existente o de uno nuevo
 *           con los valores de partida.
 * Recibe: el identificador del concepto, o nada para uno nuevo.
 * Devuelve: nada; deja la fila de edición pintada.
 */
function empezarEdicion(conceptId = null) {
  const tbody = document.getElementById("tbody-conceptos");
  const tituloModulo = document.getElementById("titulo-modulo");
  if (!tbody || !tituloModulo) return;

  estadoVista.modoEdicion = conceptId || "NUEVO";
  tituloModulo.textContent = conceptId ? "Editando Concepto" : "Nuevo Concepto";

  const data = conceptId
    ? estadoVista.conceptos.find((c) => c.id === conceptId)
    : createEmptyConcept(estadoVista.variables[0]?.id || "");

  if (!data) {
    estadoVista.modoEdicion = null;
    renderConceptsUI();
    return;
  }

  pintarFilaEdicion(tbody, data, {
    variables: estadoVista.variables,
    alGuardar: guardarConcepto,
    alSalir: salirDeEdicion
  });
}

/**
 * Qué hace: repinta la lista de conceptos si no se está editando.
 *           Mientras se edita, la fila de edición manda y las
 *           escuchas no deben pisarla.
 * Recibe: nada; usa el estado de la pantalla.
 * Devuelve: nada.
 */
export function renderConceptsUI() {
  const tituloModulo = document.getElementById("titulo-modulo");
  if (!tituloModulo) return;

  if (estadoVista.modoEdicion) return;

  tituloModulo.textContent = "Conceptos Nómina";
  pintarListaConceptos(estadoVista.conceptos, estadoVista.variables, {
    alEditar: empezarEdicion,
    alEliminar: eliminarConcepto
  });
}

/**
 * Qué hace: conecta el botón de nuevo concepto. Solo una vez.
 * Recibe: nada.
 * Devuelve: nada.
 */
function conectarBotones() {
  if (botonesConectados) return;
  botonesConectados = true;

  const btnNuevo = document.getElementById("btn-nuevo-concepto");
  if (btnNuevo) {
    btnNuevo.addEventListener("click", () => empezarEdicion(null));
  }
}

/**
 * Qué hace: pone en marcha la pantalla de conceptos: escucha
 *           variables y conceptos y repinta al cambiar.
 * Recibe: el usuario conectado.
 * Devuelve: una función para apagar la pantalla al salir. Si no
 *           estamos en ella, una función vacía.
 */
export function initConceptsUI(uid) {
  const hayTabla = Boolean(document.getElementById("tbody-conceptos"));
  if (!hayTabla || !uid) {
    return () => {};
  }

  cancelarEscuchas();
  usuarioActual = uid;
  conectarBotones();

  dejarDeEscucharVariables = subscribeConceptVariables(
    uid,
    (catDocs) => {
      estadoVista.variables = buildVariablesFromCategoryDocs(catDocs);
      renderConceptsUI();
    },
    async (err) => {
      await showAlert(
        err?.message || "Error al cargar variables de categorías.",
        "❌ ERROR"
      );
    }
  );

  dejarDeEscucharConceptos = subscribeConcepts(
    uid,
    (items) => {
      estadoVista.conceptos = sortConcepts(items);
      renderConceptsUI();
    },
    async (err) => {
      await showAlert(
        err?.message || "Error al cargar conceptos de nómina.",
        "❌ ERROR"
      );
    }
  );

  return () => {
    cancelarEscuchas();
    usuarioActual = null;
  };
}
