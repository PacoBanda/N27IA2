// js/features/categorias/categoriasTarjeta.js
// Qué hace este archivo: construye la tarjeta de una categoría de
// contar o de cantidad, con sus elementos de colores y sus
// formularios para añadir y editar. No escucha Firestore: la
// pantalla le pasa los datos y un contexto para repintar, y las
// acciones de guardar van al servicio de categorías.

import { showAlert, showConfirm } from "../../shared/modalDialog.js";
import { nombreVisible } from "../../shared/nombresVisibles.js";
import {
  CATEGORY_IDS,
  getOptionTextColor,
  isDynamicCountCategory,
  hasDuplicateOptionName,
  deleteCategoryById,
  toggleCategoryMultiple,
  addCategoryOption,
  saveEditedCategoryOption,
  deleteCategoryOption
} from "./categoriesService.js";

/**
 * Qué hace: escapa un texto para meterlo en HTML sin que rompa la
 *           página ni inyecte código.
 * Recibe: el texto.
 * Devuelve: el texto escapado.
 */
function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Qué hace: crea la tarjeta completa de una categoría: título, sus
 *           elementos con su color, editar un elemento al tocarlo,
 *           añadir uno nuevo, selección múltiple y eliminar la
 *           categoría si es del usuario.
 * Recibe: el identificador, los datos de la categoría y el contexto
 *         de la pantalla (qué elemento se edita y cómo repintar).
 * Devuelve: la tarjeta lista para meter en su columna.
 */
export function crearTarjetaCategoria(id, categoria, contexto) {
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
    nombreVisible(categoria.nombre) || "Sin Nombre";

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
    if (contexto.idElementoEnEdicion === claveEdicionUnica) {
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
        contexto.setIdElementoEnEdicion(null);
        contexto.repintar();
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
          if (contexto.idElementoEnEdicion === claveEdicionUnica) {
            contexto.setIdElementoEnEdicion(null);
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
          contexto.setIdElementoEnEdicion(null);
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
      item.querySelector(".element-text-content").textContent =
        nombreVisible(opc.valor);
      item.querySelector(".clickable-content").onclick = () => {
        contexto.setIdElementoEnEdicion(claveEdicionUnica);
        contexto.repintar();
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

