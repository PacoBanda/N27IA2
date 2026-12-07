// js/features/precios/pricesService.js
export function getFixedConcepts(concepts = []) {
  return concepts.filter((c) => c.tipo_precio === "Fijo");
}

export function getVariableConcepts(concepts = []) {
  return concepts.filter((c) => c.tipo_precio === "Variable");
}

export function sortFixedPriceDocs(fixedDocs = []) {
  return [...fixedDocs].sort((a, b) =>
    String(a.id || "").localeCompare(String(b.id || ""))
  );
}

function resolveDocYear(docItem) {
  const explicitYear = docItem?.data?.anio ?? docItem?.data?.year;
  if (explicitYear !== undefined && explicitYear !== null) {
    return String(explicitYear);
  }
  const match = String(docItem?.id || "").match(/_(\d{4})$/);
  return match ? match[1] : null;
}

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

export function parseNumericPrice(rawValue) {
  const parsed = parseFloat(rawValue);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 10000) / 10000;
}