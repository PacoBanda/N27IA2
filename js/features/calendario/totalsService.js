// js/features/calendario/totalsService.js
// Qué hace este archivo: calcula los totales del mes a partir del
// diario. Cuenta cuántas veces aparece cada opción (turnos, tipos de
// día, pluses), suma las cantidades de los complementos y resuelve
// las fórmulas del usuario. Es cálculo puro: no toca la pantalla ni
// Firestore, así que se puede probar solo.

import {
  resolverExpresion,
  construirExpresionFormula
} from "./formulasCalculo.js";

/**
 * Qué hace: dice si un identificador es una fórmula del usuario.
 * Recibe: el identificador.
 * Devuelve: true si es una fórmula (empieza por F_E_).
 */
function esFormula(identificador) {
  return typeof identificador === "string" && identificador.startsWith("F_E_");
}

/**
 * Qué hace: prepara el contador del mes a cero, con una casilla por
 *           cada opción de cada categoría, y anota los días del mes.
 * Recibe: las categorías y la fecha del mes.
 * Devuelve: el mapa de totales a cero.
 */
function prepararContador(categorias, fechaMes) {
  const totales = {};
  const fecha = fechaMes instanceof Date ? fechaMes : new Date(fechaMes);
  totales["C_E_DiasMes"] = new Date(
    fecha.getFullYear(),
    fecha.getMonth() + 1,
    0
  ).getDate();

  Object.keys(categorias).forEach((categoriaId) => {
    const categoria = categorias[categoriaId];
    if (!categoria || esFormula(categoriaId)) return;

    (categoria.opciones || []).forEach((opcion) => {
      if (opcion?.id) {
        totales[opcion.id] = 0;
      }
    });
  });

  return totales;
}

/**
 * Qué hace: suma al contador las cantidades de los complementos de
 *           un día (horas extra, prima…).
 * Recibe: el contador y los complementos guardados ese día.
 * Devuelve: nada; actualiza el contador.
 */
function sumarComplementos(totales, complementosDia) {
  Object.entries(complementosDia || {}).forEach(([opcionId, cantidad]) => {
    if (totales[opcionId] !== undefined) {
      totales[opcionId] += Number(cantidad || 0);
    }
  });
}

/**
 * Qué hace: cuenta en el contador la opción u opciones elegidas en
 *           una categoría un día concreto.
 * Recibe: el contador y el valor guardado (una opción o varias).
 * Devuelve: nada; actualiza el contador.
 */
function contarOpciones(totales, valorGuardado) {
  if (Array.isArray(valorGuardado)) {
    valorGuardado.forEach((opcionId) => {
      if (totales[opcionId] !== undefined) {
        totales[opcionId] += 1;
      }
    });
  } else if (valorGuardado && totales[valorGuardado] !== undefined) {
    totales[valorGuardado] += 1;
  }
}

/**
 * Qué hace: suma al contador todo lo apuntado en un día del diario.
 *           La nota y las categorías del sistema no cuentan.
 * Recibe: el contador y los datos del día.
 * Devuelve: nada; actualiza el contador.
 */
function sumarDia(totales, datosDia) {
  Object.keys(datosDia).forEach((categoriaId) => {
    if (
      categoriaId === "comentario" ||
      categoriaId === "C_sistema" ||
      esFormula(categoriaId)
    ) {
      return;
    }

    if (categoriaId === "S_complementos") {
      sumarComplementos(totales, datosDia["S_complementos"]);
    } else {
      contarOpciones(totales, datosDia[categoriaId]);
    }
  });
}

/**
 * Qué hace: recorre todos los días del mes y los suma al contador.
 *           Se salta los totales guardados, que no son un día.
 * Recibe: el contador y los datos del mes.
 * Devuelve: nada; actualiza el contador.
 */
function sumarMes(totales, datosMes) {
  Object.entries(datosMes || {}).forEach(([diaId, datosDia]) => {
    if (!datosDia || typeof datosDia !== "object") return;
    if (diaId === "valoresTotales" || diaId === "C_sistema") return;
    sumarDia(totales, datosDia);
  });
}

/**
 * Qué hace: deja disponibles para las fórmulas solo los valores
 *           mayores que cero.
 * Recibe: el contador ya sumado.
 * Devuelve: el mapa de valores que las fórmulas pueden usar.
 */
function valoresParaFormulas(totales) {
  const valores = {};
  Object.entries(totales).forEach(([identificador, valor]) => {
    if (valor > 0) {
      valores[identificador] = valor;
    }
  });
  return valores;
}

/**
 * Qué hace: resuelve una fórmula concreta y anota su resultado.
 *           Si la fórmula está mal, queda a cero y se avisa por consola.
 * Recibe: el contador, los valores conocidos, las fórmulas resueltas,
 *         el identificador de la fórmula y su configuración.
 * Devuelve: nada; actualiza el contador y marca la fórmula resuelta.
 */
function resolverUnaFormula(
  totales,
  valores,
  formulasResueltas,
  formulaId,
  expresion
) {
  if (!expresion) {
    totales[formulaId] = 0;
    valores[formulaId] = 0;
    formulasResueltas.add(formulaId);
    return;
  }

  try {
    const resultado = resolverExpresion(expresion);
    const redondeado = Number.isFinite(resultado)
      ? Math.round(resultado * 100) / 100
      : 0;
    totales[formulaId] = redondeado;
    valores[formulaId] = redondeado;
  } catch (error) {
    console.error("Error al calcular fórmula:", formulaId, error);
    totales[formulaId] = 0;
    valores[formulaId] = 0;
  }
  formulasResueltas.add(formulaId);
}

/**
 * Qué hace: resuelve todas las fórmulas del usuario, en el orden que
 *           haga falta: si una fórmula usa otra, espera a la siguiente
 *           vuelta. Las que queden en círculo quedan a cero.
 * Recibe: el contador, los valores conocidos y las categorías.
 * Devuelve: nada; anota cada resultado en el contador.
 */
function resolverFormulas(totales, valores, categorias) {
  const pendientes = Object.keys(categorias).filter((id) => esFormula(id));
  const resueltas = new Set();
  const vueltasMaximas = Math.max(1, pendientes.length + 1);

  for (
    let vuelta = 0;
    vuelta < vueltasMaximas && pendientes.length > 0;
    vuelta += 1
  ) {
    let huboAvance = false;
    const siguenPendientes = [];

    for (const formulaId of pendientes) {
      const componentes = Array.isArray(categorias[formulaId]?.componentes)
        ? categorias[formulaId].componentes
        : [];
      const { expresion, dependeDeFormulaSinResolver } =
        construirExpresionFormula(componentes, valores, resueltas);

      const puedeEsperar = vuelta < vueltasMaximas - 1;
      if (dependeDeFormulaSinResolver && puedeEsperar) {
        siguenPendientes.push(formulaId);
        continue;
      }

      resolverUnaFormula(totales, valores, resueltas, formulaId, expresion);
      huboAvance = true;
    }

    pendientes.length = 0;
    pendientes.push(...siguenPendientes);

    if (!huboAvance) {
      break;
    }
  }

  pendientes.forEach((formulaId) => {
    totales[formulaId] = 0;
    valores[formulaId] = 0;
  });
}

/**
 * Qué hace: quita del contador todo lo que quedó a cero, menos los
 *           días del mes, que siempre se conservan.
 * Recibe: el contador.
 * Devuelve: nada; limpia el contador en el sitio.
 */
function quitarCeros(totales) {
  Object.keys(totales).forEach((identificador) => {
    if (totales[identificador] === 0 && identificador !== "C_E_DiasMes") {
      delete totales[identificador];
    }
  });
}

/**
 * Qué hace: calcula los totales completos del mes: conteos, sumas de
 *           complementos y fórmulas, listos para mostrar y para que
 *           la nómina los use.
 * Recibe: los datos del mes, las categorías y la fecha del mes.
 * Devuelve: el mapa de totales, o null si aún no hay categorías.
 */
export function calcularTotales(
  datosMes = {},
  categorias = {},
  fechaMes = new Date()
) {
  if (
    !categorias ||
    typeof categorias !== "object" ||
    Object.keys(categorias).length === 0
  ) {
    return null;
  }

  const totales = prepararContador(categorias, fechaMes);
  sumarMes(totales, datosMes);

  const valores = valoresParaFormulas(totales);
  resolverFormulas(totales, valores, categorias);

  quitarCeros(totales);
  return totales;
}
