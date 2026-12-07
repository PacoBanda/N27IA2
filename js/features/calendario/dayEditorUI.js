// js/features/calendario/dayEditorUI.js
import { state } from "../../core/state.js";
import { showConfirm, showAlert } from "../../shared/modalDialog.js";
import { getChipTextColor } from "./totalsUI.js";
import { calcularTotales } from "./totalsService.js";
import {
  formatMonthKey,
  saveDayEntry,
  deleteDayEntry
} from "./calendarRepository.js";

function cloneData(data) {
  if (typeof structuredClone === "function") {
    return structuredClone(data);
  }
  return JSON.parse(JSON.stringify(data));
}

function buildOrderedDayPayload(rawPayload, categoriesConfig) {
  const ordered = {};

  Object.keys(categoriesConfig || {}).forEach((catId) => {
    if (rawPayload[catId] === undefined || rawPayload[catId] === null) return;

    if (
      catId === "S_complementos" &&
      typeof rawPayload.S_complementos === "object"
    ) {
      const sortedComplementos = {};
      const opcionesConfig = categoriesConfig.S_complementos?.opciones || [];

      opcionesConfig.forEach((opc) => {
        if (rawPayload.S_complementos[opc.id] !== undefined) {
          sortedComplementos[opc.id] = rawPayload.S_complementos[opc.id];
        }
      });

      if (Object.keys(sortedComplementos).length > 0) {
        ordered.S_complementos = sortedComplementos;
      }
    } else {
      ordered[catId] = rawPayload[catId];
    }
  });

  if (rawPayload.comentario && rawPayload.comentario.trim() !== "") {
    ordered.comentario = rawPayload.comentario.trim();
  }

  return ordered;
}

export function abrirEditorDia(
  numeroDia,
  fechaActual,
  datosMesActual,
  categoriesConfig,
  callbackGuardar
) {
  const datosDiaOriginales = cloneData(datosMesActual?.[numeroDia] || {});
  const payloadEdicionDia = cloneData(datosDiaOriginales);

  const modal = document.getElementById("modal-editor-dia");
  const containerInputs = document.getElementById("categories-inputs-container");
  const titleEl = document.getElementById("editor-date-title");
  const inputComentario = document.getElementById("input-comentario-dia");

  if (!modal || !containerInputs || !titleEl || !inputComentario) return;

  const ano = fechaActual.getFullYear();
  const mes = String(fechaActual.getMonth() + 1).padStart(2, "0");

  titleEl.textContent = `EDITAR DÍA: ${String(numeroDia).padStart(2, "0")}/${mes}/${ano}`;
  containerInputs.innerHTML = "";

  Object.keys(categoriesConfig || {}).forEach((catId) => {
    const esCategoriaValida =
      (catId.startsWith("C_") || catId === "S_complementos") &&
      catId !== "C_sistema";
    if (!esCategoriaValida) return;

    const categoria = categoriesConfig[catId];
    if (!categoria) return;

    const esMultiple =
      categoria.seleccionMultiple === true ||
      categoria.seleccionMultiple === "true";

    if (!esMultiple && Array.isArray(payloadEdicionDia[catId])) {
      payloadEdicionDia[catId] = payloadEdicionDia[catId][0] || null;
    }

    const grupoDiv = document.createElement("div");
    grupoDiv.className = "editor-category-block";

    const titleDiv = document.createElement("div");
    titleDiv.className = "editor-category-title";
    titleDiv.textContent = `${categoria.nombre || catId}:`;
    grupoDiv.appendChild(titleDiv);

    if (catId === "S_complementos") {
      const subGrid = document.createElement("div");
      subGrid.className = "inputs-cantidad-subgrid";

      (categoria.opciones || []).forEach((opc) => {
        const valorGuardado = payloadEdicionDia.S_complementos?.[opc.id] ?? "";
        const item = document.createElement("div");
        item.className = "cantidad-input-item";

        const labelSpan = document.createElement("span");
        labelSpan.textContent = `${opc.valor}:`;

        const inputNum = document.createElement("input");
        inputNum.type = "number";
        inputNum.step = "any";
        inputNum.className = "input-cantidad-value";
        inputNum.value = valorGuardado;

        inputNum.oninput = (e) => {
          if (!payloadEdicionDia.S_complementos) {
            payloadEdicionDia.S_complementos = {};
          }
          const val = parseFloat(e.target.value);

          if (Number.isNaN(val) || val <= 0) {
            delete payloadEdicionDia.S_complementos[opc.id];
            if (Object.keys(payloadEdicionDia.S_complementos).length === 0) {
              delete payloadEdicionDia.S_complementos;
            }
          } else {
            payloadEdicionDia.S_complementos[opc.id] = val;
          }
        };

        item.appendChild(labelSpan);
        item.appendChild(inputNum);
        subGrid.appendChild(item);
      });

      grupoDiv.appendChild(subGrid);
    } else {
      const contenedorChips = document.createElement("div");
      contenedorChips.className = "chips-container-block";

      const btnNinguno = document.createElement("button");
      btnNinguno.type = "button";
      btnNinguno.className = "chip-selection-btn";
      btnNinguno.textContent = "Ninguno";

      const noHay = esMultiple
        ? !payloadEdicionDia[catId] || payloadEdicionDia[catId].length === 0
        : !payloadEdicionDia[catId];

      if (noHay) btnNinguno.classList.add("activo");

      btnNinguno.onclick = () => {
        delete payloadEdicionDia[catId];
        contenedorChips.querySelectorAll(".chip-selection-btn").forEach((b) => {
          b.classList.remove("activo");
          b.style.backgroundColor = "";
          b.style.color = "";
        });
        btnNinguno.classList.add("activo");
      };

      contenedorChips.appendChild(btnNinguno);

      (categoria.opciones || []).forEach((opc) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip-selection-btn";
        btn.textContent = opc.valor;

        const activo = esMultiple
          ? Array.isArray(payloadEdicionDia[catId]) &&
            payloadEdicionDia[catId].includes(opc.id)
          : payloadEdicionDia[catId] === opc.id;

        if (activo) {
          btn.classList.add("activo");
          if (opc.color) {
            btn.style.setProperty("background-color", opc.color, "important");
            btn.style.setProperty(
              "color",
              getChipTextColor(opc.color),
              "important"
            );
          }
        }

        btn.onclick = () => {
          btnNinguno.classList.remove("activo");

          if (esMultiple) {
            if (!Array.isArray(payloadEdicionDia[catId])) {
              payloadEdicionDia[catId] = [];
            }
            const idx = payloadEdicionDia[catId].indexOf(opc.id);
            if (idx > -1) {
              payloadEdicionDia[catId].splice(idx, 1);
              if (payloadEdicionDia[catId].length === 0) {
                delete payloadEdicionDia[catId];
              }
              btn.classList.remove("activo");
              btn.style.backgroundColor = "";
              btn.style.color = "";
            } else {
              payloadEdicionDia[catId].push(opc.id);
              btn.classList.add("activo");
              if (opc.color) {
                btn.style.setProperty("background-color", opc.color, "important");
                btn.style.setProperty(
                  "color",
                  getChipTextColor(opc.color),
                  "important"
                );
              }
            }
          } else {
            payloadEdicionDia[catId] = opc.id;
            contenedorChips.querySelectorAll(".chip-selection-btn").forEach((b) => {
              b.classList.remove("activo");
              b.style.backgroundColor = "";
              b.style.color = "";
            });

            btn.classList.add("activo");
            if (opc.color) {
              btn.style.setProperty("background-color", opc.color, "important");
              btn.style.setProperty(
                "color",
                getChipTextColor(opc.color),
                "important"
              );
            }
          }
        };

        contenedorChips.appendChild(btn);
      });

      grupoDiv.appendChild(contenedorChips);
    }

    containerInputs.appendChild(grupoDiv);
  });

  inputComentario.value = payloadEdicionDia.comentario || "";
  modal.classList.remove("hidden");

  const btnGuardar = document.getElementById("btn-guardar-dia");
  const btnEliminar = document.getElementById("btn-eliminar-dia");
  const btnCerrar = document.getElementById("btn-cerrar-editor");

  btnGuardar.onclick = async () => {
    const uid = state.usuarioActual?.uid;
    if (!uid) {
      await showAlert("No hay una sesión de usuario activa.", "⚠️ SESIÓN");
      return;
    }

    try {
      btnGuardar.disabled = true;
      payloadEdicionDia.comentario = inputComentario.value || "";

      const payloadOrdenado = buildOrderedDayPayload(
        payloadEdicionDia,
        categoriesConfig
      );
      const tieneDatos = Object.keys(payloadOrdenado).length > 0;

      const copiaMes = cloneData(datosMesActual || {});
      if (tieneDatos) {
        copiaMes[numeroDia] = payloadOrdenado;
      } else {
        delete copiaMes[numeroDia];
      }

      const totalesActualizados =
        calcularTotales(copiaMes, categoriesConfig, fechaActual) || {};

      const monthKey = formatMonthKey(fechaActual);
      await saveDayEntry(
        uid,
        monthKey,
        numeroDia,
        tieneDatos ? payloadOrdenado : null,
        totalesActualizados,
        datosDiaOriginales
      );

      modal.classList.add("hidden");
      if (typeof callbackGuardar === "function") callbackGuardar();
    } catch (err) {
      await showAlert(err?.message || "Error al guardar el día.", "❌ ERROR");
    } finally {
      btnGuardar.disabled = false;
    }
  };

  btnEliminar.onclick = async () => {
    const uid = state.usuarioActual?.uid;
    if (!uid) {
      await showAlert("No hay una sesión de usuario activa.", "⚠️ SESIÓN");
      return;
    }

    const confirmado = await showConfirm(
      `¿Deseas eliminar todos los datos introducidos para el día ${numeroDia}?`,
      "⚠️ ELIMINAR DÍA"
    );
    if (!confirmado) return;

    try {
      btnEliminar.disabled = true;
      const copiaMes = cloneData(datosMesActual || {});
      delete copiaMes[numeroDia];
      delete copiaMes["valoresTotales"];

      const totalesActualizados =
        calcularTotales(copiaMes, categoriesConfig, fechaActual) || {};

      const monthKey = formatMonthKey(fechaActual);
      await deleteDayEntry(uid, monthKey, numeroDia, totalesActualizados);

      modal.classList.add("hidden");
      if (typeof callbackGuardar === "function") callbackGuardar();
    } catch (err) {
      await showAlert(err?.message || "Error al eliminar el día.", "❌ ERROR");
    } finally {
      btnEliminar.disabled = false;
    }
  };

  btnCerrar.onclick = () => modal.classList.add("hidden");
}