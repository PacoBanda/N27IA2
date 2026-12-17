// js/features/categorias/categoriasDatos.js
// Qué hace este archivo: los datos puros de las categorías. Nombres,
// identificadores, validaciones, opciones y cómo se ordena lo que
// llega de Firestore para pintarlo. No toca la pantalla ni la base
// de datos: recibe datos y devuelve datos, así se puede probar solo.

import { normalizeHex, getContrastingTextColor } from "../../shared/color.js";
import { nombreVisible } from "../../shared/nombresVisibles.js";

// Identificadores fijos de las categorías del sistema. Son nombres
// internos de la base de datos: no deben cambiar, porque los datos
// ya guardados dependen de ellos.
export const CATEGORY_IDS = {
  SUMAR_FIJA: "S_complementos",
  CONTAR_SISTEMA: "C_sistema",
  CONTAR_TURNOS: "C_turnos",
  CONTAR_TIPODIA: "C_tipodia"
};

// Cómo nacen las categorías del sistema en una cuenta nueva, para que
// el usuario no empiece desde cero absoluto.
export const DEFAULT_SYSTEM_DOCS = {
  [CATEGORY_IDS.SUMAR_FIJA]: {
    nombre: "Complementos de Cantidad",
    opciones: []
  },
  [CATEGORY_IDS.CONTAR_SISTEMA]: {
    nombre: "Lista_Sistema",
    seleccionMultiple: false,
    opciones: [
      { id: "C_S_base_at", valor: "Base_AT", color: "#cc0000" },
      { id: "C_S_base_cc", valor: "Base_CC", color: "#cc0000" },
      { id: "C_S_base_he", valor: "Base_HE", color: "#cc0000" },
      { id: "C_S_total_devengado", valor: "Total Devengado", color: "#cc0000" },
      { id: "C_S_cantidad_1", valor: "Cantidad 1", color: "#cc0000" }
    ]
  },
  // Turnos y tipo de día nacen con una opción cada uno (Mañana y
  // Laborable) para que una cuenta nueva pueda apuntar un día sin
  // configurar nada antes. Solo se crean con el documento: si la
  // cuenta ya tenía la lista, aunque la dejara vacía a propósito,
  // no se le añade nada ni se le duplica.
  [CATEGORY_IDS.CONTAR_TURNOS]: {
    nombre: "Lista_Turnos",
    seleccionMultiple: false,
    opciones: [
      {
        id: "C_turnos_E_manana",
        valor: "Mañana",
        color: "#fde68a",
        horaInicio: "00:00",
        horaFin: "00:00",
        totalHoras: 0
      }
    ]
  },
  [CATEGORY_IDS.CONTAR_TIPODIA]: {
    nombre: "Lista_TipoDia",
    seleccionMultiple: false,
    opciones: [
      { id: "C_tipodia_E_laborable", valor: "Laborable", color: "#bfdbfe" }
    ]
  }
};

// Nombres que el usuario no puede usar para una categoría de contar,
// porque chocarían con las del sistema.
const IDS_RESERVADOS = new Set([
  CATEGORY_IDS.CONTAR_SISTEMA,
  CATEGORY_IDS.CONTAR_TURNOS,
  CATEGORY_IDS.CONTAR_TIPODIA,
  "C_predefinida"
]);

const NOMBRES_RESERVADOS = new Set([
  "sistema",
  "predefinida",
  "turnos",
  "tipodia",
  "lista_sistema",
  "lista_turnos",
  "lista_tipodia",
  "complementos_de_cantidad"
]);

/**
 * Qué hace: convierte un nombre en identificador seguro: minúsculas,
 *           sin acentos y con guiones bajos en vez de espacios.
 * Recibe: el nombre escrito por el usuario.
 * Devuelve: el identificador, por ejemplo «tipo_de_dia».
 */
export function slugifyName(name = "") {
  return String(name)
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

/**
 * Qué hace: deja un nombre listo para compararlo con otros sin que
 *           importen mayúsculas ni acentos.
 * Recibe: el nombre.
 * Devuelve: el nombre en minúsculas y sin acentos.
 */
function nombreComparable(label = "") {
  return String(label)
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Qué hace: deja las horas de un turno en un número válido: nunca
 *           negativo y con dos decimales como máximo.
 * Recibe: el valor escrito.
 * Devuelve: las horas limpias, o 0 si no valían.
 */
export function normalizarHoras(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

/**
 * Qué hace: comprueba el nombre de una categoría nueva.
 * Recibe: el nombre escrito.
 * Devuelve: el nombre limpio y su identificador. Si no vale, da error.
 */
export function validarNombreCategoria(name) {
  const cleanName = String(name || "").trim();
  if (!cleanName) {
    throw new Error("El nombre de la categoría es obligatorio.");
  }

  const slug = slugifyName(cleanName);
  if (!slug) {
    throw new Error("El nombre debe contener al menos una letra o número.");
  }

  return { cleanName, slug };
}

/**
 * Qué hace: impide crear una categoría de contar con un nombre
 *           reservado del sistema.
 * Recibe: el identificador sacado del nombre.
 * Devuelve: nada; si está reservado, da error.
 */
export function comprobarNombreNoReservado(slug) {
  const docId = `C_${slug}`;
  if (IDS_RESERVADOS.has(docId) || NOMBRES_RESERVADOS.has(slug)) {
    throw new Error("Ese nombre está reservado para una categoría del sistema.");
  }
}

/**
 * Qué hace: dice si ya existe una categoría con ese identificador o
 *           con un nombre equivalente, aunque cambien acentos o
 *           mayúsculas.
 * Recibe: las categorías existentes y la candidata.
 * Devuelve: true si hay duplicada.
 */
export function hayCategoriaDuplicada(entries, { docId, slug, cleanName }) {
  const normalizedSlug = slugifyName(slug);
  const normalizedLabel = nombreComparable(cleanName);

  return (entries || []).some((entry) => {
    const existingId = String(entry?.id || "");
    const existingName = String(entry?.data?.nombre || "");
    const existingSlug = slugifyName(existingName);
    const existingLabel = nombreComparable(existingName);

    return (
      existingId === docId ||
      (normalizedSlug && existingSlug === normalizedSlug) ||
      (normalizedLabel && existingLabel === normalizedLabel)
    );
  });
}

/**
 * Qué hace: inventa un identificador único para una opción nueva,
 *           añadiendo _2, _3… si el primero ya estaba usado.
 * Recibe: la categoría, el identificador base y las opciones actuales.
 * Devuelve: el identificador libre.
 */
function identificadorOpcionUnico(categoryId, baseSlug, existingOptions = []) {
  const baseId = `${categoryId}_E_${baseSlug}`;
  const usedIds = new Set(
    (Array.isArray(existingOptions) ? existingOptions : [])
      .map((option) => String(option?.id || ""))
      .filter(Boolean)
  );

  let candidate = baseId;
  let counter = 2;
  while (usedIds.has(candidate)) {
    candidate = `${baseId}_${counter}`;
    counter += 1;
  }
  return candidate;
}

/**
 * Qué hace: elige el color de texto que se lee bien sobre el color
 *           de una opción.
 * Recibe: el color de fondo.
 * Devuelve: el color de texto a usar.
 */
export function getOptionTextColor(colorHex) {
  const normalized = normalizeHex(colorHex) || "#a3e635";
  return getContrastingTextColor(normalized);
}

/**
 * Qué hace: dice si una categoría es fija del sistema y por tanto no
 *           se puede eliminar.
 * Recibe: el identificador de la categoría.
 * Devuelve: true si es del sistema.
 */
export function isSystemFixedCategory(id) {
  return (
    id === CATEGORY_IDS.CONTAR_SISTEMA ||
    id === CATEGORY_IDS.CONTAR_TURNOS ||
    id === CATEGORY_IDS.CONTAR_TIPODIA ||
    id === CATEGORY_IDS.SUMAR_FIJA
  );
}

/**
 * Qué hace: dice si una categoría de contar la creó el usuario y se
 *           puede configurar como múltiple o eliminar.
 * Recibe: el identificador de la categoría.
 * Devuelve: true si es dinámica del usuario.
 */
export function isDynamicCountCategory(id) {
  return typeof id === "string" && id.startsWith("C_") && !isSystemFixedCategory(id);
}

/**
 * Qué hace: dice si ya hay una opción con ese nombre en la categoría,
 *           sin contar la que se está editando.
 * Recibe: las opciones, el nombre candidato y la opción a excluir.
 * Devuelve: true si el nombre ya existe.
 */
export function hasDuplicateOptionName(options = [], candidateName, excludeOptionId = null) {
  const target = String(candidateName || "").trim().toLowerCase();
  if (!target) return false;

  return options.some((opt) => {
    if (excludeOptionId && opt.id === excludeOptionId) return false;
    return String(opt.valor || "").trim().toLowerCase() === target;
  });
}

/**
 * Qué hace: prepara una opción nueva lista para guardar: nombre
 *           limpio, identificador único y color válido. Si es un
 *           turno, añade su horario y sus horas.
 * Recibe: la categoría, nombre, color, horario y opciones actuales.
 * Devuelve: la opción lista. Si el nombre no vale, da error.
 */
export function buildOptionPayload({
  categoryId,
  name,
  color,
  horaInicio = "00:00",
  horaFin = "00:00",
  totalHoras = 0,
  existingOptions = []
}) {
  const cleanCategoryId = String(categoryId || "").trim();
  if (!cleanCategoryId) {
    throw new Error("La categoría del elemento no es válida.");
  }

  const cleanName = String(name || "").trim();
  if (!cleanName) {
    throw new Error("El nombre del elemento es obligatorio.");
  }

  const baseSlug = slugifyName(cleanName);
  if (!baseSlug) {
    throw new Error("El nombre del elemento debe contener letras o números.");
  }

  const option = {
    id: identificadorOpcionUnico(cleanCategoryId, baseSlug, existingOptions),
    valor: cleanName,
    color: normalizeHex(color) || "#a3e635"
  };

  if (cleanCategoryId === CATEGORY_IDS.CONTAR_TURNOS) {
    option.horaInicio = horaInicio || "00:00";
    option.horaFin = horaFin || "00:00";
    option.totalHoras = normalizarHoras(totalHoras);
  }

  return option;
}

/**
 * Qué hace: prepara una pieza de fórmula: un signo con una variable
 *           o con un número fijo.
 * Recibe: el signo y si es número fijo o variable, con su valor.
 * Devuelve: la pieza lista, o null si no hay nada que añadir.
 *           Si el signo no es válido, da error.
 */
export function buildFormulaPiece({ signo, esNumeroFijo, valorFijo, variableId }) {
  const validSigns = ["+", "-", "*", "/"];
  if (!validSigns.includes(signo)) {
    throw new Error("Operador matemático no válido.");
  }

  if (esNumeroFijo) {
    const num = Number(valorFijo);
    if (!Number.isFinite(num)) {
      return null;
    }
    return { signo, esNumeroFijo: true, valorFijo: num };
  }

  if (!variableId) {
    return null;
  }

  return { signo, esNumeroFijo: false, variableId };
}

/**
 * Qué hace: dice si un documento es una tarjeta genérica del sistema
 *           de las cuentas antiguas.
 * Recibe: el identificador en minúsculas.
 * Devuelve: true si es de esas.
 */
function esTarjetaSistemaGenerica(idLower) {
  return (
    idLower === "sistema" ||
    idLower === "c_sistema" ||
    idLower === "predefinida" ||
    idLower === "c_predefinida"
  );
}

/**
 * Qué hace: anota las opciones de una categoría como variables que
 *           las fórmulas pueden usar, con nombre legible.
 * Recibe: la lista donde anotar, el prefijo visible y la categoría.
 * Devuelve: nada; añade las opciones a la lista.
 */
function anotarOpcionesParaFormulas(lista, prefijo, data) {
  (data.opciones || []).forEach((o) => {
    lista.push({
      id: o.id,
      nombre: `${nombreVisible(prefijo)} → ${nombreVisible(o.valor)}`
    });
  });
}

/**
 * Qué hace: clasifica un documento llegado de Firestore en su grupo:
 *           complementos de cantidad, categorías de contar o fórmulas.
 * Recibe: el grupo donde se acumula todo, el identificador y los datos.
 * Devuelve: nada; actualiza el grupo.
 */
function clasificarDocumento(grupos, id, data) {
  if (id === CATEGORY_IDS.SUMAR_FIJA) {
    grupos.existeTarjetaSumar = true;
    grupos.dataTarjetaCantidad = { id, data };
    anotarOpcionesParaFormulas(
      grupos.opcionesDisponiblesParaFormulas,
      "Cantidad",
      data
    );
  } else if (id.startsWith("C_") || esTarjetaSistemaGenerica(id.toLowerCase())) {
    if (id === CATEGORY_IDS.CONTAR_SISTEMA) grupos.existeContarSistema = true;
    if (id === CATEGORY_IDS.CONTAR_TURNOS) grupos.existeContarTurnos = true;
    if (id === CATEGORY_IDS.CONTAR_TIPODIA) grupos.existeContarTipoDia = true;

    grupos.docsContar.push({ id, data });
    anotarOpcionesParaFormulas(
      grupos.opcionesDisponiblesParaFormulas,
      data.nombre,
      data
    );
  } else if (id.startsWith("F_")) {
    grupos.docsFormulas.push({ id, data });
  }
}

/**
 * Qué hace: apunta qué categorías del sistema faltan en la cuenta,
 *           para crearlas con su contenido por defecto.
 * Recibe: el grupo clasificado.
 * Devuelve: la lista de documentos a crear.
 */
function documentosSistemaQueFaltan(grupos) {
  const faltan = [];
  const comprobaciones = [
    [grupos.existeTarjetaSumar, CATEGORY_IDS.SUMAR_FIJA],
    [grupos.existeContarSistema, CATEGORY_IDS.CONTAR_SISTEMA],
    [grupos.existeContarTurnos, CATEGORY_IDS.CONTAR_TURNOS],
    [grupos.existeContarTipoDia, CATEGORY_IDS.CONTAR_TIPODIA]
  ];
  comprobaciones.forEach(([existe, id]) => {
    if (!existe) {
      faltan.push({ id, payload: DEFAULT_SYSTEM_DOCS[id] });
    }
  });
  return faltan;
}

/**
 * Qué hace: ordena las categorías de contar: primero sistema, turnos
 *           y tipo de día, y el resto por nombre.
 * Recibe: la lista de categorías de contar.
 * Devuelve: nada; la ordena en el sitio.
 */
function ordenarCategoriasContar(docsContar) {
  const priorities = {
    [CATEGORY_IDS.CONTAR_SISTEMA]: 1,
    [CATEGORY_IDS.CONTAR_TURNOS]: 2,
    [CATEGORY_IDS.CONTAR_TIPODIA]: 3
  };

  docsContar.sort((a, b) => {
    const prioA = priorities[a.id] || 99;
    const prioB = priorities[b.id] || 99;
    if (prioA !== prioB) return prioA - prioB;
    return (a.data.nombre || "").localeCompare(b.data.nombre || "");
  });
}

/**
 * Qué hace: convierte todo lo que llega de Firestore en el modelo que
 *           pinta la pantalla: tarjeta de cantidad, categorías de
 *           contar visibles, fórmulas, variables para fórmulas y qué
 *           documentos del sistema faltan por crear.
 * Recibe: la foto de la colección de categorías.
 * Devuelve: el modelo listo para pintar y guardar en el estado.
 */
export function processCategoriesSnapshot(snapshot) {
  const grupos = {
    existeTarjetaSumar: false,
    existeContarSistema: false,
    existeContarTurnos: false,
    existeContarTipoDia: false,
    dataTarjetaCantidad: null,
    docsContar: [],
    docsFormulas: [],
    opcionesDisponiblesParaFormulas: []
  };

  snapshot.forEach((subDoc) => {
    const data = subDoc.data();
    if (!data) return;
    clasificarDocumento(grupos, subDoc.id, data);
  });

  ordenarCategoriasContar(grupos.docsContar);
  grupos.docsFormulas.sort((a, b) =>
    (a.data.nombre || "").localeCompare(b.data.nombre || "")
  );

  return {
    missingSystemDocs: documentosSistemaQueFaltan(grupos),
    dataTarjetaCantidad: grupos.dataTarjetaCantidad,
    docsContar: grupos.docsContar,
    docsContarVisibles: grupos.docsContar.filter(
      (docItem) => docItem.id !== CATEGORY_IDS.CONTAR_SISTEMA
    ),
    docsFormulas: grupos.docsFormulas,
    opcionesDisponiblesParaFormulas: grupos.opcionesDisponiblesParaFormulas
  };
}
