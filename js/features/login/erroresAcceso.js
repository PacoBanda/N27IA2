// js/features/login/erroresAcceso.js
// Qué hace este archivo: traduce los errores de Firebase Auth a
// mensajes claros en español para enseñarlos en la pantalla de
// acceso. Es cálculo puro: no toca la pantalla ni Firebase, así
// que se puede probar solo.

// Mensaje para cada código de error conocido de Firebase Auth.
// Si llega un código nuevo, se usa el mensaje alternativo que
// pase quien llama, nunca el texto técnico en inglés.
const MENSAJES_POR_CODIGO = {
  "auth/invalid-email": "El correo no tiene un formato válido. Revísalo e inténtalo de nuevo.",
  "auth/missing-email": "Escribe tu correo electrónico para continuar.",
  "auth/missing-password": "Escribe tu contraseña para continuar.",
  "auth/weak-password": "La contraseña es demasiado débil. Usa al menos 6 caracteres.",
  "auth/email-already-in-use": "Ese correo ya tiene una cuenta. Inicia sesión o usa otro correo.",
  "auth/invalid-credential": "El correo o la contraseña no son correctos. Revísalos e inténtalo de nuevo.",
  "auth/wrong-password": "La contraseña no es correcta. Revísala e inténtalo de nuevo.",
  "auth/user-not-found": "No existe una cuenta con ese correo. Revísalo o regístrate.",
  "auth/user-disabled": "Esta cuenta está desactivada. Contacta con quien te dio acceso.",
  "auth/too-many-requests": "Demasiados intentos seguidos. Espera un poco y vuelve a intentarlo.",
  "auth/network-request-failed": "No hay conexión. Comprueba tu internet e inténtalo de nuevo.",
  "auth/operation-not-allowed": "El acceso con correo no está activado ahora mismo. Inténtalo más tarde.",
  "auth/requires-recent-login": "Por seguridad, cierra sesión y vuelve a entrar para hacer esto."
};

/**
 * Qué hace: elige el mensaje en español que corresponde a un error
 *           de acceso.
 * Recibe: el error ocurrido y el mensaje a mostrar si el error no
 *         es de los conocidos.
 * Devuelve: el texto listo para enseñar al usuario.
 */
export function mensajeErrorAcceso(error, mensajeAlternativo) {
  const codigo = error?.code;
  if (codigo && MENSAJES_POR_CODIGO[codigo]) {
    return MENSAJES_POR_CODIGO[codigo];
  }
  return mensajeAlternativo || "Ha ocurrido un error inesperado. Inténtalo de nuevo.";
}

/**
 * Qué hace: dice si el error es que no existe cuenta con ese
 *           correo. Al recuperar la contraseña no se enseña este
 *           error tal cual: se da el mismo aviso que si el correo
 *           se hubiera enviado, para no revelar qué correos
 *           tienen cuenta y cuáles no.
 * Recibe: el error ocurrido.
 * Devuelve: true solo si Firebase dice que la cuenta no existe.
 */
export function esCuentaNoEncontrada(error) {
  return error?.code === "auth/user-not-found";
}
