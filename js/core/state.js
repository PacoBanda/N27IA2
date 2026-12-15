// js/core/state.js
// Qué hace este archivo: guarda el estado compartido de la app en
// un solo sitio: quién está conectado, qué mes se está mirando y
// la configuración cargada. Quien lo necesita lo lee de aquí y
// quien lo cambia avisa con setState, para que las pantallas que
// escuchan se enteren.

/**
 * Qué hace: da la clave del mes actual, por ejemplo "2026-12".
 * Recibe: nada.
 * Devuelve: la clave AAAA-MM de hoy.
 */
function claveMesActual() {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
}

// El estado compartido. Solo se cambia con setState, nunca a mano,
// para que los avisos a las pantallas no se pierdan.
export const state = {
    usuarioActual: null,          // Datos del usuario conectado (uid, email, verificado)
    fechaActual: claveMesActual(), // Mes activo, ej. "2026-12"
    datosMesActual: {},           // Registros de días/conceptos del mes activo
    categoriesConfig: [],         // Configuración de categorías
    conceptosConfig: [],          // Configuración de conceptos
    preciosConfig: {},            // Configuración de precios / complementos
    visualConfig: {}              // Configuración visual de la app
};

// Pantallas o piezas que quieren enterarse de cada cambio.
const listeners = new Set();

/**
 * Qué hace: avisa a quien escucha de que el estado ha cambiado.
 *           Si una escucha falla, las demás siguen recibiendo el aviso.
 * Recibe: qué claves han cambiado en este aviso.
 * Devuelve: nada.
 */
function avisarSuscriptores(cambios) {
    listeners.forEach((listener) => {
        try {
            listener({ ...state }, cambios);
        } catch (err) {
            console.error("[state listener error]:", err);
        }
    });
}

/**
 * Qué hace: cambia una o varias cosas del estado y avisa a quien
 *           escucha.
 * Recibe: solo las claves que cambian, con sus valores nuevos.
 * Devuelve: nada.
 */
export function setState(cambios) {
    Object.assign(state, cambios);
    avisarSuscriptores(cambios);
}

/**
 * Qué hace: apunta una función para que se entere de cada cambio
 *           del estado.
 * Recibe: qué hacer con el estado nuevo y las claves cambiadas.
 * Devuelve: la función para dejar de escuchar.
 */
export function subscribeState(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}
