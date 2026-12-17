// js/main.js
// Qué hace este archivo: es el arranque de la app, el director de
// orquesta. Al abrir cualquier pantalla pone la configuración
// visual, conecta la pantalla de acceso y escucha la sesión: sin
// sesión lleva al acceso, con sesión verificada enciende la
// pantalla que toque y al salir apaga todas las escuchas.

import { setState, state } from "./core/state.js";
import { esPaginaDeAcceso, irAPagina } from "./core/navegacion.js";
import {
  observeAuthState,
  reloadAndCheckVerified
} from "./features/login/authService.js";
import { initLoginUI } from "./features/login/loginUI.js";
import {
  syncVisualConfigForUser,
  initVisualConfigUI
} from "./features/configuracion-visual/visualConfigUI.js";
import { initCategoriesUI } from "./features/categorias/categoriesUI.js";
import { initCalendarUI } from "./features/calendario/calendarUI.js";
import { initConceptsUI } from "./features/conceptos/conceptsUI.js";
import { initPricesUI } from "./features/precios/pricesUI.js";
import { initPayrollUI } from "./features/nomina/payrollUI.js";

// Si el formulario de acceso se está enviando, los cambios de
// sesión que provoque no deben tratarse como una entrada normal.
let enviandoAcceso = false;

// Si ya se está atendiendo un cambio de sesión, el siguiente espera
// a que termine para no mezclar dos arranques a la vez.
let atendiendoSesion = false;

// Cómo apagar cada pantalla cuando se cierra sesión. Cada pantalla
// devuelve su función de apagado al encenderse.
let apagarCategorias = null;
let apagarCalendario = null;
let apagarConceptos = null;
let apagarPrecios = null;
let apagarNomina = null;

/**
 * Qué hace: apaga una pantalla si estaba encendida.
 * Recibe: su función de apagado.
 * Devuelve: null, para dejar la variable limpia.
 */
function apagarPantalla(funcionApagar) {
  if (typeof funcionApagar === "function") {
    funcionApagar();
  }
  return null;
}

/**
 * Qué hace: apaga todas las pantallas y cancela sus escuchas a
 *           Firestore, al salir o al perder la sesión.
 * Recibe: nada.
 * Devuelve: nada.
 */
function apagarTodasLasPantallas() {
  apagarCategorias = apagarPantalla(apagarCategorias);
  apagarCalendario = apagarPantalla(apagarCalendario);
  apagarConceptos = apagarPantalla(apagarConceptos);
  apagarPrecios = apagarPantalla(apagarPrecios);
  apagarNomina = apagarPantalla(apagarNomina);
}

/**
 * Qué hace: enciende las pantallas para el usuario conectado. Cada
 *           una comprueba si es su pantalla y, si no, no hace nada.
 *           Solo se enciende cada una una vez.
 * Recibe: el identificador del usuario.
 * Devuelve: nada.
 */
function encenderPantallas(uid) {
  if (!apagarCategorias) {
    apagarCategorias = initCategoriesUI(uid);
  }
  if (!apagarCalendario) {
    apagarCalendario = initCalendarUI(uid);
  }
  if (!apagarConceptos) {
    apagarConceptos = initConceptsUI(uid);
  }
  if (!apagarPrecios) {
    apagarPrecios = initPricesUI(uid);
  }
  if (!apagarNomina) {
    apagarNomina = initPayrollUI(uid);
  }
}

/**
 * Qué hace: deja los datos del usuario conectado en la forma que
 *           guarda el estado compartido.
 * Recibe: el usuario de Firebase y si su correo está verificado.
 * Devuelve: uid, correo y verificación.
 */
function datosDelUsuario(user, verificado) {
  return {
    uid: user.uid,
    email: user.email,
    emailVerified: Boolean(verificado)
  };
}

/**
 * Qué hace: enseña el correo de la cuenta en el menú y en
 *           Configuración, para saber con qué cuenta se entró.
 * Recibe: el correo, o nada para limpiarlo al salir.
 * Devuelve: nada. En pantallas sin ese hueco no hace nada.
 */
function pintarCorreoCuenta(correo) {
  const hueco = document.getElementById("correo-cuenta");
  if (hueco) {
    hueco.textContent = correo ? `Cuenta: ${correo}` : "";
  }
}

/**
 * Qué hace: atiende el caso de no haber sesión: apaga pantallas,
 *           limpia el estado, pone la configuración visual de por
 *           defecto y lleva a la pantalla de acceso si no estamos.
 * Recibe: nada.
 * Devuelve: una promesa que termina al dejar todo limpio.
 */
async function atenderSinSesion() {
  apagarTodasLasPantallas();
  pintarCorreoCuenta(null);
  setState({ usuarioActual: null, categoriesConfig: null });
  await syncVisualConfigForUser(null);
  if (!esPaginaDeAcceso()) {
    irAPagina("index.html");
  }
}

/**
 * Qué hace: atiende una sesión con el correo sin verificar: no se
 *           entra, se enseña el botón de reenviar verificación y
 *           se vuelve a la pantalla de acceso.
 * Recibe: nada.
 * Devuelve: nada.
 */
function atenderSinVerificar() {
  apagarTodasLasPantallas();
  setState({ usuarioActual: null, categoriesConfig: null });

  const botonReenviar = document.getElementById("resend-email-btn");
  if (botonReenviar) {
    botonReenviar.classList.remove("hidden");
  }

  if (!esPaginaDeAcceso()) {
    irAPagina("index.html");
  }
}

/**
 * Qué hace: atiende una sesión válida y verificada: guarda el
 *           usuario, carga su configuración visual y, según la
 *           pantalla, lleva al menú o enciende las pantallas.
 * Recibe: el usuario conectado.
 * Devuelve: una promesa que termina al dejar la app en marcha.
 */
async function atenderSesionValida(user) {
  setState({ usuarioActual: datosDelUsuario(user, true) });
  pintarCorreoCuenta(user.email);
  await syncVisualConfigForUser(user.uid);

  if (esPaginaDeAcceso()) {
    irAPagina("main.html");
    return;
  }

  encenderPantallas(user.uid);
}

/**
 * Qué hace: atiende cada cambio de sesión que anuncia Firebase,
 *           repartiendo según haya sesión, esté verificada o no.
 *           Mientras el formulario se envía o ya se atiende otro
 *           cambio, no se mezcla.
 * Recibe: el usuario conectado, o null si no hay sesión.
 * Devuelve: una promesa que termina al atender el cambio.
 */
async function alCambiarSesion(user) {
  if (enviandoAcceso || atendiendoSesion) return;
  atendiendoSesion = true;

  try {
    if (!user) {
      await atenderSinSesion();
      return;
    }

    const verificado = await reloadAndCheckVerified(user);
    if (!verificado) {
      atenderSinVerificar();
      return;
    }

    await atenderSesionValida(user);
  } finally {
    atendiendoSesion = false;
  }
}

/**
 * Qué hace: conecta la pantalla de acceso con el arranque: al
 *           entrar bien guarda el usuario, carga su aspecto y va
 *           al menú; al salir apaga todo y vuelve al acceso.
 * Recibe: nada.
 * Devuelve: nada.
 */
function conectarPantallaAcceso() {
  initLoginUI({
    onSubmittingChange: (enviando) => {
      enviandoAcceso = enviando;
    },
    onLoginSuccess: async (user) => {
      setState({ usuarioActual: datosDelUsuario(user, user.emailVerified) });
      await syncVisualConfigForUser(user.uid);
      irAPagina("main.html");
    },
    onLogoutSuccess: () => {
      apagarTodasLasPantallas();
      setState({ usuarioActual: null, visualConfig: {}, categoriesConfig: null });
      irAPagina("index.html");
    }
  });
}

/**
 * Qué hace: arranca la app en cualquier pantalla: aspecto de por
 *           defecto, controles visuales, pantalla de acceso y
 *           escucha de la sesión.
 * Recibe: nada.
 * Devuelve: una promesa que termina al dejar todo conectado.
 */
async function arrancarApp() {
  await syncVisualConfigForUser(null);
  initVisualConfigUI(() => state.usuarioActual?.uid || null);
  conectarPantallaAcceso();
  observeAuthState(alCambiarSesion);
}

arrancarApp();
