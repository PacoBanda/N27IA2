// js/shared/modalDialog.js
let overlayEl = null;

function ensureModalDom() {
    if (overlayEl && document.body.contains(overlayEl)) {
        return overlayEl;
    }

    const existing = document.getElementById("app-modal-overlay");
    if (existing) {
        overlayEl = existing;
        return overlayEl;
    }

    overlayEl = document.createElement("div");
    overlayEl.id = "app-modal-overlay";
    overlayEl.className = "modal-backdrop hidden";
    overlayEl.setAttribute("role", "dialog");
    overlayEl.setAttribute("aria-modal", "true");

    overlayEl.innerHTML = `
        <div class="modal-brutal-box" data-modal-card>
            <div class="modal-brutal-header" data-modal-title></div>
            <div class="modal-brutal-body" data-modal-message></div>
            <div class="modal-brutal-actions" data-modal-actions></div>
        </div>
    `;

    document.body.appendChild(overlayEl);
    return overlayEl;
}

function openDialog({
    title = "Aviso",
    message = "",
    confirmText = "Aceptar",
    cancelText = "Cancelar",
    showCancel = false
}) {
    const overlay = ensureModalDom();
    const titleEl = overlay.querySelector("[data-modal-title]");
    const messageEl = overlay.querySelector("[data-modal-message]");
    const actionsEl = overlay.querySelector("[data-modal-actions]");

    titleEl.textContent = title;
    messageEl.textContent = message;
    actionsEl.innerHTML = "";

    return new Promise((resolve) => {
        let settled = false;

        const close = (result) => {
            if (settled) return;
            settled = true;
            overlay.classList.add("hidden");
            document.removeEventListener("keydown", onKeyDown);
            overlay.removeEventListener("click", onOverlayClick);
            resolve(result);
        };

        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                close(showCancel ? false : true);
            }
        };

        const onOverlayClick = (event) => {
            if (event.target === overlay) {
                close(showCancel ? false : true);
            }
        };

        if (showCancel) {
            const cancelBtn = document.createElement("button");
            cancelBtn.type = "button";
            cancelBtn.className = "btn-modal-brutal cancel";
            cancelBtn.textContent = cancelText;
            cancelBtn.addEventListener("click", () => close(false));
            actionsEl.appendChild(cancelBtn);
        }

        const confirmBtn = document.createElement("button");
        confirmBtn.type = "button";
        confirmBtn.className = "btn-modal-brutal accept";
        confirmBtn.textContent = confirmText;
        confirmBtn.addEventListener("click", () => close(true));
        actionsEl.appendChild(confirmBtn);

        overlay.classList.remove("hidden");
        document.addEventListener("keydown", onKeyDown);
        overlay.addEventListener("click", onOverlayClick);
        confirmBtn.focus();
    });
}

/**
 * Muestra un modal informativo/alerta y espera a que el usuario pulse aceptar.
 */
export function showAlert(message, title = "Aviso", confirmText = "Aceptar") {
    return openDialog({
        title,
        message,
        confirmText,
        showCancel: false
    });
}

/**
 * Muestra un modal de confirmación y devuelve true si acepta o false si cancela.
 */
export function showConfirm(
    message,
    title = "Confirmar acción",
    confirmText = "Confirmar",
    cancelText = "Cancelar"
) {
    return openDialog({
        title,
        message,
        confirmText,
        cancelText,
        showCancel: true
    });
}

// Alias compatible con tu llamada anterior
export function mostrarAlertaCustom(mensaje, titulo = "Aviso") {
    return showAlert(mensaje, titulo, "Aceptar");
}