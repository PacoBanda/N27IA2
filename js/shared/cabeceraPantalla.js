// js/shared/cabeceraPantalla.js
// Qué hace este archivo: construye la cabecera común de las pantallas
// (calendario, categorías, conceptos, nómina y precios). Antes cada
// pantalla repetía el mismo HTML con pequeñas diferencias; ahora la
// cabecera se hace en un solo sitio, como un composable de Compose:
// a la izquierda va siempre la columna fija del botón de volver y
// cada pantalla declara cuántas columnas más necesita para su
// título y sus botones, iguales o con pesos si una debe ser más
// ancha que las demás.

/**
 * Qué hace: crea el botón de volver, igual en todas las
 *           pantallas, con su icono a 20 píxeles. Por defecto va
 *           al menú principal; las pantallas que cuelgan de
 *           Configuración (categorías y conceptos) declaran su
 *           destino para volver allí.
 * Recibe: el archivo destino y la etiqueta que lo describe.
 * Devuelve: el botón listo; al pulsarlo va al destino indicado.
 */
function crearBotonVolver(
  destino = "main.html",
  etiqueta = "Volver al menú"
) {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "back-to-menu cabecera-volver";
  boton.setAttribute("aria-label", etiqueta);
  boton.title = etiqueta;
  boton.onclick = () => {
    window.location.href = destino;
  };

  // La doble flecha va dibujada aquí mismo, sin depender de un
  // archivo de assets/: así nunca sale como imagen rota.
  boton.innerHTML =
    '<svg class="icono-volver" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="m11 17-5-5 5-5"/><path d="m18 17-5-5 5-5"/></svg>';

  return boton;
}

/**
 * Qué hace: cambia a dónde lleva el botón de volver de la
 *           cabecera ya montada. Sirve para pantallas con dos
 *           niveles, como conceptos: en la lista vuelve al menú
 *           y, mientras se crea o se modifica, vuelve a la lista.
 * Recibe: qué hacer al pulsarlo y la etiqueta que lo describe.
 * Devuelve: nada; si la cabecera aún no está montada, no hace nada.
 */
export function configurarBotonVolver(alPulsar, etiqueta = "Volver al menú") {
  const boton = document.querySelector(".cabecera-volver");
  if (!boton || typeof alPulsar !== "function") return;
  boton.setAttribute("aria-label", etiqueta);
  boton.title = etiqueta;
  // El icono es decorativo: la etiqueta va en el botón.
  boton.onclick = alPulsar;
}

/**
 * Qué hace: crea el título de la pantalla.
 * Recibe: el texto, el id si el código de la pantalla lo busca
 *         (por ejemplo month-year-title o titulo-modulo) y la clase.
 * Devuelve: el título listo, o null si la pantalla no lleva título.
 */
function crearTitulo(texto, id, clase) {
  if (!texto) return null;
  const titulo = document.createElement("h2");
  if (id) titulo.id = id;
  if (clase) titulo.className = clase;
  titulo.textContent = texto;
  return titulo;
}

/**
 * Qué hace: crea un botón extra de los propios de cada pantalla,
 *           conservando su id y su clase para que el código que ya
 *           lo usa lo siga encontrando igual.
 * Recibe: la descripción del botón (id, texto, clase, etiqueta).
 * Devuelve: el botón listo.
 */
function crearBotonExtra(descripcion) {
  const boton = document.createElement("button");
  boton.type = "button";
  if (descripcion.id) boton.id = descripcion.id;
  if (descripcion.clase) boton.className = descripcion.clase;
  if (descripcion.etiqueta) {
    boton.setAttribute("aria-label", descripcion.etiqueta);
    boton.title = descripcion.etiqueta;
  }
  boton.textContent = descripcion.texto || "";
  return boton;
}

/**
 * Qué hace: comprueba si la pantalla ha declarado pesos por
 *           columna, para dar más ancho a unas que a otras.
 * Recibe: lo declarado en columnas: un número (columnas iguales)
 *         o una lista de pesos, uno por columna.
 * Devuelve: true si es una lista de pesos válidos, false si no.
 */
function sonPesosValidos(columnas) {
  return (
    Array.isArray(columnas) &&
    columnas.length > 0 &&
    columnas.every(
      (peso) => typeof peso === "number" && Number.isFinite(peso) && peso > 0
    )
  );
}

/**
 * Qué hace: reparte la cabecera en columnas: la primera, fija,
 *           para el botón de volver, y después las columnas que
 *           declare la pantalla, iguales o con pesos.
 * Recibe: cuántas columnas necesita la pantalla además de la de
 *         volver (por ejemplo 1 en precios) o la lista de pesos
 *         de cada columna (por ejemplo [1, 1.8, 0.6, 1] en el
 *         calendario: ANTERIOR, título ancho, rueda estrecha y
 *         SIGUIENTE).
 * Devuelve: el reparto de columnas para la rejilla de la cabecera.
 */
function plantillaColumnas(columnas) {
  if (sonPesosValidos(columnas)) {
    const reparto = columnas
      .map((peso) => `minmax(0, ${peso}fr)`)
      .join(" ");
    return `var(--ancho-volver) ${reparto}`;
  }
  return `var(--ancho-volver) repeat(${columnas}, minmax(0, 1fr))`;
}

/**
 * Qué hace: cuenta cuántas columnas declara la pantalla, declare
 *           un número o una lista de pesos.
 * Recibe: lo declarado en columnas y cuántas piezas lleva la
 *         pantalla, por si no declara nada válido.
 * Devuelve: el número de columnas además de la de volver.
 */
function contarColumnas(columnas, piezas) {
  if (sonPesosValidos(columnas)) return columnas.length;
  if (Number.isInteger(columnas) && columnas > 0) return columnas;
  return piezas;
}

/**
 * Qué hace: monta la cabecera en el hueco que deja cada pantalla:
 *           la columna fija de volver y, en las columnas que
 *           declare la pantalla, los botones extra de antes del
 *           título, el título y los botones extra de después.
 * Recibe: un objeto con la pantalla (para su color), las columnas
 *         que necesita además de la de volver (un número para
 *         columnas iguales o una lista de pesos para dar más
 *         ancho a unas que a otras), el título y su id/clase si
 *         los tiene, y los botones extra de cada lado.
 *         Ejemplo del calendario:
 *         montarCabeceraPantalla({
 *           pantalla: "calendario",
 *           titulo: "2026 JUNIO",
 *           columnas: [1, 1.8, 0.6, 1],
 *           tituloId: "month-year-title",
 *           botonesAntes: [{ id: "btn-prev", texto: "ANTERIOR" }],
 *           botonesDespues: [
 *             { id: "btn-config-visual", texto: "⚙️",
 *               etiqueta: "Configurar columnas" },
 *             { id: "btn-next", texto: "SIGUIENTE" }
 *           ]
 *         });
 * Devuelve: la cabecera montada, o null si no hay hueco en la página.
 */
export function montarCabeceraPantalla({
  pantalla = "",
  columnas = 0,
  titulo = "",
  tituloId = "",
  tituloClase = "titulo-modulo",
  botonesAntes = [],
  botonesDespues = [],
  destinoVolver = "main.html",
  etiquetaVolver = "Volver al menú"
} = {}) {
  const hueco = document.getElementById("cabecera-pantalla");
  if (!hueco) return null;

  const cabecera = document.createElement("div");
  cabecera.className = `calendar-header cabecera-pantalla cabecera--${pantalla}`;

  // Si la pantalla no declara columnas, se cuentan sus piezas.
  const piezas =
    botonesAntes.length + (titulo ? 1 : 0) + botonesDespues.length;
  const columnasDeclaradas = contarColumnas(columnas, piezas);
  cabecera.dataset.columnas = String(columnasDeclaradas);
  cabecera.style.gridTemplateColumns = plantillaColumnas(
    sonPesosValidos(columnas) ? columnas : columnasDeclaradas
  );

  cabecera.appendChild(crearBotonVolver(destinoVolver, etiquetaVolver));
  botonesAntes.forEach((descripcion) =>
    cabecera.appendChild(crearBotonExtra(descripcion))
  );

  const elementoTitulo = crearTitulo(titulo, tituloId, tituloClase);
  if (elementoTitulo) cabecera.appendChild(elementoTitulo);

  botonesDespues.forEach((descripcion) =>
    cabecera.appendChild(crearBotonExtra(descripcion))
  );

  hueco.replaceWith(cabecera);
  return cabecera;
}
