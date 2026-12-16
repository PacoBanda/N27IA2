// js/shared/guiaAsistente.js
// Qué hace este archivo: es el asistente de la Guía paso a paso
// diseñada por Paco. Al pulsar «Iniciar guía» aparece un bocadillo
// abajo de la pantalla con el texto de cada paso, un botón Seguir
// cuando hace falta y un botón para salir de la guía en todos los
// bocadillos. El asistente acompaña al usuario entre pantallas:
// el paso en el que va se guarda en sessionStorage, que sobrevive
// a la navegación entre páginas de la misma pestaña, y salir de
// la guía lo limpia.
//
// El recorrido es el de Paco: primero crear una variable en la
// categoría que el usuario elija (en Categorías) y después
// asignarla a un concepto nuevo o existente (en Conceptos). Los
// pasos avanzan al llegar a la pantalla siguiente, así el botón
// de volver de cada pantalla hace su trabajo de siempre y la
// guía solo observa. En Categorías avanza al pulsar el OK de
// añadir o editar un elemento, o con el botón Seguir.

/** Clave donde se guarda el paso actual de la guía. */
export const CLAVE_ESTADO_GUIA = "nominaweb-guia-paso";

/**
 * Las señales visuales de los botones que nombra la guía. Paco
 * pidió que cada mención lleve su señal, para que nadie se quede
 * pensando qué botón es: la palabra «volver» como texto normal
 * seguida de una pastilla solo con la doble flecha, el icono
 * de Categorías y Conceptos junto a su nombre, y los botones de
 * texto como pastilla con su aspecto de la app (OK amarillo).
 * Los iconos van dibujados aquí mismo, como la flecha de la
 * cabecera, sin depender de archivos de assets/.
 */
const ICONO_VOLVER =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" ' +
  'aria-hidden="true"><path d="m11 17-5-5 5-5"/>' +
  '<path d="m18 17-5-5 5-5"/></svg>';
const ICONO_CATEGORIAS =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" ' +
  'aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"/>' +
  '<rect width="7" height="7" x="14" y="3" rx="1"/>' +
  '<rect width="7" height="7" x="14" y="14" rx="1"/>' +
  '<rect width="7" height="7" x="3" y="14" rx="1"/></svg>';
const ICONO_CONCEPTOS =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" ' +
  'aria-hidden="true"><path d="M13 5h8"/><path d="M13 12h8"/>' +
  '<path d="M13 19h8"/><path d="m3 17 2 2 4-4"/>' +
  '<path d="m3 7 2 2 4-4"/></svg>';

/**
 * Cada señal: la etiqueta que se lee y su icono si lo tiene.
 * La de volver no lleva etiqueta: «volver» va como texto normal
 * de la frase y la pastilla muestra solo la doble flecha.
 */
export const SENALES_BOTON = {
  volver: { etiqueta: "", icono: ICONO_VOLVER },
  categorias: { etiqueta: "Categorías", icono: ICONO_CATEGORIAS },
  conceptos: { etiqueta: "Conceptos", icono: ICONO_CONCEPTOS },
  "anadir-elemento": { etiqueta: "Añadir elemento +" },
  ok: { etiqueta: "OK" },
  "anadir-concepto": { etiqueta: "➕ Añadir Concepto" },
  guardar: { etiqueta: "GUARDAR" }
};

/**
 * Los pasos de la guía, en orden. Cada uno dice en qué pantalla se
 * muestra su bocadillo y su texto en piezas: texto normal y, donde
 * se nombra un botón, { boton: "clave" } para pintarlo con su
 * señal visual. El paso de edición de concepto tiene dos textos:
 * uno para crear y otro para modificar.
 */
export const PASOS_GUIA = {
  inicio: {
    numero: 1,
    pagina: "guia.html",
    piezas: [
      "Soy tu asistente. Te guiaré paso a paso para crear una " +
        "variable y asignarla a un concepto nuevo o existente. " +
        "Pulsa el botón de volver",
      { boton: "volver" },
      "."
    ]
  },
  "configuracion-categorias": {
    numero: 2,
    pagina: "configuracion.html",
    piezas: ["Pulsa el botón de ", { boton: "categorias" }, "."]
  },
  "crear-variable": {
    numero: 3,
    pagina: "categorias.html",
    piezas: [
      "Selecciona la categoría a la que pertenecerá la " +
        "variable. Por ejemplo, selecciona ",
      { boton: "anadir-elemento" },
      " en Lista_TipoDia y añade, por ejemplo, Laborable o " +
        "Vacaciones. Selecciona el color deseado y pulsa el " +
        "botón ",
      { boton: "ok" },
      "."
    ],
    // Este paso lleva botón Seguir como alternativa: la guía
    // avanza sola al pulsar un OK de Categorías, pero si el
    // usuario ya tenía su variable creada puede seguir a mano.
    // No se comprueba si algún elemento ya existe: eso hacía
    // que el paso se saltara sin que el usuario hiciera nada.
    seguir: true
  },
  "volver-configuracion": {
    numero: 4,
    pagina: "categorias.html",
    piezas: [
      "Muy bien. Ahora pulsa el botón de volver",
      { boton: "volver" },
      "."
    ]
  },
  "configuracion-conceptos": {
    numero: 5,
    pagina: "configuracion.html",
    piezas: ["Pulsa el botón de ", { boton: "conceptos" }, "."]
  },
  "conceptos-lista": {
    numero: 6,
    pagina: "conceptos.html",
    piezas: [
      "Selecciona ",
      { boton: "anadir-concepto" },
      " o pulsa el concepto que quieres modificar."
    ]
  },
  "concepto-edicion": {
    numero: 7,
    pagina: "conceptos.html",
    piezasNuevo: [
      "Introduce el código si lo tiene y el nombre del concepto, " +
        "selecciona el tipo: devengo, retención o base, selecciona " +
        "la variable de la cantidad a la que lo quieres asociar, " +
        "selecciona si el precio va a ser fijo o variable, su " +
        "forma de pago, y no olvides pulsar ",
      { boton: "guardar" },
      "."
    ],
    piezasModificar: [
      "Si quieres, modifica el código o el nombre del concepto. " +
        "Selecciona el tipo: devengo, retención o base, selecciona " +
        "la variable de la cantidad a la que lo quieres asociar, " +
        "selecciona si el precio va a ser fijo o variable, su " +
        "forma de pago, y no olvides pulsar ",
      { boton: "guardar" },
      "."
    ]
  }
};

/** Texto del bocadillo de cierre, al volver a la lista. */
export const TEXTO_CIERRE_GUIA =
  "¡Muy bien! Ya sabes crear una variable y asignarla a un " +
  "concepto nuevo o existente. La guía ha terminado.";

/**
 * Qué hace: lee el estado guardado de la guía.
 * Recibe: nada.
 * Devuelve: un objeto con el paso y la variante (nuevo/modificar),
 *           o null si la guía no está en marcha.
 */
function leerEstadoGuia() {
  try {
    const guardado = sessionStorage.getItem(CLAVE_ESTADO_GUIA);
    if (!guardado) return null;
    const estado = JSON.parse(guardado);
    if (!estado || !PASOS_GUIA[estado.paso]) return null;
    return estado;
  } catch {
    return null;
  }
}

/**
 * Qué hace: guarda el estado de la guía para que sobreviva al
 *           cambiar de página.
 * Recibe: el paso y, en la edición de concepto, la variante.
 * Devuelve: nada.
 */
function guardarEstadoGuia(paso, variante = null) {
  try {
    sessionStorage.setItem(
      CLAVE_ESTADO_GUIA,
      JSON.stringify({ paso, variante })
    );
  } catch {
    // Si el navegador no deja guardar, la guía sigue en esta
    // página; al cambiar de pantalla se perderá, sin romper nada.
  }
}

/**
 * Qué hace: limpia el estado guardado: la guía deja de estar en
 *           marcha.
 * Recibe: nada.
 * Devuelve: nada.
 */
function limpiarEstadoGuia() {
  try {
    sessionStorage.removeItem(CLAVE_ESTADO_GUIA);
  } catch {
    // Sin guardado no hay nada que limpiar.
  }
}

/**
 * Qué hace: dice en qué página estamos, por el nombre del archivo.
 * Recibe: nada; mira la dirección actual.
 * Devuelve: por ejemplo "categorias.html".
 */
function paginaActual() {
  const partes = window.location.pathname.split("/");
  return partes[partes.length - 1] || "index.html";
}

/**
 * Qué hace: decide el paso que toca al llegar a una página. La
 *           guía avanza sola cuando el usuario llega a la
 *           pantalla que el bocadillo le pidió: volver de la
 *           Guía lleva a Configuración, Categorías lleva a crear
 *           la variable, y así con el resto del recorrido.
 * Recibe: el paso guardado y la página a la que se ha llegado.
 * Devuelve: el paso que corresponde mostrar en esa página.
 */
export function pasoAlLlegarAPagina(paso, pagina) {
  if (paso === "inicio" && pagina === "configuracion.html") {
    return "configuracion-categorias";
  }
  if (paso === "configuracion-categorias" && pagina === "categorias.html") {
    return "crear-variable";
  }
  if (paso === "volver-configuracion" && pagina === "configuracion.html") {
    return "configuracion-conceptos";
  }
  if (paso === "configuracion-conceptos" && pagina === "conceptos.html") {
    return "conceptos-lista";
  }
  return paso;
}

/**
 * Qué hace: da las piezas del bocadillo de un paso, eligiendo las
 *           de crear o las de modificar en la edición de concepto.
 * Recibe: el paso y la variante (nuevo/modificar).
 * Devuelve: la lista de piezas (texto y señales de botón).
 */
export function piezasDelPaso(paso, variante = null) {
  const definicion = PASOS_GUIA[paso];
  if (!definicion) return [];
  if (paso === "concepto-edicion") {
    return variante === "modificar"
      ? definicion.piezasModificar
      : definicion.piezasNuevo;
  }
  return definicion.piezas;
}

/**
 * Qué hace: da el texto llano de un paso, juntando sus piezas y
 *           poniendo la etiqueta de cada botón nombrado. Sirve
 *           para leer el paso sin pintar nada.
 * Recibe: el paso y la variante (nuevo/modificar).
 * Devuelve: el texto a mostrar, sin señales visuales.
 */
export function textoDelPaso(paso, variante = null) {
  return piezasDelPaso(paso, variante)
    .map((pieza) =>
      typeof pieza === "string"
        ? pieza
        : SENALES_BOTON[pieza.boton]?.etiqueta || ""
    )
    .join("");
}

/**
 * Qué hace: deja un texto en minúsculas y sin acentos, para
 *           comparar nombres sin que «Mañana» y «manana» parezcan
 *           cosas distintas.
 * Recibe: el texto.
 * Devuelve: el texto normalizado y sin espacios de sobra.
 */
export function normalizarTexto(texto = "") {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Qué hace: dice si lo pulsado en Categorías es un botón OK de
 *           añadir o editar un elemento, sea de la tarjeta que
 *           sea. Es la única comprobación del paso 3: la guía no
 *           mira si algún elemento ya existe, porque eso hacía
 *           que el paso se saltara sin que el usuario hiciera
 *           nada (por ejemplo, si Mañana ya estaba creado).
 * Recibe: el elemento pulsado (el destino del clic).
 * Devuelve: true si es uno de esos botones OK.
 */
export function esBotonOkDeCategorias(elemento) {
  return Boolean(
    elemento?.closest?.(".btn-save-element, .btn-save-edit-item")
  );
}

/**
 * Qué hace: quita el bocadillo de la pantalla y devuelve a la
 *           página su espacio de abajo.
 * Recibe: nada.
 * Devuelve: nada.
 */
function quitarBocadillo() {
  document.getElementById("guia-bocadillo")?.remove();
  document.body.classList.remove("guia-activa");
}

/**
 * Qué hace: sale de la guía: limpia el estado guardado y quita el
 *           bocadillo. Se puede salir desde cualquier paso.
 * Recibe: nada.
 * Devuelve: nada.
 */
function salirDeLaGuia() {
  limpiarEstadoGuia();
  quitarBocadillo();
}

/**
 * Qué hace: crea la señal visual de un botón nombrado en el
 *           bocadillo: una pastilla con su etiqueta y, si lo
 *           tiene, su icono después del texto, con el color del
 *           botón en la app. Así se reconoce de un vistazo qué
 *           hay que pulsar en la pantalla.
 * Recibe: la clave del botón (ver SENALES_BOTON).
 * Devuelve: el elemento listo para meter en el texto.
 */
function crearSenalBoton(clave) {
  const senal = SENALES_BOTON[clave] || { etiqueta: clave };
  const pastilla = document.createElement("span");
  pastilla.className = `guia-senal guia-senal--${clave}`;

  if (senal.etiqueta) {
    const etiqueta = document.createElement("span");
    etiqueta.textContent = senal.etiqueta;
    pastilla.appendChild(etiqueta);
  }

  if (senal.icono) {
    const icono = document.createElement("span");
    icono.className = "guia-senal-icono";
    // El icono es un dibujo nuestro, fijo en este archivo: no
    // viene de ningún dato del usuario.
    icono.innerHTML = senal.icono;
    pastilla.appendChild(icono);
  }

  return pastilla;
}

/**
 * Qué hace: pinta el bocadillo abajo de la pantalla, en óvalo como
 *           lo dibujó Paco, con el texto del paso y sus botones.
 *           Va abajo y compacto, y la página gana espacio debajo
 *           (clase guia-activa) para que ningún botón que haya
 *           que pulsar quede tapado sin poder desplazarlo.
 * Recibe: las piezas del texto (texto y señales de botón), el
 *         número de paso (o null en el cierre) y qué
 *         botón principal lleva: "seguir", "terminar" o ninguno.
 *         El botón de salir de la guía va en todos los pasos,
 *         menos en el cierre: ahí solo va Terminar, que salir
 *         de una guía ya terminada no tiene sentido.
 * Devuelve: nada; deja el bocadillo pintado y conectado.
 */
function pintarBocadillo({ piezas, numero = null, botonPrincipal = null, alSeguir = null }) {
  quitarBocadillo();

  const bocadillo = document.createElement("div");
  bocadillo.id = "guia-bocadillo";
  bocadillo.className = "guia-bocadillo";
  bocadillo.setAttribute("role", "status");
  bocadillo.setAttribute("aria-live", "polite");

  if (numero) {
    const contador = document.createElement("p");
    contador.className = "guia-bocadillo-paso";
    contador.textContent = `Guía · Paso ${numero} de 7`;
    bocadillo.appendChild(contador);
  }

  const parrafo = document.createElement("p");
  parrafo.className = "guia-bocadillo-texto";
  for (const pieza of piezas) {
    if (typeof pieza === "string") {
      parrafo.appendChild(document.createTextNode(pieza));
    } else {
      parrafo.appendChild(crearSenalBoton(pieza.boton));
    }
  }
  bocadillo.appendChild(parrafo);

  const botones = document.createElement("div");
  botones.className = "guia-bocadillo-botones";

  if (botonPrincipal === "seguir") {
    const btnSeguir = document.createElement("button");
    btnSeguir.type = "button";
    btnSeguir.className = "guia-btn-seguir";
    btnSeguir.textContent = "Seguir";
    btnSeguir.addEventListener("click", () => {
      if (typeof alSeguir === "function") alSeguir();
    });
    botones.appendChild(btnSeguir);
  }

  if (botonPrincipal === "terminar") {
    const btnTerminar = document.createElement("button");
    btnTerminar.type = "button";
    btnTerminar.className = "guia-btn-seguir";
    btnTerminar.textContent = "Terminar";
    btnTerminar.addEventListener("click", salirDeLaGuia);
    botones.appendChild(btnTerminar);
  }

  // En el cierre no va Salir: la guía ya ha terminado y
  // Terminar hace lo mismo. En los demás pasos sí, para poder
  // abandonar la guía en cualquier momento.
  if (botonPrincipal !== "terminar") {
    const btnSalir = document.createElement("button");
    btnSalir.type = "button";
    btnSalir.className = "guia-btn-salir";
    btnSalir.textContent = "Salir de la guía";
    btnSalir.addEventListener("click", salirDeLaGuia);
    botones.appendChild(btnSalir);
  }

  bocadillo.appendChild(botones);
  document.body.appendChild(bocadillo);
  document.body.classList.add("guia-activa");
}

/**
 * Qué hace: avanza la guía a un paso y pinta su bocadillo.
 * Recibe: el paso nuevo y la variante si es la edición.
 * Devuelve: nada.
 */
function avanzarAlPaso(paso, variante = null) {
  guardarEstadoGuia(paso, variante);
  mostrarPasoActual();
}

/**
 * Qué hace: muestra el bocadillo del paso guardado si toca en esta
 *           página. Si el usuario se ha ido a otra pantalla por su
 *           cuenta, no se muestra nada y la guía espera a que
 *           vuelva al recorrido.
 * Recibe: nada; lee el estado guardado y la página actual.
 * Devuelve: nada.
 */
function mostrarPasoActual() {
  const estado = leerEstadoGuia();
  if (!estado) {
    quitarBocadillo();
    return;
  }

  const definicion = PASOS_GUIA[estado.paso];
  if (definicion.pagina !== paginaActual()) {
    quitarBocadillo();
    return;
  }

  pintarBocadillo({
    piezas: piezasDelPaso(estado.paso, estado.variante),
    numero: definicion.numero,
    botonPrincipal: definicion.seguir ? "seguir" : null,
    alSeguir: () => avanzarAlPaso("volver-configuracion")
  });
}

/**
 * Qué hace: vigila la pantalla de Categorías mientras la guía
 *           pide crear la variable: en cuanto el usuario pulsa
 *           el botón OK de añadir o editar un elemento, de
 *           cualquier tarjeta, la guía avanza al paso de volver.
 *           Solo observa el clic: no lo intercepta ni impide
 *           que Categorías guarde como siempre. El botón Seguir
 *           del bocadillo queda como camino manual.
 * Recibe: nada.
 * Devuelve: nada.
 */
let vigilandoOkCategorias = false;
function vigilarBotonOkDeCategorias() {
  if (vigilandoOkCategorias) return;
  if (paginaActual() !== "categorias.html") return;
  vigilandoOkCategorias = true;

  document.addEventListener("click", (evento) => {
    const estado = leerEstadoGuia();
    if (!estado || estado.paso !== "crear-variable") return;
    if (!esBotonOkDeCategorias(evento.target)) return;
    avanzarAlPaso("volver-configuracion");
  });
}

/**
 * Qué hace: dice si la pantalla de Conceptos está en la lista,
 *           creando uno nuevo o modificando uno existente,
 *           mirando el título que pone conceptsUI.js. Así la guía
 *           distingue sin tocar el código de conceptos.
 * Recibe: nada; mira el título de la pantalla.
 * Devuelve: "lista", "nuevo", "modificar" o null si no estamos
 *           en Conceptos.
 */
function modoConceptosEnPantalla() {
  const titulo = document.getElementById("titulo-modulo");
  if (!titulo) return null;
  const texto = normalizarTexto(titulo.textContent);
  if (texto.includes("nuevo concepto")) return "nuevo";
  if (texto.includes("editando concepto")) return "modificar";
  return "lista";
}

/**
 * Qué hace: muestra el bocadillo de cierre y cierra la guía: el
 *           estado guardado se limpia y solo queda el bocadillo
 *           felicitándole hasta que pulse Terminar, único botón
 *           del bocadillo de cierre.
 * Recibe: nada.
 * Devuelve: nada.
 */
function mostrarCierreGuia() {
  limpiarEstadoGuia();
  pintarBocadillo({
    piezas: [TEXTO_CIERRE_GUIA],
    botonPrincipal: "terminar"
  });
}

/**
 * Qué hace: vigila la pantalla de Conceptos mientras la guía está
 *           en sus dos últimos pasos: al abrir la edición (nuevo o
 *           modificar) muestra el texto que corresponda, y al
 *           volver a la lista tras guardar o salir, muestra el
 *           cierre y la guía se cierra.
 * Recibe: nada.
 * Devuelve: nada.
 */
function vigilarConceptos() {
  if (paginaActual() !== "conceptos.html") return;

  let modoAnterior = modoConceptosEnPantalla();

  // Al llegar ya en edición, o con la página recargada en mitad
  // del paso de edición (la pantalla vuelve a la lista), se
  // coloca el paso donde toca en vez de dar la guía por terminada.
  const estado = leerEstadoGuia();
  if (
    estado?.paso === "conceptos-lista" &&
    modoAnterior &&
    modoAnterior !== "lista"
  ) {
    guardarEstadoGuia("concepto-edicion", modoAnterior);
  } else if (estado?.paso === "concepto-edicion" && modoAnterior === "lista") {
    guardarEstadoGuia("conceptos-lista");
  }

  const titulo = document.getElementById("titulo-modulo");
  if (!titulo || typeof MutationObserver === "undefined") return;

  const observador = new MutationObserver(() => {
    const modo = modoConceptosEnPantalla();
    if (!modo || modo === modoAnterior) return;

    const actual = leerEstadoGuia();
    if (actual?.paso === "conceptos-lista" && modo !== "lista") {
      guardarEstadoGuia("concepto-edicion", modo);
      mostrarPasoActual();
    } else if (actual?.paso === "concepto-edicion" && modo === "lista") {
      mostrarCierreGuia();
      observador.disconnect();
    }
    modoAnterior = modo;
  });

  observador.observe(titulo, {
    childList: true,
    characterData: true,
    subtree: true
  });
}

/**
 * Qué hace: conecta el botón «Iniciar guía» de la tarjeta verde:
 *           guarda el primer paso y muestra su bocadillo.
 * Recibe: nada.
 * Devuelve: nada.
 */
function conectarBotonIniciar() {
  const boton = document.getElementById("btn-iniciar-guia");
  if (!boton) return;
  boton.addEventListener("click", () => avanzarAlPaso("inicio"));
}

/**
 * Qué hace: pone en marcha el asistente en la página actual:
 *           coloca el paso según la pantalla a la que se ha
 *           llegado, muestra su bocadillo y enciende la vigilancia
 *           de Categorías y Conceptos cuando toca.
 * Recibe: nada.
 * Devuelve: nada.
 */
export function initGuiaAsistente() {
  conectarBotonIniciar();

  const estado = leerEstadoGuia();
  if (estado) {
    const pasoQueToca = pasoAlLlegarAPagina(estado.paso, paginaActual());
    if (pasoQueToca !== estado.paso) {
      guardarEstadoGuia(pasoQueToca, estado.variante);
    }
  }

  vigilarConceptos();
  mostrarPasoActual();
  vigilarBotonOkDeCategorias();
}

// Al cargar la página, el asistente se pone en marcha solo. En
// pruebas sin navegador (Node) no hay documento y no se hace nada.
if (typeof document !== "undefined") {
  initGuiaAsistente();
}
