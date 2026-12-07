// js/features/nomina/payrollService.js
const CLASS_WEIGHT = {
  devengo: 1,
  base: 2,
  retencion: 3
};

const PERIOD_KEY_PATTERN = /^\d{4}_(0[1-9]|1[0-2])$/;

function parsePeriodKey(periodKey) {
  const raw = String(periodKey || "");
  if (!PERIOD_KEY_PATTERN.test(raw)) {
    throw new Error("El periodo de nómina no tiene un formato válido (AAAA_MM).");
  }
  const [anioStr, mesStr] = raw.split("_");
  return {
    anioInt: parseInt(anioStr, 10),
    mesInt: parseInt(mesStr, 10)
  };
}

function isConceptPayableInMonth(formaPago, mesInt) {
  const pago = String(formaPago || "Mensual").trim().toLowerCase();
  if (pago === "junio") return mesInt === 6;
  if (pago === "diciembre") return mesInt === 12;
  return true;
}

export function getCurrentPeriodKey(dateObj = new Date()) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  return `${year}_${month}`;
}

export function shiftPeriodKey(periodKey, deltaMonths) {
  const { anioInt, mesInt } = parsePeriodKey(periodKey);
  const shifted = new Date(anioInt, mesInt - 1 + Number(deltaMonths || 0), 1);
  return getCurrentPeriodKey(shifted);
}

export function sortPayrollConcepts(concepts = []) {
  return [...concepts].sort((a, b) => {
    const classA = String(a.clase || "").trim().toLowerCase();
    const classB = String(b.clase || "").trim().toLowerCase();
    const weightA = CLASS_WEIGHT[classA] || 4;
    const weightB = CLASS_WEIGHT[classB] || 4;

    if (weightA !== weightB) {
      return weightA - weightB;
    }

    const codA = String(a.codigo_empresa || a.codigo || "").trim();
    const codB = String(b.codigo_empresa || b.codigo || "").trim();
    const byCode = codA.localeCompare(codB, undefined, {
      numeric: true,
      sensitivity: "base"
    });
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

export function calculatePayrollSnapshot({
  periodKey,
  conceptos,
  valoresTotales,
  preciosResueltos
}) {
  const { anioInt, mesInt } = parsePeriodKey(periodKey);
  const diasDelMes = new Date(anioInt, mesInt, 0).getDate();

  const sistemaVariables = {
    C_S_cantidad_1: 1,
    C_S_base_cc: 0,
    C_S_base_at: 0,
    C_S_base_he: 0,
    C_S_total_devengado: 0,
    C_S_dias_mes: diasDelMes,
    C_S_dia_natural: diasDelMes
  };

  const totales = {
    ...(valoresTotales || {}),
    ...sistemaVariables
  };

  const listaConceptos = Array.isArray(conceptos) ? conceptos : [];
  const precios = Array.isArray(preciosResueltos) ? preciosResueltos : [];

  // 1. Primera pasada: calcular devengos activos del mes para disponer del total devengado completo
  let bruto = 0;
  listaConceptos.forEach((c, i) => {
    if (!isConceptPayableInMonth(c.forma_pago, mesInt)) return;
    const clase = String(c.clase || "").trim().toLowerCase();
    if (clase === "base" || clase === "retencion") return;

    const cant = Number(totales[c.variable_cantidad] || 0);
    const precio = Number(precios[i] || 0);
    const subtotal = cant * precio;
    if (Number.isFinite(subtotal) && subtotal !== 0) {
      bruto += subtotal;
    }
  });
  totales.C_S_total_devengado = bruto;

  // 2. Segunda pasada: calcular bases de cotización con C_S_total_devengado ya resuelto
  listaConceptos.forEach((c, i) => {
    const nombreConcepto = String(c.concepto || "").trim().toLowerCase();
    const cant = Number(totales[c.variable_cantidad] || 0);
    const precio = Number(precios[i] || 0);
    const subtotalCalculado = cant * precio;
    if (!Number.isFinite(subtotalCalculado)) return;

    if (nombreConcepto.includes("base a.t.") || nombreConcepto.includes("base at")) {
      totales.C_S_base_at = subtotalCalculado;
    }
    if (nombreConcepto.includes("base c.c.") || nombreConcepto.includes("base cc")) {
      totales.C_S_base_cc = subtotalCalculado;
    }
    if (nombreConcepto.includes("base h.e.") || nombreConcepto.includes("base he")) {
      totales.C_S_base_he = subtotalCalculado;
    }
  });

  // 3. Tercera pasada: construir los conceptos finales (devengos, bases y retenciones)
  let brutoFinal = 0;
  let deducciones = 0;
  const items = [];

  listaConceptos.forEach((c, i) => {
    if (!isConceptPayableInMonth(c.forma_pago, mesInt)) return;

    const cant = Number(totales[c.variable_cantidad] || 0);
    const precio = Number(precios[i] || 0);
    const subtotal = cant * precio;

    if (!Number.isFinite(subtotal) || subtotal === 0) return;

    const clase = String(c.clase || "").trim().toLowerCase();
    const nombre = String(c.concepto || "").trim();
    const codigo = c.codigo_empresa || "--";

    items.push({
      codigo,
      nombre,
      cantidad: cant,
      precio,
      subtotal,
      clase
    });

    if (clase === "retencion") {
      deducciones += subtotal;
    } else if (clase !== "base") {
      brutoFinal += subtotal;
    }
  });

  return {
    items,
    totales: {
      bruto: brutoFinal,
      deducciones,
      neto: brutoFinal - deducciones
    }
  };
}
