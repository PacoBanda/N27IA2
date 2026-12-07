// js/features/categorias/categoriesUI.js
import { showAlert, showConfirm } from "../../shared/modalDialog.js";
import {
  CATEGORY_IDS,
  getOptionTextColor,
  isDynamicCountCategory,
  hasDuplicateOptionName,
  watchCategories,
  createCountCategory,
  createFormulaCategory,
  deleteCategoryById,
  toggleCategoryMultiple,
  addCategoryOption,
  saveEditedCategoryOption,
  deleteCategoryOption,
  addFormulaPiece,
  removeFormulaPiece
} from "./categoriesService.js";

let unsubscribeCategories = null;
let currentModel = null;
let idFormulaEnEdicion = null;
let idElementoEnEdicion = null;

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderCurrentModel() {
  if (!currentModel) return;

  const listaCantidadContainer = document.getElementById("lista-cantidad");
  const listaContarContainer = document.getElementById("lista-contar");
  const listaFormulasContainer = document.getElementById("lista-formulas");

  if (!listaCantidadContainer || !listaContarContainer || !listaFormulasContainer) {
    return;
  }

  listaCantidadContainer.innerHTML = "";
  listaContarContainer.innerHTML = "";
  listaFormulasContainer.innerHTML = "";

  const {
    dataTarjetaCantidad,
    docsContarVisibles,
    docsFormulas,
    opcionesDisponiblesParaFormulas
  } = currentModel;

  if (dataTarjetaCantidad) {
    listaCantidadContainer.appendChild(
      crearTarjetaCategoriaDOM(dataTarjetaCantidad.id, dataTarjetaCantidad.data)
    );
  }

  docsContarVisibles.forEach((docItem) => {
    listaContarContainer.appendChild(
      crearTarjetaCategoriaDOM(docItem.id, docItem.data)
    );
  });

  docsFormulas.forEach((docItem) => {
    listaFormulasContainer.appendChild(
      crearTarjetaFormulaDOM(
        docItem.id,
        docItem.data,
        opcionesDisponiblesParaFormulas
      )
    );
  });
}

function crearTarjetaCategoriaDOM(id, categoria) {
  const card = document.createElement("div");
  card.className = "card";

  const esContarDinamico = isDynamicCountCategory(id);
  const esTarjetaTurnos = id === CATEGORY_IDS.CONTAR_TURNOS;
  const isChecked = categoria.seleccionMultiple === true ? "checked" : "";
  const safeDomId = String(id).replace(/[^a-zA-Z0-9_-]/g, "_");

  card.innerHTML = `
    <div style="margin-bottom: 8px;"><h2 class="category-title" style="margin: 0;"></h2></div>
    <div class="elements-list"></div>

    <div class="control-footer-row" style="display: flex; justify-content: space-between; align-items: center; margin-top: 10px; padding: 2px 0;">
      <div>
        ${
          esContarDinamico
            ? `<div style="display: flex; align-items: center; gap: 4px;">
                <input type="checkbox" class="check-toggle-multiple" id="chk-mult-${safeDomId}" ${isChecked} style="width: 12px; height: 12px; margin: 0; cursor: pointer; accent-color: #000; border: 1.5px solid #000;">
                <label for="chk-mult-${safeDomId}" style="font-size: 10px; font-weight: bold; cursor: pointer; color: #000; user-select: none;">Múltiple</label>
              </div>`
            : "<div></div>"
        }
      </div>
      <div class="add-element-trigger" style="cursor: pointer; font-weight: bold; color: #000; font-size: 11px; text-decoration:underline;">Añadir elemento +</div>
    </div>

    <div class="inline-form-add" style="display: none; flex-direction: column; gap: 6px; border: 1.5px dashed #000; padding: 8px; margin-top: 8px; background: #fafafa;">
      <input type="text" class="input-element-name" aria-label="Nombre del elemento" placeholder="Nombre..." style="padding: 4px; border: 1.5px solid #000; font-weight: bold; width: 100%; box-sizing: border-box; font-size:11px;">

      ${
        esTarjetaTurnos
          ? `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;">
              <div style="display:flex; flex-direction:column; gap:2px;">
                <label style="font-size:9px; font-weight:bold;">H. Inicio:</label>
                <input type="time" aria-label="Hora de inicio" class="input-turno-inicio" style="padding: 2px; border: 1.5px solid #000; font-size:11px; font-weight:bold;">
              </div>
              <div style="display:flex; flex-direction:column; gap:2px;">
                <label style="font-size:9px; font-weight:bold;">H. Fin:</label>
                <input type="time" aria-label="Hora de fin" class="input-turno-fin" style="padding: 2px; border: 1.5px solid #000; font-size:11px; font-weight:bold;">
              </div>
            </div>
            <div style="display: flex; flex-direction: column; gap: 2px;">
              <label style="font-size:9px; font-weight:bold;">Cantidad de Horas:</label>
              <input type="number" min="0" step="0.01" aria-label="Cantidad de horas" class="input-turno-horas" placeholder="Ej: 8" style="padding: 4px; border: 1.5px solid #000; font-weight: bold; font-size:11px; box-sizing: border-box; width:100%;">
            </div>`
          : ""
      }

      <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11px; font-weight: bold; margin-top: 2px;">
        <div class="color-presets-wrapper">
          <span style="font-size: 10px; color:#555;">Paleta:</span>
          <div class="color-box-preset" data-color="#a3e635" style="background-color: #a3e635;" title="Verde Lima"></div>
          <div class="color-box-preset" data-color="#f472b6" style="background-color: #f472b6;" title="Rosa"></div>
          <div class="color-box-preset" data-color="#38bdf8" style="background-color: #38bdf8;" title="Celeste"></div>
        </div>
        <div style="display: flex; align-items: center; gap: 4px;">
          <span style="font-size: 10px; color:#555;">Otro:</span>
          <input type="color" aria-label="Color personalizado" class="input-element-color" value="#a3e635" style="border: 1.5px solid #000; padding: 0; cursor: pointer; width: 22px; height: 18px;">
        </div>
      </div>

      <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top:6px; align-items: center;">
        <div class="error-msg-add" style="display:none; color:#cc0000; font-size:10px; font-weight:bold; margin-right:auto;">⚠️ ¡Nombre duplicado!</div>
        <button type="button" class="btn-cancel-element" style="background: #e2e8f0; border: 1.5px solid #000; font-weight: bold; padding: 2px 8px; cursor: pointer; font-size:10px;">X</button>
        <button type="button" class="btn-save-element" style="background: #ffff00; border: 1.5px solid #000; font-weight: bold; padding: 2px 8px; cursor: pointer; box-shadow: 1px 1px 0px #000; font-size:10px;">OK</button>
      </div>
    </div>

    ${esContarDinamico ? `<div class="btn-delete-card">× Eliminar Categoría</div>` : ""}
  `;

  card.querySelector(".category-title").textContent =
    categoria.nombre || "Sin Nombre";

  card.querySelectorAll(".inline-form-add .color-box-preset").forEach((box) => {
    box.onclick = () => {
      card
        .querySelectorAll(".inline-form-add .color-box-preset")
        .forEach((b) => b.classList.remove("selected-preset"));
      box.classList.add("selected-preset");
      card.querySelector(".inline-form-add .input-element-color").value =
        box.getAttribute("data-color");
    };
  });

  const listContainer = card.querySelector(".elements-list");
  const opcionesActuales = categoria.opciones || [];

  opcionesActuales.forEach((opc) => {
    const item = document.createElement("div");
    item.className = "element-item";
    item.style.flexDirection = "column";
    item.style.alignItems = "stretch";
    item.style.gap = "2px";
    item.style.padding = "6px 8px";

    const claveEdicionUnica = `${id}_${opc.id}`;
    if (idElementoEnEdicion === claveEdicionUnica) {
      item.style.backgroundColor = "#ffffff";
      item.style.color = "#000000";
      item.style.border = "2px dashed #000000";
      item.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 4px; padding: 2px 0;" onclick="event.stopPropagation();">
          <input type="text" aria-label="Editar nombre del elemento" class="edit-input-name" style="padding: 2px 4px; font-size: 11px; font-weight: bold; border: 1.5px solid #000; width: 100%; box-sizing: border-box;">
          ${
            esTarjetaTurnos
              ? `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px;">
                  <input type="time" aria-label="Editar hora de inicio" class="edit-input-inicio" value="${escapeHtml(opc.horaInicio || "00:00")}" style="padding: 1px 2px; font-size: 10px; font-weight: bold; border: 1.5px solid #000;">
                  <input type="time" aria-label="Editar hora de fin" class="edit-input-fin" value="${escapeHtml(opc.horaFin || "00:00")}" style="padding: 1px 2px; font-size: 10px; font-weight: bold; border: 1.5px solid #000;">
                </div>
                <input type="number" min="0" step="0.01" aria-label="Editar cantidad de horas" class="edit-input-horas" value="${escapeHtml(opc.totalHoras || 0)}" style="padding: 2px 4px; font-size: 10px; font-weight: bold; border: 1.5px solid #000; width: 100%; box-sizing: border-box;">`
              : ""
          }
          <div class="error-msg-edit" style="display:none; color:#cc0000; font-size:10px; font-weight:bold; margin-top:2px;">⚠️ Nombre duplicado</div>
          <div style="display: flex; flex-direction: column; gap: 4px; margin-top: 4px; border-top: 1px dashed #ccc; padding-top: 4px;">
            <div style="display:flex; align-items:center; justify-content:space-between;">
              <div class="color-presets-wrapper">
                <div class="color-box-preset" data-color="#a3e635" style="background-color: #a3e635;"></div>
                <div class="color-box-preset" data-color="#f472b6" style="background-color: #f472b6;"></div>
                <div class="color-box-preset" data-color="#38bdf8" style="background-color: #38bdf8;"></div>
              </div>
              <input type="color" aria-label="Editar color del elemento" class="edit-input-color" value="${escapeHtml(opc.color || "#a3e635")}" style="width: 20px; height: 16px; border: 1px solid #000; padding: 0; cursor: pointer;">
            </div>
            <div style="display: flex; justify-content: space-between; gap: 8px; margin-top: 4px;">
              <button type="button" class="btn-delete-item-edit" style="background:#ffcccc; border: 1.5px solid #cc0000; color:#cc0000; font-size: 9px; font-weight: bold; padding: 1px 6px; cursor: pointer;">Eliminar</button>
              <div style="display:flex; gap: 4px;">
                <button type="button" class="btn-cancel-edit-item" style="background:#e2e8f0; border: 1.5px solid #000; font-size: 9px; font-weight: bold; padding: 1px 6px; cursor: pointer;">SALIR</button>
                <button type="button" class="btn-save-edit-item" style="background:#ffff00; border: 1.5px solid #000; font-size: 9px; font-weight: bold; padding: 1px 6px; cursor: pointer; box-shadow: 1px 1px 0px #000;">OK</button>
              </div>
            </div>
          </div>
        </div>
      `;

      const editNameInput = item.querySelector(".edit-input-name");
      const editColorInput = item.querySelector(".edit-input-color");
      const errorEditDiv = item.querySelector(".error-msg-edit");
      const btnSaveEdit = item.querySelector(".btn-save-edit-item");
      const btnDeleteEdit = item.querySelector(".btn-delete-item-edit");

      editNameInput.value = opc.valor;

      item.querySelectorAll(".color-box-preset").forEach((box) => {
        box.onclick = () => {
          editColorInput.value = box.getAttribute("data-color");
        };
      });

      item.querySelector(".btn-cancel-edit-item").onclick = (e) => {
        e.stopPropagation();
        idElementoEnEdicion = null;
        renderCurrentModel();
      };

      btnDeleteEdit.onclick = async (e) => {
        e.stopPropagation();
        const confirmed = await showConfirm(
          "¿Seguro que deseas eliminar este elemento?",
          "⚠️ ELIMINAR ELEMENTO"
        );
        if (!confirmed) return;

        try {
          btnDeleteEdit.disabled = true;
          if (idElementoEnEdicion === claveEdicionUnica) {
            idElementoEnEdicion = null;
          }
          await deleteCategoryOption(id, opc.id);
        } catch (err) {
          await showAlert(err?.message || "Error al eliminar el elemento.", "❌ ERROR");
        } finally {
          btnDeleteEdit.disabled = false;
        }
      };

      btnSaveEdit.onclick = async (e) => {
        e.stopPropagation();
        const nuevoNombre = editNameInput.value.trim();
        if (!nuevoNombre) return;

        if (hasDuplicateOptionName(opcionesActuales, nuevoNombre, opc.id)) {
          if (errorEditDiv) errorEditDiv.style.display = "block";
          editNameInput.style.border = "1.5px solid #cc0000";
          return;
        }

        const datosActualizados = {
          ...opc,
          valor: nuevoNombre,
          color: editColorInput.value
        };

        if (esTarjetaTurnos) {
          datosActualizados.horaInicio =
            item.querySelector(".edit-input-inicio")?.value || "00:00";
          datosActualizados.horaFin =
            item.querySelector(".edit-input-fin")?.value || "00:00";
          datosActualizados.totalHoras =
            parseFloat(item.querySelector(".edit-input-horas")?.value) || 0;
        }

        try {
          btnSaveEdit.disabled = true;
          idElementoEnEdicion = null;
          await saveEditedCategoryOption(id, opc.id, datosActualizados);
        } catch (err) {
          await showAlert(err?.message || "Error al guardar cambios.", "❌ ERROR");
        } finally {
          btnSaveEdit.disabled = false;
        }
      };
    } else {
      const bgColor = opc.color || "#a3e635";
      item.style.backgroundColor = bgColor;
      item.style.color = getOptionTextColor(bgColor);

      const detallesHorario =
        esTarjetaTurnos && opc.horaInicio
          ? `<div style="font-size: 9px; opacity: 0.85; font-weight: normal; margin-top: 1px;">🕒 ${escapeHtml(opc.horaInicio)} a ${escapeHtml(opc.horaFin)} (${escapeHtml(opc.totalHoras)}h)</div>`
          : "";

      item.innerHTML = `
        <div class="clickable-content" style="display: flex; justify-content: space-between; width: 100%; align-items: center; cursor: pointer;" title="Haz clic para modificar">
          <div style="display: flex; flex-direction: column; width: 100%; overflow: hidden;">
            <span class="element-text-content" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: bold; font-size: 11px;"></span>
            ${detallesHorario}
          </div>
        </div>
      `;
      item.querySelector(".element-text-content").textContent = opc.valor;
      item.querySelector(".clickable-content").onclick = () => {
        idElementoEnEdicion = claveEdicionUnica;
        renderCurrentModel();
      };
    }

    listContainer.appendChild(item);
  });

  const footerActions = card.querySelector(".control-footer-row");
  const trigger = card.querySelector(".add-element-trigger");
  const form = card.querySelector(".inline-form-add");
  const btnCancel = card.querySelector(".btn-cancel-element");
  const btnSave = card.querySelector(".btn-save-element");
  const inputName = card.querySelector(".input-element-name");
  const inputColor = card.querySelector(".input-element-color");
  const errorAddDiv = card.querySelector(".error-msg-add");

  trigger.onclick = () => {
    form.style.display = "flex";
    footerActions.style.display = "none";
    inputName.focus();
  };

  btnCancel.onclick = () => {
    form.style.display = "none";
    footerActions.style.display = "flex";
    inputName.value = "";
    if (errorAddDiv) errorAddDiv.style.display = "none";
    inputName.style.border = "1.5px solid #000";
    inputName.style.backgroundColor = "#fff";
  };

  btnSave.onclick = async () => {
    const valorLimpio = inputName.value.trim();
    if (!valorLimpio) return;

    if (hasDuplicateOptionName(opcionesActuales, valorLimpio)) {
      inputName.style.border = "1.5px solid #cc0000";
      inputName.style.backgroundColor = "#fff0f0";
      if (errorAddDiv) errorAddDiv.style.display = "block";
      return;
    }

    inputName.style.border = "1.5px solid #000";
    inputName.style.backgroundColor = "#fff";
    if (errorAddDiv) errorAddDiv.style.display = "none";

    try {
      btnSave.disabled = true;
      await addCategoryOption(id, {
        name: valorLimpio,
        color: inputColor.value,
        horaInicio: card.querySelector(".input-turno-inicio")?.value || "00:00",
        horaFin: card.querySelector(".input-turno-fin")?.value || "00:00",
        totalHoras: parseFloat(card.querySelector(".input-turno-horas")?.value) || 0
      });

      form.style.display = "none";
      footerActions.style.display = "flex";
      inputName.value = "";
    } catch (err) {
      await showAlert("Error al guardar: " + (err?.message || ""), "❌ ERROR");
    } finally {
      btnSave.disabled = false;
    }
  };

  if (esContarDinamico) {
    const chkMultiple = card.querySelector(".check-toggle-multiple");
    if (chkMultiple) {
      chkMultiple.onchange = async () => {
        try {
          chkMultiple.disabled = true;
          await toggleCategoryMultiple(id, chkMultiple.checked);
        } catch (err) {
          await showAlert(err?.message || "No se pudo actualizar selección múltiple.", "❌ ERROR");
        } finally {
          chkMultiple.disabled = false;
        }
      };
    }

    const btnDeleteCard = card.querySelector(".btn-delete-card");
    btnDeleteCard.onclick = async () => {
      const confirmed = await showConfirm(
        "¿Seguro que quieres eliminar esta categoría?",
        "⚠️ ELIMINAR CATEGORÍA"
      );
      if (!confirmed) return;

      try {
        btnDeleteCard.style.pointerEvents = "none";
        await deleteCategoryById(id);
      } catch (err) {
        await showAlert(err?.message || "Error al eliminar la categoría.", "❌ ERROR");
      } finally {
        btnDeleteCard.style.pointerEvents = "auto";
      }
    };
  }

  return card;
}

function crearTarjetaFormulaDOM(id, dataFormula, opcionesDisponibles) {
  const card = document.createElement("div");
  card.className = "card";
  card.style.borderColor = "#605ca8";

  const subElementosAsociados = dataFormula.componentes || [];
  const estaAbierta = idFormulaEnEdicion === id;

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
      pieceContainer.textContent = metaInfo ? metaInfo.nombre : itemPieza.variableId;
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
    idFormulaEnEdicion = id;
    renderCurrentModel();
  };

  card.querySelector(".btn-cerrar-editor-formula").onclick = () => {
    idFormulaEnEdicion = null;
    renderCurrentModel();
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
      if (idFormulaEnEdicion === id) {
        idFormulaEnEdicion = null;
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

function bindCreatorsEvents() {
  const btnAddContar = document.getElementById("btn-add-categoria-contar");
  const inputContar = document.getElementById("new-title-contar");

  if (btnAddContar && inputContar) {
    btnAddContar.onclick = async () => {
      const nombreLimpio = inputContar.value.trim();
      if (!nombreLimpio) return;

      try {
        btnAddContar.disabled = true;
        await createCountCategory(nombreLimpio);
        inputContar.value = "";
      } catch (err) {
        await showAlert("Error: " + (err?.message || ""), "❌ ERROR");
      } finally {
        btnAddContar.disabled = false;
      }
    };
  }

  const btnAddFormula = document.getElementById("btn-add-formula");
  const inputFormula = document.getElementById("new-title-formula");

  if (btnAddFormula && inputFormula) {
    btnAddFormula.onclick = async () => {
      const nombreLimpio = inputFormula.value.trim();
      if (!nombreLimpio) return;

      try {
        btnAddFormula.disabled = true;
        await createFormulaCategory(nombreLimpio);
        inputFormula.value = "";
      } catch (err) {
        await showAlert("Error: " + (err?.message || ""), "❌ ERROR");
      } finally {
        btnAddFormula.disabled = false;
      }
    };
  }
}

export function initCategoriesUI(uid = null) {
  const hasColumns =
    document.getElementById("lista-cantidad") ||
    document.getElementById("lista-contar") ||
    document.getElementById("lista-formulas");

  if (!hasColumns) {
    return () => {};
  }

  bindCreatorsEvents();

  if (unsubscribeCategories) {
    unsubscribeCategories();
    unsubscribeCategories = null;
  }

  unsubscribeCategories = watchCategories(
    (model) => {
      currentModel = model;
      renderCurrentModel();
    },
    async (err) => {
      await showAlert(err?.message || "Error al escuchar categorías.", "❌ ERROR");
    },
    uid
  );

  return () => {
    if (unsubscribeCategories) {
      unsubscribeCategories();
      unsubscribeCategories = null;
    }
  };
}
