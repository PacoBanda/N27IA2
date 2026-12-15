// js/features/precios/pricesService.js
// Qué hace este archivo: los datos puros de los precios. Separar
// conceptos de precio fijo y variable, ordenar las columnas por
// fecha, montar la matriz de meses y limpiar un precio escrito.
// No toca pantalla ni Firestore.

/**
 * Qué hace: se queda con los conceptos de precio fijo.
 * Recibe: todos los conceptos.
 * Devuelve: solo los fijos.
 */
export function getFixedConcepts(concepts = []) {
  return concepts.filter((c) => c.tipo_precio === "Fijo");
}

/**
 * Qué hace: se queda con los conceptos de precio variable por meses.
 * Recibe: todos los conceptos.
 * Devuelve: solo los variables.
 */
export function getVariableConcepts(concepts = []) {
  return concepts.filter((c) => c.tipo_precio === "Variable");
}

/**
 * Qué hace: ordena las columnas de precios fijos por su fecha de
 *           vigencia, de la más antigua a la más nueva.
 * Recibe: las columnas.
 * Devuelve: una lista nueva ordenada, sin tocar la original.
 */
export function sortFixedPriceDocs(fixedDocs = []) {
  return [...fixedDocs].sort((a, b) =>
    String(a.id || "").localeCompare(String(b.id || ""))
  );
}

/**
 * Qué hace: averigua de qué año es un documento de precios variables,
 *           por su campo de año o por el final de su identificador.
 * Recibe: el documento.
 * Devuelve: el año como texto, o null si no se sabe.
 */
function resolveDocYear(docItem) {
  const explicitYear = docItem?.data?.anio ?? docItem?.data?.year;
  if (explicitYear !== undefined && explicitYear !== null) {
    return String(explicitYear);
  }
  const match = String(docItem?.id || "").match(/_(\d{4})$/);
  return match ? match[1] : null;
}

/**
 * Qué hace: monta la matriz de precios variables del año: por cada
 *           concepto, el precio de cada mes.
 * Recibe: los documentos de precios variables y el año a mostrar.
 * Devuelve: la matriz concepto → meses.
 */
export function buildVariableMatrix(variableDocs = [], targetYear = null) {
  const matrix = {};
  const desiredYear = targetYear ? String(targetYear) : null;

  variableDocs.forEach((docItem) => {
    const data = docItem?.data;
    if (!data?.idConcepto) return;

    const docYear = resolveDocYear(docItem);
    if (desiredYear && docYear && docYear !== desiredYear) {
      return;
    }

    matrix[data.idConcepto] = {
      ...(matrix[data.idConcepto] || {}),
      ...(data.meses || {})
    };
  });

  return matrix;
}

/**
 * Qué hace: limpia un precio escrito: nunca negativo y con cuatro
 *           decimales como máximo, para porcentajes finos.
 * Recibe: el texto escrito.
 * Devuelve: el precio como número, o 0 si no valía.
 */
export function parseNumericPrice(rawValue) {
  const parsed = parseFloat(rawValue);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 10000) / 10000;
}