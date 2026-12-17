// js/features/categorias/categoriesUI.js
// Qué hace este archivo: coordina la pantalla de categorías. Escucha
// el modelo, reparte las tarjetas en sus tres columnas (cantidad,
// contar y fórmulas) y conecta los botones de crear. Las tarjetas
// viven en categoriasTarjeta.js y categoriasFormula.js; las reglas
// y guardados, en categoriesService.js.

import { showAlert } from "../../shared/modalDialog.js";
import { quitarAvisoCargando } from "../../shared/cargando.js";
import {
  watchCategories,
  createCountCategory,
  createFormulaCategory
} from "./categoriesService.js";
import { crearTarjetaCategoria } from "./categoriasTarjeta.js";
import { crearTarjetaFormula } from "./categoriasFormula.js";

// Estado de la pantalla. Solo este archivo lo toca; las tarjetas
// reciben un contexto para leerlo y pedir repintar.
let dejarDeEscuchar = null;
let modeloActual = null;
let idFormulaEnEdicion = null;
let idElementoEnEdicion = null;

/**
 * Qué hace: prepara el contexto que se pasa a cada tarjeta: qué se
 *           está editando y cómo avisar de cambios y repintar.
 * Recibe: nada; usa el estado de la pantalla.
 * Devuelve: el contexto para las tarjetas.
 */
function contextoTarjetas() {
  return {
    idFormulaEnEdicion,
    idElementoEnEdicion,
    setIdFormulaEnEdicion: (id) => {
      idFormulaEnEdicion = id;
    },
    setIdElementoEnEdicion: (id) => {
      idElementoEnEdicion = id;
    },
    repintar: renderCurrentModel
  };
}

/**
 * Qué hace: busca las tres columnas de la pantalla.
 * Recibe: nada.
 * Devuelve: las columnas de cantidad, contar y fórmulas, o null si
 *           no estamos en esta pantalla.
 */
function buscarColumnas() {
  const cantidad = document.getElementById("lista-cantidad");
  const contar = document.getElementById("lista-contar");
  const formulas = document.getElementById("lista-formulas");
  if (!cantidad || !contar || !formulas) return null;
  return { cantidad, contar, formulas };
}

/**
 * Qué hace: pinta el modelo actual: la tarjeta de complementos de
 *           cantidad, las categorías de contar visibles y las
 *           fórmulas, cada una en su columna.
 * Recibe: nada; usa el modelo guardado.
 * Devuelve: nada.
 */
function renderCurrentModel() {
  if (!modeloActual) return;
  quitarAvisoCargando("cargando-categorias");

  const columnas = buscarColumnas();
  if (!columnas) return;

  columnas.cantidad.innerHTML = "";
  columnas.contar.innerHTML = "";
  columnas.formulas.innerHTML = "";

  const contexto = contextoTarjetas();
  const {
    dataTarjetaCantidad,
    docsContarVisibles,
    docsFormulas,
    opcionesDisponiblesParaFormulas
  } = modeloActual;

  if (dataTarjetaCantidad) {
    columnas.cantidad.appendChild(
      crearTarjetaCategoria(
        dataTarjetaCantidad.id,
        dataTarjetaCantidad.data,
        contexto
      )
    );
  }

  docsContarVisibles.forEach((docItem) => {
    columnas.contar.appendChild(
      crearTarjetaCategoria(docItem.id, docItem.data, contexto)
    );
  });

  docsFormulas.forEach((docItem) => {
    columnas.formulas.appendChild(
      crearTarjetaFormula(
        docItem.id,
        docItem.data,
        opcionesDisponiblesParaFormulas,
        contexto
      )
    );
  });
}

/**
 * Qué hace: conecta un botón de crear con su casilla de nombre:
 *           al pulsarlo crea, limpia la casilla o avisa del error.
 * Recibe: el botón, la casilla y la acción de crear.
 * Devuelve: nada.
 */
function conectarCreador(boton, casilla, crear) {
  if (!boton || !casilla) return;

  boton.onclick = async () => {
    const nombreLimpio = casilla.value.trim();
    if (!nombreLimpio) return;

    try {
      boton.disabled = true;
      await crear(nombreLimpio);
      casilla.value = "";
    } catch (err) {
      await showAlert("Error: " + (err?.message || ""), "❌ ERROR");
    } finally {
      boton.disabled = false;
    }
  };
}

/**
 * Qué hace: conecta los dos creadores de la pantalla: categoría de
 *           contar y fórmula.
 * Recibe: nada.
 * Devuelve: nada.
 */
function conectarCreadores() {
  conectarCreador(
    document.getElementById("btn-add-categoria-contar"),
    document.getElementById("new-title-contar"),
    createCountCategory
  );
  conectarCreador(
    document.getElementById("btn-add-formula"),
    document.getElementById("new-title-formula"),
    createFormulaCategory
  );
}

/**
 * Qué hace: pone en marcha la pantalla de categorías: conecta los
 *           creadores y escucha el modelo para repintar al cambiar.
 * Recibe: el usuario conectado, si se pasa.
 * Devuelve: una función para apagar la pantalla al salir. Si no
 *           estamos en ella, una función vacía.
 */
export function initCategoriesUI(uid = null) {
  const hayColumnas =
    document.getElementById("lista-cantidad") ||
    document.getElementById("lista-contar") ||
    document.getElementById("lista-formulas");

  if (!hayColumnas) {
    return () => {};
  }

  conectarCreadores();

  if (dejarDeEscuchar) {
    dejarDeEscuchar();
    dejarDeEscuchar = null;
  }

  dejarDeEscuchar = watchCategories(
    (model) => {
      modeloActual = model;
      renderCurrentModel();
    },
    async (err) => {
      await showAlert(err?.message || "Error al escuchar categorías.", "❌ ERROR");
    },
    uid
  );

  return () => {
    if (dejarDeEscuchar) {
      dejarDeEscuchar();
      dejarDeEscuchar = null;
    }
  };
}
