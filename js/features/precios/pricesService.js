// js/features/precios/pricesService.js
// Qué hace este archivo: los datos puros de los precios. Separar
// conceptos de precio fijo y variable, tratar la vigencia por mes
// y año, ordenar las columnas, montar la matriz de meses y limpiar
// un precio escrito. No toca pantalla ni Firestore.

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
];
const PATRON_MES = /^(\d{4})-(0[1-9]|1[0-2])(?:-(0[1-9]|[12]\d|3[01]))?$/;

/**
 * Qué hace: convierte un mes AAAA-MM o una fecha antigua
 *           AAAA-MM-DD en la vigencia interna del día 1.
 * Recibe: el mes o la fecha como texto.
 * Devuelve: AAAA-MM-01, o null si no es un mes válido.
 */
export function normalizarMesVigencia(valor) {
  const coincidencia = PATRON_MES.exec(String(valor || "").trim());
  return coincidencia ? `${coincidencia[1]}-${coincidencia[2]}-01` : null;
}

/**
 * Qué hace: se queda con el mes y el año de una vigencia, también
 *           si una columna antigua guarda un día distinto del 1.
 * Recibe: el mes o la fecha como texto.
 * Devuelve: AAAA-MM, o null si no es un mes válido.
 */
export function mesDeVigencia(valor) {
  const normalizada = normalizarMesVigencia(valor);
  return normalizada ? normalizada.slice(0, 7) : null;
}

/**
 * Qué hace: escribe un mes de vigencia en claro para avisos.
 * Recibe: el mes o la fecha como texto.
 * Devuelve: por ejemplo, «diciembre de 2026».
 */
export function etiquetaMesVigencia(valor) {
  const mes = mesDeVigencia(valor);
  if (!mes) return String(valor || "");
  return `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;
}

/**
 * Qué hace: busca otra columna que ya ocupe el mismo mes, aunque
 *           una columna antigua tenga un día distinto del 1.
 * Recibe: las columnas, el mes buscado y la columna a excluir.
 * Devuelve: la columna repetida, o null si el mes está libre.
 */
export function buscarColumnaDelMismoMes(columnas = [], valor, idExcluido = null) {
  const mes = mesDeVigencia(valor);
  if (!mes) return null;
  return columnas.find(
    (columna) => columna.id !== idExcluido && mesDeVigencia(columna.id) === mes
  ) || null;
}

/**
 * Qué hace: da el límite superior para buscar en Firestore la
 *           vigencia de un mes, incluyendo columnas antiguas con
 *           cualquier día de ese mes y excluyendo el mes siguiente.
 * Recibe: una fecha o mes del periodo.
 * Devuelve: AAAA-MM-31, o null si el periodo no vale.
 */
export function limiteFinDeMesVigencia(valor) {
  const mes = mesDeVigencia(valor);
  return mes ? `${mes}-31` : null;
}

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
 * Qué hace: ordena las columnas de precios fijos por su mes de
 *           vigencia, de la más antigua a la más nueva. Si dos
 *           columnas antiguas comparten mes, manda su fecha exacta.
 * Recibe: las columnas.
 * Devuelve: una lista nueva ordenada, sin tocar la original.
 */
export function sortFixedPriceDocs(fixedDocs = []) {
  return [...fixedDocs].sort((a, b) => {
    const mesA = mesDeVigencia(a.id) || String(a.id || "");
    const mesB = mesDeVigencia(b.id) || String(b.id || "");
    return mesA.localeCompare(mesB) ||
      String(a.id || "").localeCompare(String(b.id || ""));
  });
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