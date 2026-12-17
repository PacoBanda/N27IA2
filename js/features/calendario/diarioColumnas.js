// js/features/calendario/diarioColumnas.js
// Qué hace este archivo: todo lo relacionado con las columnas que se ven
// en cada fila del diario (qué categoría va en cada columna y si se ve
// la nota). No carga datos ni pinta la lista completa: solo construye
// celdas y maneja la ventana de configurar columnas.

import { nombreVisible } from "../../shared/nombresVisibles.js";

// Orden fijo de las tres columnas configurables del diario.
// En Firestore se guardan como slot_1, slot_2 y slot_3; ese nombre
// interno nunca se enseña al usuario, que ve «Columna 1, 2 y 3».
export const ORDEN_COLUMNAS = ["slot_1", "slot_2", "slot_3"];

// Configuración con la que nace el diario la primera vez que una
// cuenta entra al calendario: columna 1 para Lista_TipoDia, columna 2
// para Lista_Turnos, columna 3 vacía y la columna de notas visible.
// Solo se usa si la cuenta aún no tiene configuración guardada; a
// quien ya la tenga a su manera no se le toca nada.
export const CONFIGURACION_COLUMNAS_POR_DEFECTO = Object.freeze({
  slot_1: "C_tipodia",
  slot_2: "C_turnos",
  slot_3: "",
  slot_nota: "true"
});

/**
 * Qué hace: decide qué configuración hay que crear al entrar al
 *           calendario por primera vez.
 * Recibe: la configuración guardada, o null si la cuenta aún no
 *         tiene ninguna.
 * Devuelve: una copia de la configuración por defecto si no había
 *           ninguna, o null si ya existía (aunque esté vacía: si el
 *           usuario la dejó así, se respeta).
 */
export function configuracionColumnasACrear(configuracionGuardada) {
  if (configuracionGuardada !== null && configuracionGuardada !== undefined) {
    return null;
  }
  return { ...CONFIGURACION_COLUMNAS_POR_DEFECTO };
}

/**
 * Qué hace: dice si una categoría puede ponerse en una columna del diario.
 * Recibe: el identificador de la categoría.
 * Devuelve: true si es una categoría normal (C_...) o los complementos.
 */
function esCategoriaParaColumna(categoriaId) {
  return categoriaId.startsWith("C_") || categoriaId === "S_complementos";
}

/**
 * Qué hace: crea el desplegable de una columna con las categorías válidas.
 * Recibe: la clave de la columna, las categorías y la configuración actual.
 * Devuelve: el elemento <select> listo para meter en la ventana.
 */
function crearDesplegableColumna(claveColumna, categorias, configColumnas) {
  const select = document.createElement("select");
  select.className = "slot-select";
  select.id = claveColumna;

  const opcionVacia = document.createElement("option");
  opcionVacia.value = "";
  opcionVacia.textContent = "-- Vacía --";
  select.appendChild(opcionVacia);

  Object.keys(categorias || {}).forEach((categoriaId) => {
    if (!esCategoriaParaColumna(categoriaId)) return;

    const opcion = document.createElement("option");
    opcion.value = categoriaId;
    opcion.textContent =
      nombreVisible(categorias[categoriaId]?.nombre) ||
      nombreVisible(categoriaId);
    if (configColumnas[claveColumna] === categoriaId) {
      opcion.selected = true;
    }
    select.appendChild(opcion);
  });

  return select;
}

/**
 * Qué hace: crea la casilla para mostrar u ocultar la columna de notas.
 * Recibe: la configuración actual de columnas.
 * Devuelve: el bloque con la casilla y su texto.
 */
function crearCasillaNotas(configColumnas) {
  const bloque = document.createElement("div");
  bloque.style.marginTop = "20px";
  bloque.style.borderTop = "1px solid #ccc";
  bloque.style.paddingTop = "10px";

  const etiqueta = document.createElement("label");
  const casilla = document.createElement("input");
  casilla.type = "checkbox";
  casilla.id = "check-slot-nota";
  casilla.checked = configColumnas.slot_nota === "true";

  etiqueta.appendChild(casilla);
  etiqueta.appendChild(document.createTextNode(" Mostrar columna de NOTAS"));
  bloque.appendChild(etiqueta);
  return bloque;
}

/**
 * Qué hace: abre la ventana para elegir qué se ve en cada columna.
 * Recibe: las categorías del usuario y la configuración actual.
 * Devuelve: nada; rellena la ventana y la muestra.
 */
export function abrirConfiguracionColumnas(categorias, configColumnas) {
  const contenedor = document.getElementById("config-slots-container");
  const ventana = document.getElementById("modal-config");
  if (!contenedor || !ventana) return;

  contenedor.innerHTML = "";

  ORDEN_COLUMNAS.forEach((claveColumna, indice) => {
    const fila = document.createElement("div");
    fila.style.marginBottom = "10px";

    const etiqueta = document.createElement("label");
    etiqueta.htmlFor = claveColumna;
    etiqueta.textContent = `Columna ${indice + 1}: `;

    fila.appendChild(etiqueta);
    fila.appendChild(
      crearDesplegableColumna(claveColumna, categorias, configColumnas)
    );
    contenedor.appendChild(fila);
  });

  contenedor.appendChild(crearCasillaNotas(configColumnas));
  ventana.classList.remove("hidden");
}

/**
 * Qué hace: lee de la ventana la configuración de columnas elegida.
 * Recibe: nada; lee los desplegables que están en pantalla.
 * Devuelve: el mapa de configuración listo para guardar en Firestore.
 */
export function leerConfiguracionColumnas() {
  const nuevoMapa = {};
  document.querySelectorAll(".slot-select").forEach((elemento) => {
    nuevoMapa[elemento.id] = elemento.value;
  });

  nuevoMapa.slot_nota = document.getElementById("check-slot-nota")?.checked
    ? "true"
    : "false";

  return nuevoMapa;
}

/**
 * Qué hace: cierra la ventana de configurar columnas.
 * Recibe: nada.
 * Devuelve: nada.
 */
export function cerrarConfiguracionColumnas() {
  document.getElementById("modal-config")?.classList.add("hidden");
}

/**
 * Qué hace: busca el nombre visible de una opción dentro de su categoría.
 * Recibe: la categoría y el identificador de la opción guardada.
 * Devuelve: el nombre de la opción, o el identificador si no se encuentra.
 */
function nombreDeOpcion(categoria, opcionId) {
  const valor = (categoria.opciones || []).find(
    (opcion) => opcion.id === opcionId
  )?.valor;
  return valor !== undefined ? nombreVisible(valor) : nombreVisible(opcionId);
}

/**
 * Qué hace: crea una línea de texto dentro de una celda del diario.
 * Recibe: el texto a mostrar.
 * Devuelve: el elemento <div> con ese texto.
 */
function crearLineaCelda(texto) {
  const linea = document.createElement("div");
  linea.textContent = texto;
  return linea;
}

/**
 * Qué hace: rellena la celda de complementos (cantidades, p. ej. horas).
 * Recibe: la celda, la categoría de complementos y los valores del día.
 * Devuelve: nada; añade una línea por cada cantidad mayor que cero.
 */
function rellenarCeldaComplementos(celda, categoria, valoresDia) {
  Object.entries(valoresDia)
    .filter(([, cantidad]) => Number(cantidad) > 0)
    .forEach(([opcionId, cantidad]) => {
      const opcion = (categoria.opciones || []).find(
        (o) => o.id === opcionId
      );
      if (!opcion) return;
      const nombre = nombreVisible(opcion.valor) || "";
      const nombreCorto = nombre.length > 9 ? nombre.slice(0, 9) : nombre;
      celda.appendChild(crearLineaCelda(`${nombreCorto} ${cantidad}`));
    });
}

/**
 * Qué hace: rellena la celda de una categoría normal (turno, tipo de día…).
 * Recibe: la celda, la categoría y el valor o valores guardados del día.
 * Devuelve: nada; añade una línea por cada opción elegida.
 */
function rellenarCeldaCategoria(celda, categoria, valorGuardado) {
  const valores = Array.isArray(valorGuardado)
    ? valorGuardado
    : [valorGuardado];
  valores.forEach((opcionId) => {
    celda.appendChild(
      crearLineaCelda(String(nombreDeOpcion(categoria, opcionId)))
    );
  });
}

/**
 * Qué hace: construye la celda de una columna para un día concreto.
 * Recibe: la clave de la columna, los datos del día, las categorías
 *         y la configuración de columnas.
 * Devuelve: la celda lista para meter en la fila del día. Si la columna
 *           está vacía o ese día no tiene dato, devuelve la celda vacía.
 */
export function crearCeldaColumna(
  claveColumna,
  datosDia,
  categorias,
  configColumnas
) {
  const celda = document.createElement("div");
  celda.className = "day-col";

  const categoriaId = configColumnas[claveColumna];
  if (!categoriaId || !datosDia[categoriaId] || !categorias[categoriaId]) {
    return celda;
  }

  const categoria = categorias[categoriaId];
  const valorGuardado = datosDia[categoriaId];

  if (categoriaId.startsWith("S_")) {
    rellenarCeldaComplementos(celda, categoria, valorGuardado);
  } else {
    rellenarCeldaCategoria(celda, categoria, valorGuardado);
  }

  return celda;
}
