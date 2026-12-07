// js/features/nomina/payrollService.js
const CLASS_WEIGHT = {
  devengo: 1,
  base: 2,
  retencion: 3
};

export function getCurrentPeriodKey(dateObj = new Date()) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  return `${year}_${month}`;
}

export function shiftPeriodKey(periodKey, deltaMonths) {
  const [year, month] = periodKey.split("_").map(Number);
  const shifted = new Date(year, month - 1 + deltaMonths, 1);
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

    const codA = String(a.codigo_empresa || a.codigo || "");
    const codB = String(b.codigo_empresa || b.codigo || "");
    return codA.localeCompare(codB, undefined, {
      numeric: true,
      sensitivity: "base"
    });
  });
}

export function calculatePayrollSnapshot({
  periodKey,
  conceptos,
  valoresTotales,
  preciosResueltos
}) {
  const [anioStr, mesStr] = periodKey.split("_");
  const anioInt = parseInt(anioStr, 10);
  const mesInt = parseInt(mesStr, 10);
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

  // Primera pasada: cálculo de bases de cotización
  conceptos.forEach((c, i) => {
    const nombreConcepto = String(c.concepto || "").trim().toLowerCase();
    const cant = Number(totales[c.variable_cantidad] || 0);
    const precio = Number(preciosResueltos[i] || 0);
    const subtotalCalculado = cant * precio;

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

  // Segunda pasada: devengos, retenciones y bases finales
  let bruto = 0;
  let deducciones = 0;
  const items = [];

  conceptos.forEach((c, i) => {
    const pago = String(c.forma_pago || "Mensual").toLowerCase();
    if (pago === "junio" && mesInt !== 6) return;
    if (pago === "diciembre" && mesInt !== 12) return;

    totales.C_S_total_devengado = bruto;

    const cant = Number(totales[c.variable_cantidad] || 0);
    const precio = Number(preciosResueltos[i] || 0);
    const subtotal = cant * precio;

    if (subtotal === 0) return;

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
      bruto += subtotal;
    }
  });

  return {
    items,
    totales: {
      bruto,
      deducciones,
      neto: bruto - deducciones
    }
  };
}