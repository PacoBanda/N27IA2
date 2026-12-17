// js/features/categorias/categoriasFormula.js
// Qué hace este archivo: construye la tarjeta de una fórmula, con
// sus piezas y su editor de signos. No escucha Firestore: la
// pantalla le pasa los datos y un contexto para repintar, y las
// acciones de guardar van al servicio de categorías.

import { showAlert, showConfirm } from "../../shared/modalDialog.js";
import { nombreVisible } from "../../shared/nombresVisibles.js";
import {
  deleteCategoryById,
  addFormulaPiece,
  removeFormulaPiece
} from "./categoriesService.js";

/**
 * Qué hace: crea la tarjeta completa de una fórmula: sus piezas con
 *           su signo y color, el editor para añadir piezas con
 *           variable o número fijo, quitar piezas y eliminar la
 *           fórmula.
 * Recibe: el identificador, los datos de la fórmula, las variables
 *         disponibles y el contexto de la pantalla.
 * Devuelve: la tarjeta lista para meter en su columna.
 */
export function crearTarjetaFormula(id, dataFormula, opcionesDisponibles, contexto) {
  const card = document.createElement("div");
  card.className = "card";
  card.style.borderColor = "#605ca8";

  const subElementosAsociados = dataFormula.componentes || [];
  const estaAbierta = contexto.idFormulaEnEdicion === id;

  card.innerHTML = `
    <div style="margin-bottom: 8px; display:flex; justify-content:space-between; align-items:center;">
      <h2 class="formula-card-title" style="margin: 0; color:#605ca8; font-size:13px;"></h2>
    </div>
    <div class="elements-list"></div>
    <div class="control-footer-row-formula" style="display: ${estaAbierta ? "none" : "flex"}; justify-content: flex-end; align-items: center; margin-top: 10px; padding: 2px 0;">
      <div class="toggle-editor-trigger" style="cursor: pointer; font-weight: bold; color: #605ca8; font-size: 11px; text-decoration: underline; user-select:none;">Configurar 🛠️</div>
    </div>
    <div class="inline-editor-formula" style="display: ${estaAbierta ? "flex" : "none"}; flex-direction: column; gap: 6px; border: 1.5px dashed #605ca8; padding: 8px; margin-top: 8px; background: #fbfaff;">
      <div style="display:flex; flex-direction:column; gap:2px;">
        <select aria-label="Variable para la fórmula" class="select-variable-formula" style="padding:4px; border:1.5px solid #000; font-weight:bold; font-size:11px; background:#fff; width:100%;"></select>
      </div>
      <div style="display:flex; flex-direction:column; gap:2px; margin-top:2px;">
        <input type="number" step="any" aria-label="Número fijo para la fórmula" class="input-numero-formula" placeholder="Número fijo (opcional)..." style="padding:4px; border:1.5px solid #000; font-weight:bold; font-size:11px; background:#fff; width:100%; box-sizing:border-box;">
      </div>
      <div style="display:grid; grid-template-columns: repeat(4, 1fr); gap:4px; margin-top:4px;">
        <button type="button" class="btn-add-pieza-formula" data-signo="+" style="background:#e2f7ed; border:1.5px solid #000; font-weight:bold; cursor:pointer; padding:4px; font-size:11px;">+</button>
        <button type="button" class="btn-add-pieza-formula" data-signo="-" style="background:#fce8e6; border:1.5px solid #000; font-weight:bold; cursor:pointer; padding:4px; font-size:11px;">-</button>
        <button type="button" class="btn-add-pieza-formula" data-signo="*" style="background:#fff9db; border:1.5px solid #000; font-weight:bold; cursor:pointer; padding:4px; font-size:11px;">×</button>
        <button type="button" class="btn-add-pieza-formula" data-signo="/" style="background:#e3fafc; border:1.5px solid #000; font-weight:bold; cursor:pointer; padding:4px; font-size:11px;">÷</button>
      </div>
      <button type="button" class="btn-cerrar-editor-formula" style="background:#e2e8f0; border:1.5px solid #000; font-weight:bold; font-size:10px; padding:3px; margin-top:4px; cursor:pointer; width:100%;">Cerrar Editor</button>
    </div>
    <div class="btn-delete-card" style="margin-top:10px;">× Eliminar Fórmula</div>
  `;

  card.querySelector(".formula-card-title").textContent =
    `🧮 ${dataFormula.nombre || "Fórmula sin nombre"}`;

  const variableSelect = card.querySelector(".select-variable-formula");
  if (variableSelect) {
    opcionesDisponibles.forEach((o) => {
      const opt = document.createElement("option");
      opt.value = o.id;
      opt.textContent = o.nombre;
      variableSelect.appendChild(opt);
    });
  }

  const listContainer = card.querySelector(".elements-list");
  subElementosAsociados.forEach((itemPieza, index) => {
    const itemRow = document.createElement("div");
    itemRow.className = "element-item";
    itemRow.style.color = "#000000";
    itemRow.style.border = "1.5px solid #000";

    if (itemPieza.signo === "+") itemRow.style.backgroundColor = "#e2f7ed";
    else if (itemPieza.signo === "-") itemRow.style.backgroundColor = "#fce8e6";
    else if (itemPieza.signo === "*") itemRow.style.backgroundColor = "#fff9db";
    else if (itemPieza.signo === "/") itemRow.style.backgroundColor = "#e3fafc";

    const signSymbols = { "+": "+", "-": "-", "*": "×", "/": "÷" };
    const symbol = signSymbols[itemPieza.signo] || "?";

    itemRow.innerHTML = `
      <div style="display:flex; align-items:center; gap:6px; max-width: 85%;">
        <span style="font-weight:bold; font-size:12px;">${symbol}</span>
        <span class="formula-piece-name" style="font-size:11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"></span>
      </div>
      <span class="btn-quitar-pieza" style="cursor:pointer; font-weight:bold; color:#cc0000; font-size:12px;">×</span>
    `;

    const pieceContainer = itemRow.querySelector(".formula-piece-name");
    if (itemPieza.esNumeroFijo) {
      pieceContainer.textContent = `Fijo: ${itemPieza.valorFijo}`;
    } else {
      const metaInfo = opcionesDisponibles.find((o) => o.id === itemPieza.variableId);
      pieceContainer.textContent = metaInfo
        ? nombreVisible(metaInfo.nombre)
        : nombreVisible(itemPieza.variableId);
    }

    const btnQuitar = itemRow.querySelector(".btn-quitar-pieza");
    btnQuitar.onclick = async () => {
      try {
        btnQuitar.style.pointerEvents = "none";
        await removeFormulaPiece(id, subElementosAsociados, index);
      } catch (err) {
        await showAlert(err?.message || "No se pudo quitar la pieza.", "❌ ERROR");
      } finally {
        btnQuitar.style.pointerEvents = "auto";
      }
    };

    listContainer.appendChild(itemRow);
  });

  card.querySelector(".toggle-editor-trigger").onclick = () => {
    contexto.setIdFormulaEnEdicion(id);
    contexto.repintar();
  };

  card.querySelector(".btn-cerrar-editor-formula").onclick = () => {
    contexto.setIdFormulaEnEdicion(null);
    contexto.repintar();
  };

  const piezaButtons = Array.from(card.querySelectorAll(".btn-add-pieza-formula"));
  piezaButtons.forEach((btn) => {
    btn.onclick = async () => {
      const signo = btn.getAttribute("data-signo");
      const inputNum = card.querySelector(".input-numero-formula");
      const valorManual = inputNum.value.trim();
      const variableSeleccionada = card.querySelector(".select-variable-formula").value;

      try {
        piezaButtons.forEach((b) => {
          b.disabled = true;
        });
        const added = await addFormulaPiece(id, subElementosAsociados, {
          signo,
          esNumeroFijo: valorManual !== "",
          valorFijo: valorManual,
          variableId: variableSeleccionada
        });
        if (added) {
          inputNum.value = "";
        }
      } catch (err) {
        await showAlert(err?.message || "No se pudo añadir la pieza.", "❌ ERROR");
      } finally {
        piezaButtons.forEach((b) => {
          b.disabled = false;
        });
      }
    };
  });

  const btnDeleteFormula = card.querySelector(".btn-delete-card");
  btnDeleteFormula.onclick = async () => {
    const confirmed = await showConfirm(
      "¿Seguro que quieres eliminar esta fórmula?",
      "⚠️ ELIMINAR FÓRMULA"
    );
    if (!confirmed) return;

    try {
      btnDeleteFormula.style.pointerEvents = "none";
      if (contexto.idFormulaEnEdicion === id) {
        contexto.setIdFormulaEnEdicion(null);
      }
      await deleteCategoryById(id);
    } catch (err) {
      await showAlert(err?.message || "Error al eliminar la fórmula.", "❌ ERROR");
    } finally {
      btnDeleteFormula.style.pointerEvents = "auto";
    }
  };

  return card;
}

