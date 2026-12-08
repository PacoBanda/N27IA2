// js/features/configuracion-visual/visualConfigUI.js
import {
    DEFAULT_VISUAL_CONFIG,
    sanitizeVisualConfig,
    applyVisualConfigToDom,
    loadVisualConfig,
    saveVisualConfig
} from "./visualConfigService.js";
import { setState } from "../../core/state.js";
import { showAlert } from "../../shared/modalDialog.js";

let syncToken = 0;
let isSavingVisual = false;
let cleanupVisualListeners = null;

function resolveUid(getCurrentUid) {
    if (typeof getCurrentUid === "function") {
        return getCurrentUid() || null;
    }
    if (typeof getCurrentUid === "string" && getCurrentUid.trim()) {
        return getCurrentUid.trim();
    }
    if (getCurrentUid && typeof getCurrentUid === "object" && getCurrentUid.uid) {
        return getCurrentUid.uid;
    }
    return null;
}

/**
 * Carga la configuración visual del usuario (o la de por defecto) y la aplica al DOM y al estado.
 */
export async function syncVisualConfigForUser(uid = null) {
    const token = ++syncToken;
    const targetUid = uid || null;

    try {
        const config = targetUid ? await loadVisualConfig(targetUid) : { ...DEFAULT_VISUAL_CONFIG };
        if (token !== syncToken) {
            return sanitizeVisualConfig(config);
        }

        const applied = applyVisualConfigToDom(config);
        setState({ visualConfig: applied });
        populateVisualControls(applied);
        return applied;
    } catch (err) {
        if (token !== syncToken) {
            return { ...DEFAULT_VISUAL_CONFIG };
        }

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
    const safe = sanitizeVisualConfig(config);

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
    if (typeof cleanupVisualListeners === "function") {
        cleanupVisualListeners();
        cleanupVisualListeners = null;
    }

    const themeEl = document.querySelector("[data-visual-theme]");
    const primaryEl = document.querySelector("[data-visual-primary]");
    const densityEl = document.querySelector("[data-visual-density]");
    const saveBtn = document.querySelector("[data-visual-save]");

    if (!themeEl && !primaryEl && !densityEl && !saveBtn) {
        return () => {};
    }

    const readFormConfig = () => sanitizeVisualConfig({
        tema: themeEl ? themeEl.value : DEFAULT_VISUAL_CONFIG.tema,
        colorPrimario: primaryEl ? primaryEl.value : DEFAULT_VISUAL_CONFIG.colorPrimario,
        densidad: densityEl ? densityEl.value : DEFAULT_VISUAL_CONFIG.densidad
    });

    const previewLive = () => {
        const applied = applyVisualConfigToDom(readFormConfig());
        setState({ visualConfig: applied });
    };

    const handleSaveClick = async () => {
        if (isSavingVisual) return;

        const uid = resolveUid(getCurrentUid);
        const currentConfig = readFormConfig();

        isSavingVisual = true;
        if (saveBtn) saveBtn.disabled = true;

        try {
            const saved = uid
                ? await saveVisualConfig(uid, currentConfig)
                : applyVisualConfigToDom(currentConfig);

            applyVisualConfigToDom(saved);
            setState({ visualConfig: saved });
            populateVisualControls(saved);
            await showAlert("Configuración visual guardada correctamente.", "✅ GUARDADO");
        } catch (err) {
            await showAlert(
                err?.message || "No se pudo guardar la configuración visual.",
                "❌ ERROR"
            );
        } finally {
            isSavingVisual = false;
            if (saveBtn) saveBtn.disabled = false;
        }
    };

    themeEl?.addEventListener("change", previewLive);
    primaryEl?.addEventListener("input", previewLive);
    densityEl?.addEventListener("change", previewLive);
    saveBtn?.addEventListener("click", handleSaveClick);

    cleanupVisualListeners = () => {
        themeEl?.removeEventListener("change", previewLive);
        primaryEl?.removeEventListener("input", previewLive);
        densityEl?.removeEventListener("change", previewLive);
        saveBtn?.removeEventListener("click", handleSaveClick);
    };

    return cleanupVisualListeners;
}