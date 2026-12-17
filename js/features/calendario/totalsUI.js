// js/features/calendario/totalsUI.js
// Qué hace este archivo: pinta el resumen de totales del mes debajo
// del diario, en tarjetas por categoría. El cálculo vive en
// totalsService.js; aquí solo se pinta lo ya calculado.

import { normalizeHex, getContrastingTextColor } from "../../shared/color.js";
import { nombreVisible } from "../../shared/nombresVisibles.js";
import { calcularTotales } from "./totalsService.js";

/**
 * Qué hace: elige el color de texto que se lee bien sobre una pastilla
 *           de color (negro o blanco según el fondo).
 * Recibe: el color de fondo en hexadecimal.
 * Devuelve: el color de texto a usar.
 */
export function getChipTextColor(colorHex) {
  const normalizado = normalizeHex(colorHex);
  if (!normalizado) return "#000000";
  return getContrastingTextColor(normalizado);
}

/**
 * Qué hace: crea una fila del resumen: punto de color opcional,
 *           nombre y cantidad en negrita.
 * Recibe: el nombre, la cantidad y el color del punto si lo hay.
 * Devuelve: la fila lista para meter en su tarjeta.
 */
function crearFilaTotal(nombre, cantidad, colorPunto = null) {
  const fila = document.createElement("div");
  fila.className = "total-row-item";

  if (colorPunto) {
    const punto = document.createElement("span");
    punto.className = "total-badge";
    punto.style.background = colorPunto;
    fila.appendChild(punto);
  }

  const etiqueta = document.createElement("span");
  etiqueta.className = "total-name";
  etiqueta.textContent = `${nombre}:`;
  fila.appendChild(etiqueta);

  const valor = document.createElement("strong");
  valor.textContent = String(cantidad);
  fila.appendChild(valor);

  return fila;
}

/**
 * Qué hace: crea una tarjeta del resumen con su título y sus filas.
 * Recibe: el título y las filas ya creadas.
 * Devuelve: la tarjeta, o null si no hay filas que mostrar.
 */
function crearTarjetaTotales(titulo, filas) {
  if (filas.length === 0) return null;

  const tarjeta = document.createElement("div");
  tarjeta.className = "total-card-block";

  const encabezado = document.createElement("h4");
  encabezado.textContent = titulo;
  tarjeta.appendChild(encabezado);

  filas.forEach((fila) => tarjeta.appendChild(fila));
  return tarjeta;
}

/**
 * Qué hace: crea las filas de una categoría normal, solo con las
 *           opciones que aparecen en el mes.
 * Recibe: la categoría y los totales calculados.
 * Devuelve: la lista de filas.
 */
function filasDeCategoria(categoria, totales) {
  const filas = [];
  (categoria.opciones || []).forEach((opcion) => {
    const cantidad = totales[opcion.id] || 0;
    if (cantidad > 0) {
      const colorPunto = normalizeHex(opcion.color) || "#a3e635";
      filas.push(
        crearFilaTotal(nombreVisible(opcion.valor), cantidad, colorPunto)
      );
    }
  });
  return filas;
}

/**
 * Qué hace: crea las filas de los complementos con cantidad en el mes.
 * Recibe: la categoría de complementos y los totales calculados.
 * Devuelve: la lista de filas, sin punto de color.
 */
function filasDeComplementos(categoria, totales) {
  const filas = [];
  (categoria.opciones || []).forEach((opcion) => {
    const cantidad = totales[opcion.id] || 0;
    if (cantidad > 0) {
      filas.push(crearFilaTotal(nombreVisible(opcion.valor), cantidad));
    }
  });
  return filas;
}

/**
 * Qué hace: crea las filas de las fórmulas calculadas del mes.
 * Recibe: las categorías y los totales calculados.
 * Devuelve: la lista de filas, una por fórmula con resultado.
 */
function filasDeFormulas(categorias, totales) {
  const filas = [];
  Object.keys(categorias).forEach((categoriaId) => {
    if (categoriaId.startsWith("F_E_") && totales[categoriaId] !== undefined) {
      const nombre =
        nombreVisible(categorias[categoriaId]?.nombre) ||
        nombreVisible(categoriaId);
      filas.push(crearFilaTotal(`⚡ ${nombre}`, totales[categoriaId]));
    }
  });
  return filas;
}

/**
 * Qué hace: dice si una categoría se pinta como tarjeta normal en el
 *           resumen. Complementos y fórmulas tienen su propia tarjeta
 *           y la del sistema no se muestra.
 * Recibe: el identificador de la categoría.
 * Devuelve: true si se pinta como categoría normal.
 */
function esCategoriaDelResumen(categoriaId) {
  return (
    categoriaId !== "S_complementos" &&
    categoriaId !== "C_sistema" &&
    !categoriaId.startsWith("F_E_")
  );
}

/**
 * Qué hace: construye todas las tarjetas del resumen del mes.
 * Recibe: las categorías y los totales calculados.
 * Devuelve: la lista de tarjetas listas para pintar.
 */
function construirTarjetas(categorias, totales) {
  const tarjetas = [];

  Object.keys(categorias).forEach((categoriaId) => {
    if (!esCategoriaDelResumen(categoriaId)) return;
    const categoria = categorias[categoriaId];
    if (!categoria) return;

    const tarjeta = crearTarjetaTotales(
      nombreVisible(categoria.nombre) || nombreVisible(categoriaId),
      filasDeCategoria(categoria, totales)
    );
    if (tarjeta) tarjetas.push(tarjeta);
  });

  if (categorias["S_complementos"]) {
    const tarjeta = crearTarjetaTotales(
      "Complementos",
      filasDeComplementos(categorias["S_complementos"], totales)
    );
    if (tarjeta) tarjetas.push(tarjeta);
  }

  const tarjetaFormulas = crearTarjetaTotales(
    "🧮 Fórmulas",
    filasDeFormulas(categorias, totales)
  );
  if (tarjetaFormulas) tarjetas.push(tarjetaFormulas);

  return tarjetas;
}

/**
 * Qué hace: muestra un mensaje en el hueco del resumen cuando aún no
 *           hay nada que pintar.
 * Recibe: el contenedor y el mensaje.
 * Devuelve: nada.
 */
function mostrarMensaje(contenedor, mensaje) {
  contenedor.innerHTML = "";
  const parrafo = document.createElement("p");
  parrafo.className = "no-data-text";
  parrafo.textContent = mensaje;
  contenedor.appendChild(parrafo);
}

/**
 * Qué hace: pinta el resumen completo de totales del mes.
 * Recibe: los datos del mes, las categorías y la fecha del mes.
 * Devuelve: nada; deja el resumen pintado en pantalla.
 */
export function renderizarTotales(
  datosMes = {},
  categorias = {},
  fechaMes = new Date()
) {
  const contenedor = document.getElementById("totals-grid");
  if (!contenedor) return;

  if (!categorias || Object.keys(categorias).length === 0) {
    mostrarMensaje(contenedor, "Configurando categorías...");
    return;
  }

  const totales = calcularTotales(datosMes, categorias, fechaMes);
  if (!totales) {
    mostrarMensaje(contenedor, "No hay datos.");
    return;
  }

  const tarjetas = construirTarjetas(categorias, totales);
  if (tarjetas.length === 0) {
    mostrarMensaje(contenedor, "No hay datos.");
    return;
  }

  contenedor.innerHTML = "";
  tarjetas.forEach((tarjeta) => contenedor.appendChild(tarjeta));
}
