// js/features/login/loginUI.js
// Qué hace este archivo: maneja la pantalla de acceso: entrar,
// registrarse, reenviar la verificación, recuperar la contraseña
// y cerrar sesión desde el menú. Hablar con Firebase es trabajo
// de authService.js y traducir sus errores, de erroresAcceso.js.
// Aquí solo se
// coordina lo que el usuario toca y lo que se le enseña.

import {
  loginWithEmail,
  registerWithEmail,
  resendVerificationEmail,
  resetPasswordWithEmail,
  logoutUser,
  reloadAndCheckVerified
} from "./authService.js";
import { mensajeErrorAcceso, esCuentaNoEncontrada } from "./erroresAcceso.js";
import { showAlert } from "../../shared/modalDialog.js";

// Cómo desconectar los botones de la vez anterior, para no
// conectar dos veces si la pantalla se inicializa de nuevo.
let desconectarBotones = null;

/**
 * Qué hace: busca en la página las piezas de la pantalla de acceso
 *           y el botón de cerrar sesión del menú. En cada pantalla
 *           solo existen unas u otras; las que falten quedan a null.
 * Recibe: nada.
 * Devuelve: las piezas encontradas.
 */
function buscarPiezasAcceso() {
  return {
    botonCambiarModo: document.getElementById("toggle-auth-btn"),
    titulo: document.getElementById("auth-title"),
    botonPrincipal: document.getElementById("main-btn"),
    campoNombre: document.getElementById("nombre"),
    campoEmail: document.getElementById("email"),
    campoPassword: document.getElementById("password"),
    formulario: document.getElementById("auth-form"),
    botonRecuperar: document.getElementById("forgot-password-btn"),
    botonReenviar: document.getElementById("resend-email-btn"),
    botonSalir: document.getElementById("logout-btn")
  };
}

/**
 * Qué hace: lee lo escrito en el formulario, sin espacios
 *           sobrantes en correo y nombre.
 * Recibe: las piezas de la pantalla.
 * Devuelve: correo, contraseña y nombre tal como se enviarán.
 */
function leerFormulario(piezas) {
  return {
    email: piezas.campoEmail ? piezas.campoEmail.value.trim() : "",
    password: piezas.campoPassword ? piezas.campoPassword.value : "",
    nombre: piezas.campoNombre ? piezas.campoNombre.value.trim() : ""
  };
}

/**
 * Qué hace: pone en marcha la pantalla de acceso y el botón de
 *           cerrar sesión, conectando sus botones.
 * Recibe: qué hacer al entrar bien, al salir y mientras se envía
 *         el formulario, para que el arranque de la app no
 *         confunda un envío en curso con un cambio de sesión.
 * Devuelve: la función para desconectar los botones.
 */
export function initLoginUI(callbacks = {}) {
  if (typeof desconectarBotones === "function") {
    desconectarBotones();
    desconectarBotones = null;
  }

  const {
    onLoginSuccess = null,
    onLogoutSuccess = null,
    onSubmittingChange = null
  } = callbacks;

  const piezas = buscarPiezasAcceso();
  let registrando = false;
  let enviando = false;
  let reenviando = false;
  let recuperando = false;

  // Marca el envío en curso, desactiva el botón y avisa al arranque.
  const marcarEnviando = (valor) => {
    enviando = Boolean(valor);
    if (typeof onSubmittingChange === "function") {
      onSubmittingChange(enviando);
    }
    if (piezas.botonPrincipal) piezas.botonPrincipal.disabled = enviando;
  };

  // Marca el reenvío en curso y desactiva su botón.
  const marcarReenviando = (valor) => {
    reenviando = Boolean(valor);
    if (piezas.botonReenviar) piezas.botonReenviar.disabled = reenviando;
  };

  // Marca la recuperación en curso y desactiva su enlace, para
  // no enviar dos correos seguidos con doble toque.
  const marcarRecuperando = (valor) => {
    recuperando = Boolean(valor);
    if (piezas.botonRecuperar) piezas.botonRecuperar.disabled = recuperando;
  };

  // Pinta título, botón y campo de nombre según entrar o registrarse.
  const pintarModo = () => {
    if (piezas.titulo) {
      piezas.titulo.textContent = registrando ? "Crear Cuenta" : "Bienvenido";
    }
    if (piezas.botonPrincipal) {
      piezas.botonPrincipal.textContent = registrando ? "Registrarse" : "Entrar";
    }
    if (piezas.botonCambiarModo) {
      piezas.botonCambiarModo.textContent = registrando
        ? "¿Ya tienes cuenta? Inicia sesión"
        : "¿No tienes cuenta? Regístrate aquí";
    }
    if (piezas.campoPassword) {
      piezas.campoPassword.autocomplete = registrando
        ? "new-password"
        : "current-password";
    }
    if (piezas.botonReenviar) {
      piezas.botonReenviar.classList.add("hidden");
    }
    // Recuperar la contraseña solo tiene sentido al entrar,
    // no mientras se crea la cuenta.
    if (piezas.botonRecuperar) {
      piezas.botonRecuperar.classList.toggle("hidden", registrando);
    }
    if (piezas.campoNombre) {
      piezas.campoNombre.classList.toggle("hidden", !registrando);
      piezas.campoNombre.required = registrando;
      if (!registrando) {
        piezas.campoNombre.value = "";
      }
    }
  };

  // Cambia entre entrar y registrarse al tocar el enlace.
  const alCambiarModo = () => {
    if (enviando || reenviando || recuperando) return;
    registrando = !registrando;
    pintarModo();
  };

  // Registra la cuenta, avisa de verificar el correo y vuelve a entrar.
  const registrarCuenta = async ({ email, password, nombre }) => {
    await registerWithEmail({ email, password, nombre });
    await showAlert(
      "¡Cuenta registrada! Se ha enviado un correo de verificación a tu email. Confírmalo para poder acceder.",
      "✉️ VERIFICA TU CORREO"
    );
    registrando = false;
    pintarModo();
  };

  // Entra; si el correo no está verificado, sale y enseña reenviar.
  const entrarEnLaApp = async ({ email, password }) => {
    const user = await loginWithEmail(email, password);
    const verificado = await reloadAndCheckVerified(user);

    if (!verificado) {
      if (piezas.botonReenviar) {
        piezas.botonReenviar.classList.remove("hidden");
      }
      await logoutUser();
      await showAlert(
        "Tu correo electrónico aún no ha sido verificado. Por favor, revisa tu bandeja de entrada o spam.",
        "🚫 ACCESO DENEGADO"
      );
      return;
    }

    if (piezas.botonReenviar) {
      piezas.botonReenviar.classList.add("hidden");
    }
    if (typeof onLoginSuccess === "function") {
      onLoginSuccess(user);
    }
  };

  // Atiende el envío: registra o entra, con errores en español.
  const alEnviarFormulario = async (evento) => {
    evento.preventDefault();
    if (enviando || reenviando || recuperando) return;

    marcarEnviando(true);
    try {
      const datos = leerFormulario(piezas);
      if (registrando) {
        await registrarCuenta(datos);
      } else {
        await entrarEnLaApp(datos);
      }
    } catch (error) {
      await showAlert(
        mensajeErrorAcceso(error, "Error inesperado de acceso."),
        "❌ ERROR DE ACCESO"
      );
    } finally {
      marcarEnviando(false);
    }
  };

  // Reenvía la verificación con lo escrito en el formulario.
  const alReenviarVerificacion = async () => {
    if (enviando || reenviando || recuperando) return;

    const { email, password } = leerFormulario(piezas);
    if (!email || !password) {
      await showAlert(
        "Introduce tu correo y contraseña en el formulario para reenviar el enlace de verificación.",
        "⚠️ DATOS INCOMPLETOS"
      );
      return;
    }

    marcarReenviando(true);
    try {
      const { alreadyVerified } = await resendVerificationEmail(email, password);
      if (alreadyVerified) {
        if (piezas.botonReenviar) piezas.botonReenviar.classList.add("hidden");
        await showAlert(
          "Tu correo ya está verificado. Puedes iniciar sesión normalmente.",
          "✅ CORREO VERIFICADO"
        );
      } else {
        await showAlert(
          "Se ha reenviado el enlace de verificación a tu correo.",
          "✉️ CORREO REENVIADO"
        );
      }
    } catch (error) {
      await showAlert(
        mensajeErrorAcceso(error, "No se pudo reenviar el correo."),
        "❌ ERROR AL REENVIAR"
      );
    } finally {
      marcarReenviando(false);
    }
  };

  // Aviso de recuperación enviada. Es el mismo exista o no la
  // cuenta, para no revelar qué correos tienen cuenta.
  const avisarCorreoRecuperacion = () =>
    showAlert(
      "Si existe una cuenta con ese correo, te hemos enviado un enlace para poner una contraseña nueva. Revisa tu bandeja de entrada o spam.",
      "✉️ REVISA TU CORREO"
    );

  // Pide el correo de recuperación con el correo del formulario.
  const alRecuperarContrasena = async () => {
    if (enviando || reenviando || recuperando) return;

    const { email } = leerFormulario(piezas);
    if (!email) {
      await showAlert(
        "Escribe primero tu correo electrónico en el formulario y después pulsa «¿Has olvidado tu contraseña?» para recibir el enlace.",
        "⚠️ FALTA TU CORREO"
      );
      piezas.campoEmail?.focus();
      return;
    }

    marcarRecuperando(true);
    try {
      await resetPasswordWithEmail(email);
      await avisarCorreoRecuperacion();
    } catch (error) {
      if (esCuentaNoEncontrada(error)) {
        await avisarCorreoRecuperacion();
      } else {
        await showAlert(
          mensajeErrorAcceso(error, "No se pudo enviar el correo de recuperación."),
          "❌ ERROR AL RECUPERAR"
        );
      }
    } finally {
      marcarRecuperando(false);
    }
  };

  // Cierra sesión desde el menú y avisa al arranque.
  const alCerrarSesion = async () => {
    try {
      await logoutUser();
      if (typeof onLogoutSuccess === "function") {
        onLogoutSuccess();
      }
    } catch (error) {
      await showAlert(
        mensajeErrorAcceso(error, "Error al cerrar sesión."),
        "❌ ERROR"
      );
    }
  };

  piezas.botonCambiarModo?.addEventListener("click", alCambiarModo);
  piezas.formulario?.addEventListener("submit", alEnviarFormulario);
  piezas.botonRecuperar?.addEventListener("click", alRecuperarContrasena);
  piezas.botonReenviar?.addEventListener("click", alReenviarVerificacion);
  piezas.botonSalir?.addEventListener("click", alCerrarSesion);

  desconectarBotones = () => {
    piezas.botonCambiarModo?.removeEventListener("click", alCambiarModo);
    piezas.formulario?.removeEventListener("submit", alEnviarFormulario);
    piezas.botonRecuperar?.removeEventListener("click", alRecuperarContrasena);
    piezas.botonReenviar?.removeEventListener("click", alReenviarVerificacion);
    piezas.botonSalir?.removeEventListener("click", alCerrarSesion);
  };

  return desconectarBotones;
}
