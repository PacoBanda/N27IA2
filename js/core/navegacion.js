// js/core/navegacion.js
// Qué hace este archivo: las dos preguntas de navegación que hace
// el arranque de la app: ¿estamos en la pantalla de acceso? y
// ¿cómo vamos a otra pantalla sin recargar si ya estamos en ella?

/**
 * Qué hace: dice si una ruta es la pantalla de acceso. La raíz y
 *           cualquier ruta sin .html también cuentan como acceso,
 *           porque es donde aterriza quien abre la app.
 * Recibe: la ruta a comprobar; si no se pasa, la de la página actual.
 * Devuelve: true si es la pantalla de acceso.
 */
export function esPaginaDeAcceso(ruta = window.location.pathname) {
  return (
    ruta.endsWith("/index.html") ||
    ruta === "index.html" ||
    ruta === "/" ||
    ruta.endsWith(".html") === false
  );
}

/**
 * Qué hace: lleva al usuario a otra pantalla de la app, solo si no
 *           está ya en ella.
 * Recibe: el archivo destino, por ejemplo "main.html".
 * Devuelve: nada.
 */
export function irAPagina(destino) {
  const archivoActual =
    window.location.pathname.split("/").pop() || "index.html";
  if (archivoActual !== destino) {
    window.location.href = destino;
  }
}
