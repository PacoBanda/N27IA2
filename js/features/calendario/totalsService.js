// js/features/calendario/totalsService.js

function isSafeArithmeticExpression(expr) {
  return /^[0-9.+\-*/()\s]+$/.test(expr);
}

export function calcularTotales(datosMesActual = {}, categoriesConfig = {}, fechaActual = new Date()) {
  if (!categoriesConfig || typeof categoriesConfig !== "object" || Object.keys(categoriesConfig).length === 0) {
    return null;
  }

  const mapaTotalesConsolidados = {};
  const baseDate = fechaActual instanceof Date ? fechaActual : new Date(fechaActual);
  const diasMes = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0).getDate();
  mapaTotalesConsolidados["C_E_DiasMes"] = diasMes;

  Object.keys(categoriesConfig).forEach((catId) => {
    const cat = categoriesConfig[catId];
    if (!cat || catId.startsWith("F_E_")) return;

    (cat.opciones || []).forEach((opc) => {
      if (opc?.id) {
        mapaTotalesConsolidados[opc.id] = 0;
      }
    });
  });

  Object.entries(datosMesActual || {}).forEach(([diaId, datosDia]) => {
    if (!datosDia || typeof datosDia !== "object") return;
    if (diaId === "valoresTotales" || diaId === "C_sistema") return;

    Object.keys(datosDia).forEach((catId) => {
      if (catId === "comentario" || catId === "C_sistema" || catId.startsWith("F_E_")) {
        return;
      }

      if (catId === "S_complementos") {
        Object.entries(datosDia["S_complementos"] || {}).forEach(([opcId, val]) => {
          if (mapaTotalesConsolidados[opcId] !== undefined) {
            mapaTotalesConsolidados[opcId] += Number(val || 0);
          }
        });
        return;
      }

      const val = datosDia[catId];
      if (Array.isArray(val)) {
        val.forEach((id) => {
          if (mapaTotalesConsolidados[id] !== undefined) {
            mapaTotalesConsolidados[id] += 1;
          }
        });
      } else if (val && mapaTotalesConsolidados[val] !== undefined) {
        mapaTotalesConsolidados[val] += 1;
      }
    });
  });

  const scopeVariables = {};
  Object.entries(mapaTotalesConsolidados).forEach(([id, val]) => {
    if (val > 0) {
      scopeVariables[id] = val;
    }
  });

  Object.keys(categoriesConfig).forEach((catId) => {
    if (!catId.startsWith("F_E_")) return;

    const fConf = categoriesConfig[catId];
    const componentes = Array.isArray(fConf?.componentes) ? fConf.componentes : [];
    let expr = "";

    componentes.forEach((comp) => {
      const val = comp.esNumeroFijo
        ? Number(comp.valorFijo)
        : Number(scopeVariables[comp.variableId] || 0);
      expr += ` ${comp.signo || ""} ${Number.isFinite(val) ? val : 0} `;
    });

    const trimmedExpr = expr.trim();
    if (!trimmedExpr) {
      mapaTotalesConsolidados[catId] = 0;
      scopeVariables[catId] = 0;
      return;
    }

    if (!isSafeArithmeticExpression(trimmedExpr)) {
      console.warn(`[Seguridad] Expresión bloqueada por caracteres no válidos en: ${catId}`, trimmedExpr);
      mapaTotalesConsolidados[catId] = 0;
      scopeVariables[catId] = 0;
      return;
    }

    try {
      const resultado = Function(`"use strict"; return (${trimmedExpr});`)();
      const redondeado = Number.isFinite(resultado)
        ? Math.round(resultado * 100) / 100
        : 0;
      mapaTotalesConsolidados[catId] = redondeado;
      scopeVariables[catId] = redondeado;
    } catch (err) {
      console.error("Error al calcular fórmula:", catId, err);
      mapaTotalesConsolidados[catId] = 0;
      scopeVariables[catId] = 0;
    }
  });

  Object.keys(mapaTotalesConsolidados).forEach((key) => {
    if (mapaTotalesConsolidados[key] === 0 && key !== "C_E_DiasMes") {
      delete mapaTotalesConsolidados[key];
    }
  });

  return mapaTotalesConsolidados;
}
