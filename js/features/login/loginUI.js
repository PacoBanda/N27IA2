// js/features/login/loginUI.js
import {
    loginWithEmail,
    registerWithEmail,
    resendVerificationEmail,
    logoutUser,
    reloadAndCheckVerified
} from "./authService.js";
import { showAlert } from "../../shared/modalDialog.js";

let cleanupLoginListeners = null;

/**
 * Inicializa los eventos de UI relacionados con login, registro, reenvío y logout.
 * @param {{ onLoginSuccess?: (user: import("https://www.gstatic.com/firebasejs/10.12.1/firebase-auth.js").User) => void, onLogoutSuccess?: () => void, onSubmittingChange?: (isSubmitting: boolean) => void }} callbacks
 */
export function initLoginUI(callbacks = {}) {
    if (typeof cleanupLoginListeners === "function") {
        cleanupLoginListeners();
        cleanupLoginListeners = null;
    }

    const {
        onLoginSuccess = null,
        onLogoutSuccess = null,
        onSubmittingChange = null
    } = callbacks;

    const toggleBtn = document.getElementById("toggle-auth-btn");
    const authTitle = document.getElementById("auth-title");
    const mainBtn = document.getElementById("main-btn");
    const nombreInput = document.getElementById("nombre");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const loginForm = document.getElementById("auth-form");
    const resendBtn = document.getElementById("resend-email-btn");
    const logoutBtn = document.getElementById("logout-btn");

    let isRegistering = false;
    let isSubmitting = false;
    let isResending = false;

    const setSubmitting = (value) => {
        isSubmitting = Boolean(value);
        if (typeof onSubmittingChange === "function") {
            onSubmittingChange(isSubmitting);
        }
        if (mainBtn) mainBtn.disabled = isSubmitting;
    };

    const setResending = (value) => {
        isResending = Boolean(value);
        if (resendBtn) resendBtn.disabled = isResending;
    };

    const updateModeUI = () => {
        if (authTitle) {
            authTitle.textContent = isRegistering ? "Crear Cuenta" : "Bienvenido";
        }
        if (mainBtn) {
            mainBtn.textContent = isRegistering ? "Registrarse" : "Entrar";
        }
        if (toggleBtn) {
            toggleBtn.textContent = isRegistering
                ? "¿Ya tienes cuenta? Inicia sesión"
                : "¿No tienes cuenta? Regístrate aquí";
        }
        if (passwordInput) {
            passwordInput.autocomplete = isRegistering ? "new-password" : "current-password";
        }
        if (resendBtn) {
            resendBtn.classList.add("hidden");
        }
        if (nombreInput) {
            nombreInput.classList.toggle("hidden", !isRegistering);
            nombreInput.required = isRegistering;
            if (!isRegistering) {
                nombreInput.value = "";
            }
        }
    };

    const handleToggleClick = () => {
        if (isSubmitting || isResending) return;
        isRegistering = !isRegistering;
        updateModeUI();
    };

    const handleFormSubmit = async (e) => {
        e.preventDefault();
        if (isSubmitting || isResending) return;

        setSubmitting(true);

        const email = emailInput ? emailInput.value.trim() : "";
        const password = passwordInput ? passwordInput.value : "";
        const nombre = nombreInput ? nombreInput.value.trim() : "";

        try {
            if (isRegistering) {
                await registerWithEmail({ email, password, nombre });

                await showAlert(
                    "¡Cuenta registrada! Se ha enviado un correo de verificación a tu email. Confírmalo para poder acceder.",
                    "✉️ VERIFICA TU CORREO"
                );

                isRegistering = false;
                updateModeUI();
            } else {
                const user = await loginWithEmail(email, password);
                const verified = await reloadAndCheckVerified(user);

                if (!verified) {
                    if (resendBtn) {
                        resendBtn.classList.remove("hidden");
                    }

                    await logoutUser();

                    await showAlert(
                        "Tu correo electrónico aún no ha sido verificado. Por favor, revisa tu bandeja de entrada o spam.",
                        "🚫 ACCESO DENEGADO"
                    );
                    return;
                }

                if (resendBtn) {
                    resendBtn.classList.add("hidden");
                }

                if (typeof onLoginSuccess === "function") {
                    onLoginSuccess(user);
                }
            }
        } catch (err) {
            await showAlert(err?.message || "Error inesperado de acceso.", "❌ ERROR DE ACCESO");
        } finally {
            setSubmitting(false);
        }
    };

    const handleResendClick = async () => {
        if (isSubmitting || isResending) return;

        const email = emailInput ? emailInput.value.trim() : "";
        const password = passwordInput ? passwordInput.value : "";

        if (!email || !password) {
            await showAlert(
                "Introduce tu correo y contraseña en el formulario para reenviar el enlace de verificación.",
                "⚠️ DATOS INCOMPLETOS"
            );
            return;
        }

        setResending(true);
        try {
            const { alreadyVerified } = await resendVerificationEmail(email, password);

            if (alreadyVerified) {
                if (resendBtn) resendBtn.classList.add("hidden");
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
        } catch (err) {
            await showAlert(
                err?.message || "No se pudo reenviar el correo.",
                "❌ ERROR AL REENVIAR"
            );
        } finally {
            setResending(false);
        }
    };

    const handleLogoutClick = async () => {
        try {
            await logoutUser();
            if (typeof onLogoutSuccess === "function") {
                onLogoutSuccess();
            }
        } catch (err) {
            await showAlert(err?.message || "Error al cerrar sesión.", "❌ ERROR");
        }
    };

    toggleBtn?.addEventListener("click", handleToggleClick);
    loginForm?.addEventListener("submit", handleFormSubmit);
    resendBtn?.addEventListener("click", handleResendClick);
    logoutBtn?.addEventListener("click", handleLogoutClick);

    cleanupLoginListeners = () => {
        toggleBtn?.removeEventListener("click", handleToggleClick);
        loginForm?.removeEventListener("submit", handleFormSubmit);
        resendBtn?.removeEventListener("click", handleResendClick);
        logoutBtn?.removeEventListener("click", handleLogoutClick);
    };

    return cleanupLoginListeners;
}