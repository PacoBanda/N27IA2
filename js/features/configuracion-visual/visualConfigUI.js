// js/features/configuracion-visual/visualConfigUI.js
import {
    DEFAULT_VISUAL_CONFIG,
    applyVisualConfigToDom,
    loadVisualConfig,
    saveVisualConfig
} from "./visualConfigService.js";
import { setState } from "../../core/state.js";
import { showAlert } from "../../shared/modalDialog.js";

/**
 * Carga la configuración visual del usuario (o la de por defecto) y la aplica al DOM y al estado.
 */
export async function syncVisualConfigForUser(uid = null) {
    try {
        const config = uid ? await loadVisualConfig(uid) : { ...DEFAULT_VISUAL_CONFIG };
        const applied = applyVisualConfigToDom(config);
        setState({ visualConfig: applied });
        populateVisualControls(applied);
        return applied;
    } catch (err) {
        const fallback = applyVisualConfigToDom(DEFAULT_VISUAL_CONFIG);
        setState({ visualConfig: fallback });
        populateVisualControls(fallback);
        console.error("[visualConfigUI] Error cargando configuración visual:", err);
        return fallback;
    }
}

/**
 * Rellena los inputs/selects de configuración visual si existen en el DOM actual.
 */
export function populateVisualControls(config = DEFAULT_VISUAL_CONFIG) {
    const safe = { ...DEFAULT_VISUAL_CONFIG, ...config };

    const themeEl = document.querySelector("[data-visual-theme]");
    const primaryEl = document.querySelector("[data-visual-primary]");
    const densityEl = document.querySelector("[data-visual-density]");

    if (themeEl) themeEl.value = safe.tema;
    if (primaryEl) primaryEl.value = safe.colorPrimario;
    if (densityEl) densityEl.value = safe.densidad;
}

/**
 * Inicializa listeners de controles visuales si están presentes en la vista.
 */
export function initVisualConfigUI(getCurrentUid) {
    const themeEl = document.querySelector("[data-visual-theme]");
    const primaryEl = document.querySelector("[data-visual-primary]");
    const densityEl = document.querySelector("[data-visual-density]");
    const saveBtn = document.querySelector("[data-visual-save]");

    if (!themeEl && !primaryEl && !densityEl && !saveBtn) {
        return;
    }

    const readFormConfig = () => ({
        tema: themeEl ? themeEl.value : DEFAULT_VISUAL_CONFIG.tema,
        colorPrimario: primaryEl ? primaryEl.value : DEFAULT_VISUAL_CONFIG.colorPrimario,
        densidad: densityEl ? densityEl.value : DEFAULT_VISUAL_CONFIG.densidad
    });

    const previewLive = () => {
        const applied = applyVisualConfigToDom(readFormConfig());
        setState({ visualConfig: applied });
    };

    themeEl?.addEventListener("change", previewLive);
    primaryEl?.addEventListener("input", previewLive);
    densityEl?.addEventListener("change", previewLive);

    saveBtn?.addEventListener("click", async () => {
        const uid = typeof getCurrentUid === "function" ? getCurrentUid() : null;
        const currentConfig = readFormConfig();

        try {
            const saved = uid
                ? await saveVisualConfig(uid, currentConfig)
                : applyVisualConfigToDom(currentConfig);

            applyVisualConfigToDom(saved);
            setState({ visualConfig: saved });
            await showAlert("Configuración visual guardada correctamente.", "✅ GUARDADO");
        } catch (err) {
            await showAlert(
                err?.message || "No se pudo guardar la configuración visual.",
                "❌ ERROR"
            );
        }
    });
}