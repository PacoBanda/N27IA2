// js/features/login/authService.js
// Qué hace este archivo: es la única puerta entre la pantalla de
// acceso y Firebase Auth. Escucha la sesión, entra, registra,
// reenvía la verificación, envía el correo para recuperar la
// contraseña y cierra sesión. No pinta nada: la pantalla vive en
// loginUI.js.
import {
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    sendEmailVerification,
    sendPasswordResetEmail,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-auth.js";
import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";
import { auth, db } from "../../core/firebase-init.js";

/**
 * Qué hace: escucha los cambios de sesión: entrar, salir o que
 *           Firebase recupere la sesión al abrir la app.
 * Recibe: qué hacer cada vez que la sesión cambie.
 * Devuelve: la función para dejar de escuchar.
 */
export function observeAuthState(alCambiarSesion) {
    return onAuthStateChanged(auth, alCambiarSesion);
}

/**
 * Qué hace: recarga los datos del usuario desde Firebase y dice si
 *           ya verificó su correo. Recargar importa porque la
 *           verificación puede haber ocurrido en otro dispositivo.
 * Recibe: el usuario conectado.
 * Devuelve: true si el correo está verificado.
 */
export async function reloadAndCheckVerified(user) {
    if (!user) return false;
    await user.reload();
    return Boolean(auth.currentUser?.emailVerified);
}

/**
 * Qué hace: inicia sesión con correo y contraseña.
 * Recibe: el correo y la contraseña escritos en el formulario.
 * Devuelve: el usuario conectado. Si algo falla, da el error de
 *           Firebase para que la pantalla lo traduzca.
 */
export async function loginWithEmail(email, password) {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    return credential.user;
}

/**
 * Qué hace: crea el documento del usuario nuevo en Firestore, con
 *           su nombre, su correo y la fecha de alta.
 * Recibe: el usuario recién creado, el correo del formulario y el nombre.
 * Devuelve: una promesa que termina al guardar.
 */
async function guardarDocumentoUsuario(user, email, nombre) {
    await setDoc(doc(db, "usuarios", user.uid), {
        nombre: String(nombre || "").trim() || "Usuario sin nombre",
        email: user.email || email,
        creadoEn: serverTimestamp()
    });
}

/**
 * Qué hace: cierra la sesión sin dar error si ya estaba cerrada.
 *           Se usa tras registrar o reenviar la verificación, porque
 *           hasta verificar el correo no se debe quedar dentro.
 * Recibe: nada.
 * Devuelve: una promesa que termina al cerrar.
 */
async function cerrarSesionSinRuido() {
    await signOut(auth).catch(() => {});
}

/**
 * Qué hace: registra una cuenta nueva, guarda su documento, envía
 *           el correo de verificación y cierra la sesión temporal
 *           hasta que el correo se verifique.
 * Recibe: correo, contraseña y nombre del formulario.
 * Devuelve: el usuario creado.
 */
export async function registerWithEmail({ email, password, nombre = "" }) {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    const user = credential.user;

    try {
        await guardarDocumentoUsuario(user, email, nombre);
        await sendEmailVerification(user);
    } finally {
        await cerrarSesionSinRuido();
    }

    return user;
}

/**
 * Qué hace: reenvía el correo de verificación. Para poder enviarlo
 *           entra un momento con el correo y la contraseña, y
 *           cierra la sesión al terminar.
 * Recibe: el correo y la contraseña del formulario.
 * Devuelve: si el correo ya estaba verificado, para no reenviar
 *           en balde y poder decirlo en pantalla.
 */
export async function resendVerificationEmail(email, password) {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const user = credential.user;

    try {
        const alreadyVerified = await reloadAndCheckVerified(user);

        if (!alreadyVerified) {
            await sendEmailVerification(user);
        }

        return { alreadyVerified };
    } finally {
        await cerrarSesionSinRuido();
    }
}

/**
 * Qué hace: pide a Firebase que envíe a ese correo el enlace para
 *           poner una contraseña nueva. No hace falta saber la
 *           contraseña actual ni estar dentro de la app: el enlace
 *           del correo es la prueba de que el correo es suyo.
 * Recibe: el correo escrito en el formulario.
 * Devuelve: una promesa que termina al enviar. Si algo falla, da
 *           el error de Firebase para que la pantalla lo traduzca.
 */
export async function resetPasswordWithEmail(email) {
    await sendPasswordResetEmail(auth, email);
}

/**
 * Qué hace: cierra la sesión actual.
 * Recibe: nada.
 * Devuelve: una promesa que termina al cerrar.
 */
export async function logoutUser() {
    await signOut(auth);
}
