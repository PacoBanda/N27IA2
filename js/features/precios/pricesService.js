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

export function buildVariableMatrix(variableDocs = []) {
  const matrix = {};
  variableDocs.forEach(({ data }) => {
    if (data?.idConcepto) {
      matrix[data.idConcepto] = data.meses || {};
    }
  });
  return matrix;
}

export function parseNumericPrice(rawValue) {
  const parsed = parseFloat(rawValue);
  return Number.isFinite(parsed) ? parsed : 0;
}