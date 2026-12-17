// js/features/calendario/dayEditorUI.js
// Qué hace este archivo: abre la ventana para editar un día del diario
// y coordina guardar o eliminar ese día. Los controles viven en
// editorDiaControles.js y el manejo de datos en editorDiaDatos.js.
// Aquí solo se coordina: abrir, guardar, eliminar y cerrar.

import { state } from "../../core/state.js";
import { showConfirm, showAlert } from "../../shared/modalDialog.js";
import { calcularTotales } from "./totalsService.js";
import {
  formatMonthKey,
  saveDayEntry,
  deleteDayEntry
} from "./calendarRepository.js";
import {
  clonarDatos,
  esCategoriaEditable,
  normalizarSeleccion,
  ordenarDatosDia
} from "./editorDiaDatos.js";
import { crearBloqueCategoria } from "./editorDiaControles.js";

/**
 * Qué hace: busca en la página las piezas de la ventana del editor.
 * Recibe: nada.
 * Devuelve: la ventana, el contenedor de categorías, el título y la
 *           casilla de la nota; o null si falta alguna pieza.
 */
function buscarPiezasEditor() {
  const ventana = document.getElementById("modal-editor-dia");
  const contenedorCategorias = document.getElementById(
    "categories-inputs-container"
  );
  const titulo = document.getElementById("editor-date-title");
  const casillaNota = document.getElementById("input-comentario-dia");

  if (!ventana || !contenedorCategorias || !titulo || !casillaNota) {
    return null;
  }
  return { ventana, contenedorCategorias, titulo, casillaNota };
}

/**
 * Qué hace: escribe el título de la ventana, por ejemplo
 *           «EDITAR DÍA: 14/12/2026».
 * Recibe: el elemento del título, el número del día y la fecha del mes.
 * Devuelve: nada.
 */
function pintarTituloEditor(titulo, numeroDia, fechaMes) {
  const mes = String(fechaMes.getMonth() + 1).padStart(2, "0");
  const ano = fechaMes.getFullYear();
  titulo.textContent = `EDITAR DÍA: ${String(numeroDia).padStart(2, "0")}/${mes}/${ano}`;
}

/**
 * Qué hace: rellena la ventana con un bloque por cada categoría
 *           editable, ya con lo que el día tenía elegido.
 * Recibe: el contenedor, los datos del día en edición y las categorías.
 * Devuelve: nada.
 */
function rellenarCategorias(contenedor, datosDia, categorias) {
  contenedor.innerHTML = "";

  Object.keys(categorias || {}).forEach((categoriaId) => {
    if (!esCategoriaEditable(categoriaId)) return;

    const categoria = categorias[categoriaId];
    if (!categoria) return;

    normalizarSeleccion(datosDia, categoria, categoriaId);
    contenedor.appendChild(
      crearBloqueCategoria(datosDia, categoria, categoriaId)
    );
  });
}

/**
 * Qué hace: comprueba que hay una sesión activa antes de guardar.
 * Recibe: nada.
 * Devuelve: el identificador del usuario, o null avisando al usuario
 *           si no hay sesión.
 */
async function usuarioConSesion() {
  const uid = state.usuarioActual?.uid;
  if (!uid) {
    await showAlert("No hay una sesión de usuario activa.", "⚠️ SESIÓN");
    return null;
  }
  return uid;
}

/**
 * Qué hace: recalcula los totales del mes como si el día ya estuviera
 *           guardado o eliminado, para guardarlos junto con el cambio.
 * Recibe: los datos del mes, el número del día, los datos nuevos del
 *         día (o null si se elimina), las categorías y la fecha.
 * Devuelve: los totales actualizados del mes.
 */
function totalesConCambio(datosMes, numeroDia, datosNuevos, categorias, fechaMes) {
  const copiaMes = clonarDatos(datosMes || {});
  if (datosNuevos) {
    copiaMes[numeroDia] = datosNuevos;
  } else {
    delete copiaMes[numeroDia];
    delete copiaMes["valoresTotales"];
  }
  return calcularTotales(copiaMes, categorias, fechaMes) || {};
}

/**
 * Qué hace: guarda el día editado en Firestore y cierra la ventana.
 * Recibe: todo lo que necesita el guardado, agrupado en un objeto.
 * Devuelve: una promesa que termina al guardar o al mostrar el error.
 */
async function guardarDia(contexto) {
  const uid = await usuarioConSesion();
  if (!uid) return;

  const botonGuardar = document.getElementById("btn-guardar-dia");
  try {
    botonGuardar.disabled = true;
    contexto.datosDia.comentario = contexto.casillaNota.value || "";

    const datosOrdenados = ordenarDatosDia(
      contexto.datosDia,
      contexto.categorias
    );
    const tieneDatos = Object.keys(datosOrdenados).length > 0;

    const totales = totalesConCambio(
      contexto.datosMes,
      contexto.numeroDia,
      tieneDatos ? datosOrdenados : null,
      contexto.categorias,
      contexto.fechaMes
    );

    await saveDayEntry(
      uid,
      formatMonthKey(contexto.fechaMes),
      contexto.numeroDia,
      tieneDatos ? datosOrdenados : null,
      totales,
      contexto.datosOriginales
    );

    contexto.ventana.classList.add("hidden");
    if (typeof contexto.alGuardar === "function") contexto.alGuardar();
  } catch (error) {
    await showAlert(error?.message || "Error al guardar el día.", "❌ ERROR");
  } finally {
    botonGuardar.disabled = false;
  }
}

/**
 * Qué hace: pide confirmación y elimina todos los datos del día.
 * Recibe: todo lo que necesita el borrado, agrupado en un objeto.
 * Devuelve: una promesa que termina al eliminar, al cancelar o al
 *           mostrar el error.
 */
async function eliminarDia(contexto) {
  const uid = await usuarioConSesion();
  if (!uid) return;

  const confirmado = await showConfirm(
    `¿Deseas eliminar todos los datos introducidos para el día ${contexto.numeroDia}?`,
    "⚠️ ELIMINAR DÍA"
  );
  if (!confirmado) return;

  const botonEliminar = document.getElementById("btn-eliminar-dia");
  try {
    botonEliminar.disabled = true;

    const totales = totalesConCambio(
      contexto.datosMes,
      contexto.numeroDia,
      null,
      contexto.categorias,
      contexto.fechaMes
    );

    await deleteDayEntry(
      uid,
      formatMonthKey(contexto.fechaMes),
      contexto.numeroDia,
      totales
    );

    contexto.ventana.classList.add("hidden");
    if (typeof contexto.alGuardar === "function") contexto.alGuardar();
  } catch (error) {
    await showAlert(error?.message || "Error al eliminar el día.", "❌ ERROR");
  } finally {
    botonEliminar.disabled = false;
  }
}

/**
 * Qué hace: conecta los botones Guardar, Eliminar y Cancelar de la
 *           ventana con el día que se está editando.
 * Recibe: el contexto de la edición.
 * Devuelve: nada.
 */
function conectarBotonesEditor(contexto) {
  document.getElementById("btn-guardar-dia").onclick = () =>
    guardarDia(contexto);
  document.getElementById("btn-eliminar-dia").onclick = () =>
    eliminarDia(contexto);
  document.getElementById("btn-cerrar-editor").onclick = () =>
    contexto.ventana.classList.add("hidden");
}

/**
 * Qué hace: abre el editor de un día con sus datos actuales. Se edita
 *           una copia: hasta que no se pulsa Guardar, nada cambia.
 * Recibe: el número del día, la fecha del mes, los datos del mes, las
 *         categorías y qué hacer después de guardar o eliminar.
 * Devuelve: nada; deja la ventana abierta en pantalla.
 */
export function abrirEditorDia(
  numeroDia,
  fechaMes,
  datosMes,
  categorias,
  alGuardar
) {
  const piezas = buscarPiezasEditor();
  if (!piezas) return;

  const datosOriginales = clonarDatos(datosMes?.[numeroDia] || {});
  const datosDia = clonarDatos(datosOriginales);

  pintarTituloEditor(piezas.titulo, numeroDia, fechaMes);
  rellenarCategorias(piezas.contenedorCategorias, datosDia, categorias);
  piezas.casillaNota.value = datosDia.comentario || "";
  piezas.ventana.classList.remove("hidden");

  conectarBotonesEditor({
    numeroDia,
    fechaMes,
    datosMes,
    categorias,
    datosDia,
    datosOriginales,
    casillaNota: piezas.casillaNota,
    ventana: piezas.ventana,
    alGuardar
  });
}
