// js/core/state.js
const now = new Date();
const defaultMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

export const state = {
    usuarioActual: null,          // Objeto/datos del usuario autenticado (uid, email, perfil, etc.)
    fechaActual: defaultMonthKey, // Mes/fecha activa, ej. "2026-12"
    datosMesActual: {},         // Registros de días/conceptos del mes activo
    categoriesConfig: [],       // Configuración de categorías
    conceptosConfig: [],        // Configuración de conceptos
    preciosConfig: {},          // Configuración de precios / complementos
    visualConfig: {}            // Configuración visual de la app
};

const listeners = new Set();

/**
 * Actualiza una o varias propiedades del estado global y notifica a los suscriptores.
 * @param {Partial<typeof state>} partialState
 */
export function setState(partialState) {
    Object.assign(state, partialState);
    listeners.forEach((listener) => {
        try {
            listener({ ...state }, partialState);
        } catch (err) {
            console.error("[state listener error]:", err);
        }
    });
}

/**
 * Suscribe una función a cambios en el estado global.
 * Devuelve una función para cancelar la suscripción.
 * @param {(nextState: typeof state, changedKeys: Partial<typeof state>) => void} listener
 */
export function subscribeState(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}