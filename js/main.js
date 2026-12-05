// js/main.js
import { setState, state } from "./core/state.js";
import { observeAuthState, reloadAndCheckVerified } from "./features/login/authService.js";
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

let isSubmittingAuth = false;
let isHandlingAuthState = false;
let stopCategoriesListener = null;
let stopCalendarListener = null;
let stopConceptsListener = null;
let stopPricesListener = null;
let stopPayrollListener = null;

function cleanupFeatureListeners() {
    if (typeof stopCategoriesListener === "function") {
        stopCategoriesListener();
        stopCategoriesListener = null;
    }
    if (typeof stopCalendarListener === "function") {
        stopCalendarListener();
        stopCalendarListener = null;
    }
    if (typeof stopConceptsListener === "function") {
        stopConceptsListener();
        stopConceptsListener = null;
    }
    if (typeof stopPricesListener === "function") {
        stopPricesListener();
        stopPricesListener = null;
    }
    if (typeof stopPayrollListener === "function") {
        stopPayrollListener();
        stopPayrollListener = null;
    }
}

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
            cleanupFeatureListeners();
            setState({ usuarioActual: null, visualConfig: {}, categoriesConfig: null });
            redirectTo("index.html");
        }
    });

    observeAuthState(async (user) => {
        if (isSubmittingAuth || isHandlingAuthState) return;
        isHandlingAuthState = true;

        try {
            if (!user) {
                cleanupFeatureListeners();
                setState({ usuarioActual: null, categoriesConfig: null });
                await syncVisualConfigForUser(null);
                if (!isLoginPage()) {
                    redirectTo("index.html");
                }
                return;
            }

            const verified = await reloadAndCheckVerified(user);
            if (!verified) {
                cleanupFeatureListeners();
                setState({ usuarioActual: null, categoriesConfig: null });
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
                return;
            }

            if (!stopCategoriesListener) {
                stopCategoriesListener = initCategoriesUI(user.uid);
            }

            if (!stopCalendarListener) {
                stopCalendarListener = initCalendarUI(user.uid);
            }

            if (!stopConceptsListener) {
                stopConceptsListener = initConceptsUI(user.uid);
            }

            if (!stopPricesListener) {
                stopPricesListener = initPricesUI(user.uid);
            }

            if (!stopPayrollListener) {
                stopPayrollListener = initPayrollUI(user.uid);
            }
        } finally {
            isHandlingAuthState = false;
        }
    });
}

bootstrap();
