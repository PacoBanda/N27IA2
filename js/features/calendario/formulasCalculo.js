// js/features/calendario/formulasCalculo.js
// Qué hace este archivo: calcula las fórmulas que el usuario define
// (por ejemplo «noches × 2 + horas extra») de forma segura, sin usar
// eval(). Primero convierte la expresión en piezas (números y signos)
// y después la resuelve respetando paréntesis y el orden de las
// operaciones. Si la fórmula está mal escrita, da un error claro.

/**
 * Qué hace: lee un número dentro de la expresión, desde una posición.
 * Recibe: la expresión y la posición donde empieza el número.
 * Devuelve: el número leído y la posición siguiente al número.
 *           Si el número está mal formado, da error.
 */
function leerNumero(expresion, posicionInicial) {
  let textoNumero = "";
  let puntos = 0;
  let posicion = posicionInicial;

  while (posicion < expresion.length && /[0-9.]/.test(expresion[posicion])) {
    if (expresion[posicion] === ".") {
      puntos += 1;
      if (puntos > 1) {
        throw new Error(`Número mal formado en expresión: ${expresion}`);
      }
    }
    textoNumero += expresion[posicion];
    posicion += 1;
  }

  if (textoNumero === ".") {
    throw new Error(`Número inválido en expresión: ${expresion}`);
  }

  const numero = Number(textoNumero);
  if (!Number.isFinite(numero)) {
    throw new Error(`Valor numérico fuera de rango: ${textoNumero}`);
  }

  return { numero, posicionSiguiente: posicion };
}

/**
 * Qué hace: trocea la expresión en piezas: números y signos (+ - * / ( )).
 * Recibe: la expresión como texto, por ejemplo «2 + 3 * (4 - 1)».
 * Devuelve: la lista de piezas en orden. Si hay un carácter no
 *           permitido, da error.
 */
function trocearExpresion(expresion) {
  const piezas = [];
  let posicion = 0;

  while (posicion < expresion.length) {
    const caracter = expresion[posicion];

    if (/\s/.test(caracter)) {
      posicion += 1;
      continue;
    }

    if (/[0-9.]/.test(caracter)) {
      const { numero, posicionSiguiente } = leerNumero(expresion, posicion);
      piezas.push({ tipo: "numero", valor: numero });
      posicion = posicionSiguiente;
      continue;
    }

    if ("+-*/()".includes(caracter)) {
      piezas.push({ tipo: "signo", valor: caracter });
      posicion += 1;
      continue;
    }

    throw new Error(`Carácter no permitido en expresión: "${caracter}"`);
  }

  return piezas;
}

/**
 * Qué hace: resuelve una expresión aritmética ya troceada, respetando
 *           paréntesis, multiplicaciones y divisiones antes que sumas
 *           y restas, y los signos delante de un número (-3, +3).
 * Recibe: la expresión como texto.
 * Devuelve: el resultado numérico. Si la expresión está mal formada
 *           o divide por cero, da error.
 */
export function resolverExpresion(expresion) {
  const piezas = trocearExpresion(expresion);
  if (piezas.length === 0) {
    return 0;
  }

  let posicion = 0;

  // Mira la pieza actual sin consumirla.
  function piezaActual() {
    return piezas[posicion] || null;
  }

  // Consume la pieza actual si es la esperada; si no, no consume nada.
  function consumir(valorEsperado = null) {
    const actual = piezas[posicion] || null;
    if (!actual || (valorEsperado !== null && actual.valor !== valorEsperado)) {
      return null;
    }
    posicion += 1;
    return actual;
  }

  // Resuelve sumas y restas: izquierda (+|-) derecha (+|-) …
  function resolverSumasRestas() {
    let izquierda = resolverMultiplicaciones();
    while (
      piezaActual()?.tipo === "signo" &&
      (piezaActual().valor === "+" || piezaActual().valor === "-")
    ) {
      const signo = consumir().valor;
      const derecha = resolverMultiplicaciones();
      izquierda = signo === "+" ? izquierda + derecha : izquierda - derecha;
    }
    return izquierda;
  }

  // Resuelve multiplicaciones y divisiones, que van antes que las sumas.
  function resolverMultiplicaciones() {
    let izquierda = resolverSignoDelante();
    while (
      piezaActual()?.tipo === "signo" &&
      (piezaActual().valor === "*" || piezaActual().valor === "/")
    ) {
      const signo = consumir().valor;
      const derecha = resolverSignoDelante();
      if (signo === "/") {
        if (derecha === 0) {
          throw new Error("División por cero en fórmula.");
        }
        izquierda = izquierda / derecha;
      } else {
        izquierda = izquierda * derecha;
      }
    }
    return izquierda;
  }

  // Resuelve un signo delante de un número o paréntesis: -3, -(2+1).
  function resolverSignoDelante() {
    if (
      piezaActual()?.tipo === "signo" &&
      (piezaActual().valor === "+" || piezaActual().valor === "-")
    ) {
      const signo = consumir().valor;
      const valor = resolverSignoDelante();
      return signo === "-" ? -valor : valor;
    }
    return resolverNumeroOParentesis();
  }

  // Resuelve lo más básico: un número suelto o un paréntesis completo.
  function resolverNumeroOParentesis() {
    const pieza = piezaActual();
    if (!pieza) {
      throw new Error("Fin inesperado de expresión.");
    }

    if (pieza.tipo === "numero") {
      consumir();
      return pieza.valor;
    }

    if (pieza.tipo === "signo" && pieza.valor === "(") {
      consumir("(");
      const valor = resolverSumasRestas();
      if (!consumir(")")) {
        throw new Error("Falta paréntesis de cierre ')'.");
      }
      return valor;
    }

    throw new Error(`Token inesperado: ${pieza.valor}`);
  }

  const resultado = resolverSumasRestas();
  if (posicion !== piezas.length) {
    throw new Error("Tokens sobrantes al evaluar la expresión.");
  }

  return resultado;
}

/**
 * Qué hace: convierte los componentes de una fórmula del usuario en
 *           una expresión con números, sustituyendo cada variable por
 *           su valor actual.
 * Recibe: los componentes de la fórmula, los valores conocidos y qué
 *         fórmulas ya están resueltas.
 * Devuelve: la expresión lista para resolver y si quedó alguna fórmula
 *           sin resolver de la que esta depende (hay que esperar).
 */
export function construirExpresionFormula(
  componentes = [],
  valoresConocidos = {},
  formulasResueltas = new Set()
) {
  let expresion = "";
  let dependeDeFormulaSinResolver = false;

  for (const componente of componentes) {
    if (componente?.esNumeroFijo) {
      const numeroFijo = Number(componente.valorFijo);
      const numeroSeguro = Number.isFinite(numeroFijo) ? numeroFijo : 0;
      expresion += ` ${componente.signo || ""} ${numeroSeguro} `;
      continue;
    }

    const variableId = componente?.variableId;
    const esFormula =
      typeof variableId === "string" && variableId.startsWith("F_E_");
    if (esFormula && !formulasResueltas.has(variableId)) {
      dependeDeFormulaSinResolver = true;
      break;
    }

    const valor = Number(valoresConocidos[variableId] || 0);
    const valorSeguro = Number.isFinite(valor) ? valor : 0;
    expresion += ` ${componente?.signo || ""} ${valorSeguro} `;
  }

  return {
    expresion: expresion.trim(),
    dependeDeFormulaSinResolver
  };
}
