// js/features/calendario/editorDiaDatos.js
// Qué hace este archivo: prepara y manipula los datos de un día mientras
// se edita. Son funciones puras: reciben datos y devuelven datos, sin
// tocar la pantalla ni Firestore. Así se pueden probar solas.

/**
 * Qué hace: hace una copia profunda de unos datos, para editar la copia
 *           sin tocar los datos originales hasta que se guarda.
 * Recibe: los datos a copiar.
 * Devuelve: la copia independiente.
 */
export function clonarDatos(datos) {
  if (typeof structuredClone === "function") {
    return structuredClone(datos);
  }
  return JSON.parse(JSON.stringify(datos));
}

/**
 * Qué hace: dice si una categoría se puede editar en el editor del día.
 *           Las categorías del sistema no se editan a mano.
 * Recibe: el identificador de la categoría.
 * Devuelve: true si es editable.
 */
export function esCategoriaEditable(categoriaId) {
  return (
    (categoriaId.startsWith("C_") || categoriaId === "S_complementos") &&
    categoriaId !== "C_sistema"
  );
}

/**
 * Qué hace: dice si en una categoría se pueden elegir varias opciones
 *           a la vez (por ejemplo varios pluses el mismo día).
 * Recibe: la categoría.
 * Devuelve: true si admite selección múltiple.
 */
export function esSeleccionMultiple(categoria) {
  return (
    categoria.seleccionMultiple === true ||
    categoria.seleccionMultiple === "true"
  );
}

/**
 * Qué hace: deja el valor guardado en la forma que espera el editor.
 *           Si la categoría es de una sola opción pero venía guardada
 *           como lista, se queda con la primera.
 * Recibe: los datos del día en edición, la categoría y su identificador.
 * Devuelve: nada; ajusta los datos en el sitio.
 */
export function normalizarSeleccion(datosDia, categoria, categoriaId) {
  if (!esSeleccionMultiple(categoria) && Array.isArray(datosDia[categoriaId])) {
    datosDia[categoriaId] = datosDia[categoriaId][0] || null;
  }
}

/**
 * Qué hace: dice si una categoría del día no tiene nada elegido.
 * Recibe: los datos del día, la categoría y su identificador.
 * Devuelve: true si no hay ninguna opción elegida.
 */
export function sinSeleccion(datosDia, categoria, categoriaId) {
  if (esSeleccionMultiple(categoria)) {
    return !datosDia[categoriaId] || datosDia[categoriaId].length === 0;
  }
  return !datosDia[categoriaId];
}

/**
 * Qué hace: dice si una opción concreta está elegida en el día.
 * Recibe: los datos del día, la categoría, su identificador y la opción.
 * Devuelve: true si esa opción está elegida.
 */
export function opcionElegida(datosDia, categoria, categoriaId, opcionId) {
  if (esSeleccionMultiple(categoria)) {
    return (
      Array.isArray(datosDia[categoriaId]) &&
      datosDia[categoriaId].includes(opcionId)
    );
  }
  return datosDia[categoriaId] === opcionId;
}

/**
 * Qué hace: elige una opción en una categoría de selección única,
 *           sustituyendo a la que hubiera.
 * Recibe: los datos del día, la categoría y la opción elegida.
 * Devuelve: nada; actualiza los datos en el sitio.
 */
export function elegirOpcionUnica(datosDia, categoriaId, opcionId) {
  datosDia[categoriaId] = opcionId;
}

/**
 * Qué hace: añade o quita una opción en una categoría de selección
 *           múltiple. Si al quitarla no queda ninguna, la categoría
 *           desaparece del día.
 * Recibe: los datos del día, la categoría y la opción tocada.
 * Devuelve: true si la opción quedó elegida, false si se quitó.
 */
export function alternarOpcionMultiple(datosDia, categoriaId, opcionId) {
  if (!Array.isArray(datosDia[categoriaId])) {
    datosDia[categoriaId] = [];
  }

  const posicion = datosDia[categoriaId].indexOf(opcionId);
  if (posicion > -1) {
    datosDia[categoriaId].splice(posicion, 1);
    if (datosDia[categoriaId].length === 0) {
      delete datosDia[categoriaId];
    }
    return false;
  }

  datosDia[categoriaId].push(opcionId);
  return true;
}

/**
 * Qué hace: quita la elección de una categoría entera (botón Ninguno).
 * Recibe: los datos del día y la categoría.
 * Devuelve: nada; actualiza los datos en el sitio.
 */
export function limpiarSeleccion(datosDia, categoriaId) {
  delete datosDia[categoriaId];
}

/**
 * Qué hace: guarda la cantidad de un complemento (horas extra, prima…).
 *           Si la cantidad es cero, negativa o no es un número, el
 *           complemento se quita del día.
 * Recibe: los datos del día, el complemento y el texto escrito.
 * Devuelve: nada; actualiza los datos en el sitio.
 */
export function fijarCantidadComplemento(datosDia, complementoId, texto) {
  if (!datosDia.S_complementos) {
    datosDia.S_complementos = {};
  }

  const cantidad = parseFloat(texto);
  if (Number.isNaN(cantidad) || cantidad <= 0) {
    delete datosDia.S_complementos[complementoId];
    if (Object.keys(datosDia.S_complementos).length === 0) {
      delete datosDia.S_complementos;
    }
  } else {
    datosDia.S_complementos[complementoId] = cantidad;
  }
}

/**
 * Qué hace: ordena los complementos según el orden configurado, para
 *           que en Firestore queden siempre en el mismo orden.
 * Recibe: los complementos del día y la categoría de complementos.
 * Devuelve: los complementos ordenados, solo con los que tienen valor.
 */
function ordenarComplementos(complementosDia, categoriaComplementos) {
  const ordenados = {};
  const opcionesConfiguradas = categoriaComplementos?.opciones || [];

  opcionesConfiguradas.forEach((opcion) => {
    if (complementosDia[opcion.id] !== undefined) {
      ordenados[opcion.id] = complementosDia[opcion.id];
    }
  });

  return ordenados;
}

/**
 * Qué hace: deja los datos del día listos para guardar: solo categorías
 *           conocidas, en su orden, complementos ordenados y la nota
 *           sin espacios sobrantes. Lo vacío no se guarda.
 * Recibe: los datos del día en edición y las categorías.
 * Devuelve: los datos ordenados; si el día quedó vacío, un objeto vacío.
 */
export function ordenarDatosDia(datosDia, categorias) {
  const ordenados = {};

  Object.keys(categorias || {}).forEach((categoriaId) => {
    if (datosDia[categoriaId] === undefined || datosDia[categoriaId] === null) {
      return;
    }

    if (
      categoriaId === "S_complementos" &&
      typeof datosDia.S_complementos === "object"
    ) {
      const complementos = ordenarComplementos(
        datosDia.S_complementos,
        categorias.S_complementos
      );
      if (Object.keys(complementos).length > 0) {
        ordenados.S_complementos = complementos;
      }
    } else {
      ordenados[categoriaId] = datosDia[categoriaId];
    }
  });

  if (datosDia.comentario && datosDia.comentario.trim() !== "") {
    ordenados.comentario = datosDia.comentario.trim();
  }

  return ordenados;
}
