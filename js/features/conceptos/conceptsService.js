// js/features/conceptos/conceptsService.js
// Qué hace este archivo: los datos puros de los conceptos de nómina.
// Las opciones de clase, precio y forma de pago, las variables que
// salen de las categorías, el orden de la lista y cómo se prepara un
// concepto para guardarlo. No toca pantalla ni Firestore.

const CLASS_ORDER = {
  Devengo: 1,
  Retencion: 2,
  Base: 3
};

export const CLASS_OPTIONS = [
  { id: "Devengo", nombre: "Devengo" },
  { id: "Retencion", nombre: "Retención" },
  { id: "Base", nombre: "Base" }
];

export const PRICE_TYPE_OPTIONS = [
  { id: "Fijo", nombre: "Fijo" },
  { id: "Variable", nombre: "Variable" }
];

export const PAYMENT_PERIOD_OPTIONS = [
  { id: "Mensual", nombre: "Mensual" },
  { id: "Junio", nombre: "Junio" },
  { id: "Diciembre", nombre: "Diciembre" }
];

/**
 * Qué hace: convierte las categorías en la lista de variables que un
 *           concepto puede usar como cantidad: cada opción es una
 *           variable, y una categoría sin opciones cuenta ella misma
 *           (así entran las fórmulas).
 * Recibe: los documentos de categorías.
 * Devuelve: las variables con su nombre y su clase de color.
 */
export function buildVariablesFromCategoryDocs(categoryDocs = []) {
  const variables = [];

  categoryDocs.forEach(({ id: catId, data: catData }) => {
    const cssClass = `cat-${catId.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;
    if (Array.isArray(catData.opciones)) {
      catData.opciones.forEach((opc) => {
        variables.push({
          id: opc.id,
          nombre: opc.valor || opc.id,
          categoria: cssClass
        });
      });
    } else {
      variables.push({
        id: catId,
        nombre: catData.nombre || catData.valor || catId,
        categoria: cssClass
      });
    }
  });

  return variables;
}

/**
 * Qué hace: ordena los conceptos como se ven en la lista: devengos,
 *           retenciones y bases, y dentro por código y nombre.
 * Recibe: los conceptos.
 * Devuelve: una lista nueva ordenada, sin tocar la original.
 */
export function sortConcepts(concepts = []) {
  return [...concepts].sort((a, b) => {
    const prioA = CLASS_ORDER[a.clase] || 4;
    const prioB = CLASS_ORDER[b.clase] || 4;
    if (prioA !== prioB) {
      return prioA - prioB;
    }

    const codeA = String(a.codigo_empresa || "").trim();
    const codeB = String(b.codigo_empresa || "").trim();
    const byCode = codeA.localeCompare(codeB, undefined, { numeric: true });
    if (byCode !== 0) {
      return byCode;
    }

    const byName = String(a.concepto || "").localeCompare(
      String(b.concepto || ""),
      undefined,
      { sensitivity: "base" }
    );
    if (byName !== 0) {
      return byName;
    }

    return String(a.id || "").localeCompare(String(b.id || ""));
  });
}

/**
 * Qué hace: convierte el nombre de un concepto en identificador
 *           seguro: minúsculas, sin acentos y con guiones bajos.
 * Recibe: el nombre.
 * Devuelve: el identificador.
 */
export function slugifyConceptName(name = "") {
  return String(name)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * Qué hace: crea un concepto nuevo con los valores de partida del
 *           formulario: devengo, precio variable y pago mensual.
 * Recibe: la variable de cantidad preseleccionada.
 * Devuelve: el concepto vacío listo para editar.
 */
export function createEmptyConcept(defaultVariableId = "") {
  return {
    codigo_empresa: "",
    concepto: "",
    clase: "Devengo",
    variable_cantidad: defaultVariableId,
    tipo_precio: "Variable",
    forma_pago: "Mensual"
  };
}

/**
 * Qué hace: inventa un sufijo único para el identificador de un
 *           concepto nuevo, para no pisar otro con el mismo nombre.
 * Recibe: nada.
 * Devuelve: el sufijo.
 */
function createUniqueConceptSuffix() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  }

  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Qué hace: comprueba que un valor del formulario es uno de los
 *           permitidos, sin importar mayúsculas.
 * Recibe: el valor, las opciones permitidas y qué campo es.
 * Devuelve: el valor tal como se guarda. Si no vale, da error.
 */
function assertAllowedValue(value, options, label) {
  const normalized = String(value || "").trim().toLowerCase();
  const match = options.find(
    (option) => option.id.toLowerCase() === normalized
  );
  if (!match) {
    throw new Error(`Valor no válido para ${label}.`);
  }
  return match.id;
}

/**
 * Qué hace: limpia el código de empresa y comprueba su longitud.
 * Recibe: el código escrito.
 * Devuelve: el código limpio. Si es demasiado largo, da error.
 */
function normalizeCompanyCode(rawCode) {
  const cleaned = String(rawCode ?? "").trim();
  if (cleaned.length > 20) {
    throw new Error("El código de empresa no puede superar los 20 caracteres.");
  }
  return cleaned;
}

/**
 * Qué hace: deja un concepto listo para guardar: valida nombre,
 *           código, clase, tipo de precio y forma de pago, y decide
 *           su identificador. Los nuevos llevan sufijo único para
 *           no sobrescribir otro con el mismo nombre.
 * Recibe: si es nuevo o edición, el identificador si ya existía y
 *         lo escrito en el formulario.
 * Devuelve: el identificador y los datos a guardar.
 */
export function prepareConceptSave(mode, existingId, rawInput) {
  const conceptoTexto = String(rawInput?.concepto || "").trim();
  if (!conceptoTexto) {
    throw new Error("El nombre del concepto es obligatorio.");
  }

  const slug = slugifyConceptName(conceptoTexto);
  if (!slug) {
    throw new Error("El nombre del concepto debe contener letras o números.");
  }

  const codigoEmpresa = normalizeCompanyCode(rawInput?.codigo_empresa);
  const clase = assertAllowedValue(rawInput?.clase, CLASS_OPTIONS, "la clase");
  const tipoPrecio = assertAllowedValue(
    rawInput?.tipo_precio,
    PRICE_TYPE_OPTIONS,
    "el tipo de precio"
  );
  const formaPago = assertAllowedValue(
    rawInput?.forma_pago,
    PAYMENT_PERIOD_OPTIONS,
    "la forma de pago"
  );

  const isNew = mode === "NUEVO";
  if (!isNew && !existingId) {
    throw new Error("No se ha indicado el concepto que se va a editar.");
  }

  // Los conceptos nuevos reciben un sufijo único para no sobrescribir
  // documentos existentes con el mismo slug (por ejemplo, nombres repetidos).
  const conceptId = isNew
    ? `C_N_${slug}_${createUniqueConceptSuffix()}`
    : existingId;

  const payload = {
    codigo_empresa: codigoEmpresa,
    concepto: conceptoTexto,
    clase,
    variable_cantidad: String(rawInput?.variable_cantidad || ""),
    tipo_precio: tipoPrecio,
    forma_pago: formaPago
  };

  return { conceptId, payload };
}
