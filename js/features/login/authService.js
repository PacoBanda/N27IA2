// js/features/login/authService.js
import {
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    sendEmailVerification,
    signOut
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-auth.js";
import { doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";
import { auth, db } from "../../core/firebase-init.js";

/**
 * Escucha cambios de sesión en Firebase Auth.
 * Devuelve la función unsubscribe.
 */
export function observeAuthState(callback) {
    return onAuthStateChanged(auth, callback);
}

/**
 * Recarga el usuario actual desde Firebase Auth y devuelve si tiene el email verificado.
 */
export async function reloadAndCheckVerified(user) {
    if (!user) return false;
    await user.reload();
    return Boolean(auth.currentUser?.emailVerified);
}

/**
 * Inicia sesión con correo y contraseña.
 */
export async function loginWithEmail(email, password) {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    return credential.user;
}

/**
 * Registra un nuevo usuario, crea su documento en `usuarios/{uid}`,
 * envía el correo de verificación y cierra la sesión temporal hasta verificar.
 */
export async function registerWithEmail({ email, password, nombre = "" }) {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    const user = credential.user;

    try {
        await setDoc(doc(db, "usuarios", user.uid), {
            nombre: String(nombre || "").trim() || "Usuario sin nombre",
            email: user.email || email,
            creadoEn: serverTimestamp()
        });

        await sendEmailVerification(user);
    } finally {
        await signOut(auth).catch(() => {});
    }

    return user;
}

/**
 * Reenvía el correo de verificación autenticando brevemente y cerrando sesión al terminar.
 */
export async function resendVerificationEmail(email, password) {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const user = credential.user;

    try {
        await user.reload();
        const alreadyVerified = Boolean(auth.currentUser?.emailVerified);

        if (!alreadyVerified) {
            await sendEmailVerification(user);
        }

        return { alreadyVerified };
    } finally {
        await signOut(auth).catch(() => {});
    }
}

/**
 * Cierra la sesión actual.
 */
export async function logoutUser() {
    await signOut(auth);
}