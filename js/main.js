// js/main.js
import { setState, state } from "./core/state.js";
import { observeAuthState, reloadAndCheckVerified } from "./features/login/authService.js";
import { initLoginUI } from "./features/login/loginUI.js";
import {
    syncVisualConfigForUser,
    initVisualConfigUI
} from "./features/configuracion-visual/visualConfigUI.js";

let isSubmittingAuth = false;
let isHandlingAuthState = false;

function isLoginPage() {
    const path = window.location.pathname;
    return (
        path.endsWith("/index.html") ||
        path === "index.html" ||
        path === "/" ||
        path.endsWith(".html") === false
    );
}

function redirectTo(target) {
    const currentFile = window.location.pathname.split("/").pop() || "index.html";
    if (currentFile !== target) {
        window.location.href = target;
    }
}

async function bootstrap() {
    await syncVisualConfigForUser(null);
    initVisualConfigUI(() => state.usuarioActual?.uid || null);

    initLoginUI({
        onSubmittingChange: (submitting) => {
            isSubmittingAuth = submitting;
        },
        onLoginSuccess: async (user) => {
            setState({
                usuarioActual: {
                    uid: user.uid,
                    email: user.email,
                    emailVerified: Boolean(user.emailVerified)
                }
            });
            await syncVisualConfigForUser(user.uid);
            redirectTo("main.html");
        },
        onLogoutSuccess: () => {
            setState({ usuarioActual: null, visualConfig: {} });
            redirectTo("index.html");
        }
    });

    observeAuthState(async (user) => {
        if (isSubmittingAuth || isHandlingAuthState) return;
        isHandlingAuthState = true;

        try {
            if (!user) {
                setState({ usuarioActual: null });
                await syncVisualConfigForUser(null);
                if (!isLoginPage()) {
                    redirectTo("index.html");
                }
                return;
            }

            const verified = await reloadAndCheckVerified(user);
            if (!verified) {
                setState({ usuarioActual: null });
                const resendBtn = document.getElementById("resend-email-btn");
                if (resendBtn) {
                    resendBtn.classList.remove("hidden");
                }
                if (!isLoginPage()) {
                    redirectTo("index.html");
                }
                return;
            }

            const currentUserData = {
                uid: user.uid,
                email: user.email,
                emailVerified: true
            };

            setState({ usuarioActual: currentUserData });
            await syncVisualConfigForUser(user.uid);

            if (isLoginPage()) {
                redirectTo("main.html");
            }
        } finally {
            isHandlingAuthState = false;
        }
    });
}

bootstrap();