// js/shared/cargando.js
// Qué hace este archivo: quita el aviso «Cargando…» de una
// pantalla cuando llegan sus datos. El aviso viene puesto en el
// HTML, para que la pantalla no se vea vacía mientras Firestore
// responde; cada pantalla lo quita al pintar por primera vez.

/**
 * Qué hace: quita el aviso de carga de una pantalla, si sigue
 *           puesto. Llamarla más veces no pasa nada.
 * Recibe: el identificador del aviso en el HTML.
 * Devuelve: nada.
 */
export function quitarAvisoCargando(idAviso) {
  document.getElementById(idAviso)?.remove();
}
