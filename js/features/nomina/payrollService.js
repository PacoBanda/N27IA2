// js/features/nomina/payrollService.js
// Qué hace este archivo: el cálculo puro de la nómina de un mes.
// Recibe los conceptos, los totales del diario y los precios ya
// resueltos, y devuelve la foto de la nómina: cada concepto con su
// cantidad, precio y subtotal, más bruto, deducciones y neto.
// No toca la pantalla ni Firestore, así que se puede probar solo,
// igual que el Excel: mismos datos, mismo resultado.

// Orden en que se presentan las clases en la nómina:
// primero devengos, después bases y al final retenciones.
const PESO_CLASE = {
  devengo: 1,
  base: 2,
  retencion: 3
};

// Un periodo válido se escribe AAAA_MM, por ejemplo 2026_12.
const FORMATO_PERIODO = /^\d{4}_(0[1-9]|1[0-2])$/;

/**
 * Qué hace: comprueba y trocea un periodo AAAA_MM.
 * Recibe: el periodo como texto.
 * Devuelve: el año y el mes como números. Si el formato no vale, da error.
 */
function trocearPeriodo(periodo) {
  const texto = String(periodo || "");
  if (!FORMATO_PERIODO.test(texto)) {
    throw new Error("El periodo de nómina no tiene un formato válido (AAAA_MM).");
  }
  const [anioTexto, mesTexto] = texto.split("_");
  return {
    anio: parseInt(anioTexto, 10),
    mes: parseInt(mesTexto, 10)
  };
}

/**
 * Qué hace: dice si un concepto se paga en un mes concreto. Los de
 *           paga extra solo entran en junio o en diciembre.
 * Recibe: la forma de pago del concepto y el mes (1 a 12).
 * Devuelve: true si ese mes toca pagarlo.
 */
function sePagaEsteMes(formaPago, mes) {
  const pago = String(formaPago || "Mensual").trim().toLowerCase();
  if (pago === "junio") return mes === 6;
  if (pago === "diciembre") return mes === 12;
  return true;
}

/**
 * Qué hace: da el periodo de una fecha, por ejemplo 2026_12.
 * Recibe: una fecha; si no se pasa, la de hoy.
 * Devuelve: el periodo como texto AAAA_MM.
 */
export function getCurrentPeriodKey(fecha = new Date()) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  return `${anio}_${mes}`;
}

/**
 * Qué hace: mueve un periodo unos meses adelante o atrás, cruzando
 *           el cambio de año si hace falta.
 * Recibe: el periodo y cuántos meses mover (-1 anterior, 1 siguiente).
 * Devuelve: el nuevo periodo AAAA_MM.
 */
export function shiftPeriodKey(periodo, mesesAMover) {
  const { anio, mes } = trocearPeriodo(periodo);
  const fechaMovida = new Date(anio, mes - 1 + Number(mesesAMover || 0), 1);
  return getCurrentPeriodKey(fechaMovida);
}

/**
 * Qué hace: dice la clase de un concepto en minúsculas y sin espacios.
 * Recibe: el concepto.
 * Devuelve: «devengo», «base», «retencion» o lo que traiga.
 */
function claseDe(concepto) {
  return String(concepto.clase || "").trim().toLowerCase();
}

/**
 * Qué hace: compara dos conceptos para ordenarlos: primero por clase,
 *           después por código de empresa, después por nombre.
 * Recibe: dos conceptos.
 * Devuelve: negativo si el primero va antes, positivo si va después.
 */
function compararConceptos(a, b) {
  const pesoA = PESO_CLASE[claseDe(a)] || 4;
  const pesoB = PESO_CLASE[claseDe(b)] || 4;
  if (pesoA !== pesoB) {
    return pesoA - pesoB;
  }

  const codigoA = String(a.codigo_empresa || a.codigo || "").trim();
  const codigoB = String(b.codigo_empresa || b.codigo || "").trim();
  const porCodigo = codigoA.localeCompare(codigoB, undefined, {
    numeric: true,
    sensitivity: "base"
  });
  if (porCodigo !== 0) {
    return porCodigo;
  }

  const porNombre = String(a.concepto || "").localeCompare(
    String(b.concepto || ""),
    undefined,
    { sensitivity: "base" }
  );
  if (porNombre !== 0) {
    return porNombre;
  }

  return String(a.id || "").localeCompare(String(b.id || ""));
}

/**
 * Qué hace: ordena los conceptos como se verán en la nómina, sin
 *           tocar la lista original.
 * Recibe: la lista de conceptos.
 * Devuelve: una lista nueva ya ordenada.
 */
export function sortPayrollConcepts(conceptos = []) {
  return [...conceptos].sort(compararConceptos);
}

/**
 * Qué hace: prepara las variables del sistema que los conceptos
 *           pueden usar como cantidad: el 1 fijo, los días del mes
 *           y las bases y el total devengado, que se rellenan
 *           durante el cálculo.
 * Recibe: el año y el mes del periodo.
 * Devuelve: el mapa de variables del sistema.
 */
function variablesDelSistema(anio, mes) {
  const diasDelMes = new Date(anio, mes, 0).getDate();
  return {
    C_S_cantidad_1: 1,
    C_S_base_cc: 0,
    C_S_base_at: 0,
    C_S_base_he: 0,
    C_S_total_devengado: 0,
    C_S_dias_mes: diasDelMes,
    C_S_dia_natural: diasDelMes
  };
}

/**
 * Qué hace: calcula el subtotal de un concepto: cantidad por precio.
 * Recibe: el concepto, su posición en la lista, los totales del
 *         diario y los precios resueltos en el mismo orden.
 * Devuelve: la cantidad, el precio y el subtotal.
 */
function subtotalDe(concepto, posicion, totales, precios) {
  const cantidad = Number(totales[concepto.variable_cantidad] || 0);
  const precio = Number(precios[posicion] || 0);
  return { cantidad, precio, subtotal: cantidad * precio };
}

/**
 * Qué hace: primera pasada del cálculo. Suma todos los devengos del
 *           mes para conocer el total devengado, que luego usan las
 *           bases de cotización.
 * Recibe: los conceptos, el mes, los totales y los precios.
 * Devuelve: el total devengado del mes.
 */
function calcularTotalDevengado(conceptos, mes, totales, precios) {
  let bruto = 0;
  conceptos.forEach((concepto, posicion) => {
    if (!sePagaEsteMes(concepto.forma_pago, mes)) return;
    const clase = claseDe(concepto);
    if (clase === "base" || clase === "retencion") return;

    const { subtotal } = subtotalDe(concepto, posicion, totales, precios);
    if (Number.isFinite(subtotal) && subtotal !== 0) {
      bruto += subtotal;
    }
  });
  return bruto;
}

/**
 * Qué hace: segunda pasada. Localiza las bases de cotización por su
 *           nombre (Base C.C., Base A.T., Base H.E.) y deja su valor
 *           disponible para las retenciones que se calculan sobre
 *           ellas, como el IRPF o las cotizaciones.
 * Recibe: los conceptos, los totales y los precios.
 * Devuelve: nada; anota las bases en los totales.
 */
function calcularBases(conceptos, totales, precios) {
  conceptos.forEach((concepto, posicion) => {
    const nombre = String(concepto.concepto || "").trim().toLowerCase();
    const { subtotal } = subtotalDe(concepto, posicion, totales, precios);
    if (!Number.isFinite(subtotal)) return;

    if (nombre.includes("base a.t.") || nombre.includes("base at")) {
      totales.C_S_base_at = subtotal;
    }
    if (nombre.includes("base c.c.") || nombre.includes("base cc")) {
      totales.C_S_base_cc = subtotal;
    }
    if (nombre.includes("base h.e.") || nombre.includes("base he")) {
      totales.C_S_base_he = subtotal;
    }
  });
}

/**
 * Qué hace: tercera pasada. Construye la lista final de la nómina
 *           con los conceptos que tienen importe, y suma bruto y
 *           deducciones. Las bases se muestran pero no suman.
 * Recibe: los conceptos, el mes, los totales y los precios.
 * Devuelve: las líneas de la nómina y sus totales con el neto.
 */
function construirLineas(conceptos, mes, totales, precios) {
  let bruto = 0;
  let deducciones = 0;
  const lineas = [];

  conceptos.forEach((concepto, posicion) => {
    if (!sePagaEsteMes(concepto.forma_pago, mes)) return;

    const { cantidad, precio, subtotal } = subtotalDe(
      concepto,
      posicion,
      totales,
      precios
    );
    if (!Number.isFinite(subtotal) || subtotal === 0) return;

    const clase = claseDe(concepto);
    lineas.push({
      codigo: concepto.codigo_empresa || "--",
      nombre: String(concepto.concepto || "").trim(),
      cantidad,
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
    items: lineas,
    totales: {
      bruto,
      deducciones,
      neto: bruto - deducciones
    }
  };
}

/**
 * Qué hace: calcula la foto completa de la nómina de un mes en tres
 *           pasadas: total devengado, bases y líneas finales.
 * Recibe: el periodo, los conceptos ordenados, los totales del
 *         diario y el precio de cada concepto en el mismo orden.
 * Devuelve: las líneas de la nómina y bruto, deducciones y neto.
 */
export function calculatePayrollSnapshot({
  periodKey,
  conceptos,
  valoresTotales,
  preciosResueltos
}) {
  const { anio, mes } = trocearPeriodo(periodKey);

  const totales = {
    ...(valoresTotales || {}),
    ...variablesDelSistema(anio, mes)
  };
  const listaConceptos = Array.isArray(conceptos) ? conceptos : [];
  const precios = Array.isArray(preciosResueltos) ? preciosResueltos : [];

  totales.C_S_total_devengado = calcularTotalDevengado(
    listaConceptos,
    mes,
    totales,
    precios
  );
  calcularBases(listaConceptos, totales, precios);
  return construirLineas(listaConceptos, mes, totales, precios);
}
