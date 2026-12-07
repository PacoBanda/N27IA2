// js/features/conceptos/conceptsService.js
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

export function sortConcepts(concepts = []) {
  return [...concepts].sort((a, b) => {
    const prioA = CLASS_ORDER[a.clase] || 4;
    const prioB = CLASS_ORDER[b.clase] || 4;
    if (prioA !== prioB) {
      return prioA - prioB;
    }
    return String(a.codigo_empresa || "").localeCompare(
      String(b.codigo_empresa || "")
    );
  });
}

export function slugifyConceptName(name = "") {
  return String(name)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
}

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

function createUniqueConceptSuffix() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  }

  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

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

export function prepareConceptSave(mode, existingId, rawInput) {
  const conceptoTexto = String(rawInput?.concepto || "").trim();
  if (!conceptoTexto) {
    throw new Error("El nombre del concepto es obligatorio.");
  }

  const slug = slugifyConceptName(conceptoTexto);
  if (!slug) {
    throw new Error("El nombre del concepto debe contener letras o números.");
  }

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
    codigo_empresa: String(rawInput?.codigo_empresa || "").trim(),
    concepto: conceptoTexto,
    clase,
    variable_cantidad: rawInput?.variable_cantidad || "",
    tipo_precio: tipoPrecio,
    forma_pago: formaPago
  };

  return { conceptId, payload };
}