// js/features/calendario/totalsService.js

function tokenizeArithmeticExpression(expr) {
  const tokens = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      let dotCount = 0;

      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === ".") {
          dotCount += 1;
          if (dotCount > 1) {
            throw new Error(`Número mal formado en expresión: ${expr}`);
          }
        }
        numStr += expr[i];
        i += 1;
      }

      if (numStr === ".") {
        throw new Error(`Número inválido en expresión: ${expr}`);
      }

      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) {
        throw new Error(`Valor numérico fuera de rango: ${numStr}`);
      }

      tokens.push({ type: "number", value: parsed });
      continue;
    }

    if ("+-*/()".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }

    throw new Error(`Carácter no permitido en expresión: "${ch}"`);
  }

  return tokens;
}

function evaluateArithmeticExpression(expr) {
  const tokens = tokenizeArithmeticExpression(expr);
  if (tokens.length === 0) {
    return 0;
  }

  let pos = 0;

  function peek() {
    return tokens[pos] || null;
  }

  function consume(expectedValue = null) {
    const current = tokens[pos] || null;
    if (!current || (expectedValue !== null && current.value !== expectedValue)) {
      return null;
    }
    pos += 1;
    return current;
  }

  function parseExpression() {
    let left = parseTerm();

    while (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }

    return left;
  }

  function parseTerm() {
    let left = parseUnary();

    while (peek()?.type === "op" && (peek().value === "*" || peek().value === "/")) {
      const op = consume().value;
      const right = parseUnary();
      if (op === "/") {
        if (right === 0) {
          throw new Error("División por cero en fórmula.");
        }
        left = left / right;
      } else {
        left = left * right;
      }
    }

    return left;
  }

  function parseUnary() {
    if (peek()?.type === "op" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const operand = parseUnary();
      return op === "-" ? -operand : operand;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const token = peek();
    if (!token) {
      throw new Error("Fin inesperado de expresión.");
    }

    if (token.type === "number") {
      consume();
      return token.value;
    }

    if (token.type === "op" && token.value === "(") {
      consume("(");
      const val = parseExpression();
      if (!consume(")")) {
        throw new Error("Falta paréntesis de cierre ')'.");
      }
      return val;
    }

    throw new Error(`Token inesperado: ${token.value}`);
  }

  const result = parseExpression();
  if (pos !== tokens.length) {
    throw new Error("Tokens sobrantes al evaluar la expresión.");
  }

  return result;
}

function buildFormulaExpression(componentes = [], scopeVariables = {}, resolvedFormulaIds = new Set()) {
  let expr = "";
  let hasUnresolvedFormulaRef = false;

  for (const comp of componentes) {
    if (comp?.esNumeroFijo) {
      const fixedVal = Number(comp.valorFijo);
      const safeFixed = Number.isFinite(fixedVal) ? fixedVal : 0;
      expr += ` ${comp.signo || ""} ${safeFixed} `;
      continue;
    }

    const varId = comp?.variableId;
    if (typeof varId === "string" && varId.startsWith("F_E_") && !resolvedFormulaIds.has(varId)) {
      hasUnresolvedFormulaRef = true;
      break;
    }

    const varVal = Number(scopeVariables[varId] || 0);
    const safeVarVal = Number.isFinite(varVal) ? varVal : 0;
    expr += ` ${comp?.signo || ""} ${safeVarVal} `;
  }

  return {
    expr: expr.trim(),
    hasUnresolvedFormulaRef
  };
}

export function calcularTotales(
  datosMesActual = {},
  categoriesConfig = {},
  fechaActual = new Date()
) {
  if (
    !categoriesConfig ||
    typeof categoriesConfig !== "object" ||
    Object.keys(categoriesConfig).length === 0
  ) {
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

  const formulaIds = Object.keys(categoriesConfig).filter((id) => id.startsWith("F_E_"));
  const resolvedFormulaIds = new Set();
  const pendingFormulaIds = [...formulaIds];
  const maxPasses = Math.max(1, pendingFormulaIds.length + 1);

  for (let pass = 0; pass < maxPasses && pendingFormulaIds.length > 0; pass += 1) {
    let progressed = false;
    const stillPending = [];

    for (const catId of pendingFormulaIds) {
      const fConf = categoriesConfig[catId];
      const componentes = Array.isArray(fConf?.componentes) ? fConf.componentes : [];
      const { expr, hasUnresolvedFormulaRef } = buildFormulaExpression(
        componentes,
        scopeVariables,
        resolvedFormulaIds
      );

      if (hasUnresolvedFormulaRef && pass < maxPasses - 1) {
        stillPending.push(catId);
        continue;
      }

      if (!expr) {
        mapaTotalesConsolidados[catId] = 0;
        scopeVariables[catId] = 0;
        resolvedFormulaIds.add(catId);
        progressed = true;
        continue;
      }

      try {
        const resultado = evaluateArithmeticExpression(expr);
        const redondeado = Number.isFinite(resultado)
          ? Math.round(resultado * 100) / 100
          : 0;
        mapaTotalesConsolidados[catId] = redondeado;
        scopeVariables[catId] = redondeado;
        resolvedFormulaIds.add(catId);
        progressed = true;
      } catch (err) {
        console.error("Error al calcular fórmula:", catId, err);
        mapaTotalesConsolidados[catId] = 0;
        scopeVariables[catId] = 0;
        resolvedFormulaIds.add(catId);
        progressed = true;
      }
    }

    pendingFormulaIds.length = 0;
    pendingFormulaIds.push(...stillPending);

    if (!progressed) {
      break;
    }
  }

  // Cualquier fórmula restante por ciclo o referencia no resuelta queda en 0
  pendingFormulaIds.forEach((catId) => {
    mapaTotalesConsolidados[catId] = 0;
    scopeVariables[catId] = 0;
  });

  Object.keys(mapaTotalesConsolidados).forEach((key) => {
    if (mapaTotalesConsolidados[key] === 0 && key !== "C_E_DiasMes") {
      delete mapaTotalesConsolidados[key];
    }
  });

  return mapaTotalesConsolidados;
}
