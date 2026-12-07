// js/features/conceptos/conceptsUI.js
import { showConfirm, showAlert } from "../../shared/modalDialog.js";
import {
  CLASS_OPTIONS,
  PRICE_TYPE_OPTIONS,
  PAYMENT_PERIOD_OPTIONS,
  buildVariablesFromCategoryDocs,
  sortConcepts,
  createEmptyConcept,
  prepareConceptSave
} from "./conceptsService.js";
import {
  subscribeConceptVariables,
  subscribeConcepts,
  saveConceptDoc,
  deleteConceptDoc
} from "./conceptsRepository.js";

let activeUid = null;
let unsubscribeVars = null;
let unsubscribeConcepts = null;
let listenersBound = false;

const viewState = {
  variables: [],
  conceptos: [],
  modoEdicion: null // null | "NUEVO" | id_concepto
};

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function cleanupSubscriptions() {
  if (typeof unsubscribeVars === "function") {
    unsubscribeVars();
    unsubscribeVars = null;
  }
  if (typeof unsubscribeConcepts === "function") {
    unsubscribeConcepts();
    unsubscribeConcepts = null;
  }
}

function renderPillsHtml(campo, opciones, valorActual) {
  return opciones
    .map((op) => {
      const activeClass = valorActual === op.id ? "active" : "";
      const catClass = escapeHtml(op.categoria || "");
      return `<button type="button" class="btn-pill-brutal ${activeClass} ${catClass}" data-campo="${escapeHtml(campo)}" data-val="${escapeHtml(op.id)}"></button>`;
    })
    .join("");
}

function renderEditRow(tbody, data) {
  tbody.innerHTML = `
    <tr class="fila-edicion-activa">
      <td>
        <input type="text" id="input-concepto-codigo" aria-label="Código de empresa" class="input-brutal-style" style="width: 40px;">
      </td>
      <td>
        <input type="text" id="input-concepto-nombre" aria-label="Nombre del concepto" class="input-brutal-style" style="width: 100%; min-width: 150px;">
      </td>
      <td>
        <div class="columna-vertical">
          ${renderPillsHtml("clase", CLASS_OPTIONS, data.clase)}
        </div>
      </td>
      <td>
        <div class="columna-vertical">
          ${renderPillsHtml("variable_cantidad", viewState.variables, data.variable_cantidad)}
        </div>
      </td>
      <td>
        <div class="columna-vertical">
          ${renderPillsHtml("tipo_precio", PRICE_TYPE_OPTIONS, data.tipo_precio)}
        </div>
      </td>
      <td>
        <div class="columna-vertical">
          ${renderPillsHtml("forma_pago", PAYMENT_PERIOD_OPTIONS, data.forma_pago)}
        </div>
      </td>
      <td class="contenedor-acciones-edicion">
        <div class="columna-vertical">
          <button type="button" id="btn-guardar-inline" class="btn-guardar-brutal" style="width: 100%;">Save</button>
          <button type="button" id="btn-cancelar-inline" class="btn-cancelar-brutal" style="width: 100%;">Salir</button>
        </div>
      </td>
    </tr>
  `;

  const codeInput = document.getElementById("input-concepto-codigo");
  const nameInput = document.getElementById("input-concepto-nombre");
  if (codeInput) codeInput.value = data.codigo_empresa || "";
  if (nameInput) nameInput.value = data.concepto || "";

  const pillMap = new Map();
  CLASS_OPTIONS.forEach((o) => pillMap.set(`clase:${o.id}`, o.nombre));
  viewState.variables.forEach((o) =>
    pillMap.set(`variable_cantidad:${o.id}`, o.nombre)
  );
  PRICE_TYPE_OPTIONS.forEach((o) =>
    pillMap.set(`tipo_precio:${o.id}`, o.nombre)
  );
  PAYMENT_PERIOD_OPTIONS.forEach((o) =>
    pillMap.set(`forma_pago:${o.id}`, o.nombre)
  );

  tbody.querySelectorAll(".btn-pill-brutal").forEach((btn) => {
    const key = `${btn.dataset.campo}:${btn.dataset.val}`;
    btn.textContent = pillMap.get(key) || btn.dataset.val;
    btn.addEventListener("click", () => {
      const campo = btn.dataset.campo;
      tbody
        .querySelectorAll(`.btn-pill-brutal[data-campo="${campo}"]`)
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });

  document
    .getElementById("btn-guardar-inline")
    ?.addEventListener("click", handleSaveInline);

  document
    .getElementById("btn-cancelar-inline")
    ?.addEventListener("click", () => {
      viewState.modoEdicion = null;
      renderConceptsUI();
    });
}

async function handleSaveInline() {
  if (!activeUid) return;

  const tbody = document.getElementById("tbody-conceptos");
  if (!tbody) return;

  const editingId = viewState.modoEdicion;
  const isEditingExisting = editingId && editingId !== "NUEVO";
  if (isEditingExisting && !viewState.conceptos.some((c) => c.id === editingId)) {
    viewState.modoEdicion = null;
    renderConceptsUI();
    await showAlert(
      "El concepto que estabas editando ya no existe.",
      "⚠️ AVISO"
    );
    return;
  }

  const getPillValue = (campo) =>
    tbody.querySelector(`.btn-pill-brutal[data-campo="${campo}"].active`)
      ?.dataset.val || "";

  const btnGuardar = document.getElementById("btn-guardar-inline");
  const btnCancelar = document.getElementById("btn-cancelar-inline");

  const rawInput = {
    codigo_empresa: document.getElementById("input-concepto-codigo")?.value || "",
    concepto: document.getElementById("input-concepto-nombre")?.value || "",
    clase: getPillValue("clase"),
    variable_cantidad: getPillValue("variable_cantidad"),
    tipo_precio: getPillValue("tipo_precio"),
    forma_pago: getPillValue("forma_pago")
  };

  try {
    if (btnGuardar) btnGuardar.disabled = true;
    if (btnCancelar) btnCancelar.disabled = true;

    const { conceptId, payload } = prepareConceptSave(
      editingId,
      editingId,
      rawInput
    );
    await saveConceptDoc(activeUid, conceptId, payload);
    viewState.modoEdicion = null;
    renderConceptsUI();
  } catch (err) {
    await showAlert(
      err?.message || "Error guardando el concepto.",
      "⚠️ REVISAR DATOS"
    );
  } finally {
    if (btnGuardar) btnGuardar.disabled = false;
    if (btnCancelar) btnCancelar.disabled = false;
  }
}

async function handleDeleteConcept(conceptId, triggerButton = null) {
  if (!activeUid || !conceptId) return;

  const conceptObj = viewState.conceptos.find((c) => c.id === conceptId);
  const label = conceptObj?.concepto ? `"${conceptObj.concepto}"` : "este concepto";

  const confirmed = await showConfirm(
    `¿Seguro que deseas eliminar ${label}? Esta acción no se puede deshacer.`,
    "⚠️ ELIMINAR CONCEPTO"
  );
  if (!confirmed) return;

  try {
    if (triggerButton) triggerButton.disabled = true;
    await deleteConceptDoc(activeUid, conceptId);
  } catch (err) {
    await showAlert(
      err?.message || "Error eliminando el concepto.",
      "❌ ERROR"
    );
  } finally {
    if (triggerButton) triggerButton.disabled = false;
  }
}

function startEdit(conceptId = null) {
  const tbody = document.getElementById("tbody-conceptos");
  const tituloModulo = document.getElementById("titulo-modulo");
  if (!tbody || !tituloModulo) return;

  viewState.modoEdicion = conceptId || "NUEVO";
  tituloModulo.textContent = conceptId ? "Editando Concepto" : "Nuevo Concepto";

  const data = conceptId
    ? viewState.conceptos.find((c) => c.id === conceptId)
    : createEmptyConcept(viewState.variables[0]?.id || "");

  if (!data) {
    viewState.modoEdicion = null;
    renderConceptsUI();
    return;
  }

  renderEditRow(tbody, data);
}

export function renderConceptsUI() {
  const tbody = document.getElementById("tbody-conceptos");
  const tituloModulo = document.getElementById("titulo-modulo");
  if (!tbody || !tituloModulo) return;

  if (viewState.modoEdicion) return;

  tituloModulo.textContent = "Conceptos Nómina";
  tbody.innerHTML = "";

  if (viewState.conceptos.length === 0) {
    const emptyRow = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 7;
    td.style.textAlign = "center";
    td.textContent = "No hay conceptos.";
    emptyRow.appendChild(td);
    tbody.appendChild(emptyRow);
    return;
  }

  viewState.conceptos.forEach((c) => {
    const tr = document.createElement("tr");
    const v = viewState.variables.find((item) => item.id === c.variable_cantidad);
    const claseAbrev = c.clase ? String(c.clase).charAt(0).toUpperCase() : "";
    const claseLower = String(c.clase || "").toLowerCase();

    const tdCod = document.createElement("td");
    tdCod.className = "text-center";
    tdCod.textContent = c.codigo_empresa || "—";

    const tdConcepto = document.createElement("td");
    tdConcepto.className = "font-bold clickable-concept";
    tdConcepto.style.cursor = "pointer";
    tdConcepto.dataset.id = c.id;
    tdConcepto.textContent = c.concepto || "";
    tdConcepto.onclick = () => startEdit(c.id);

    const tdClase = document.createElement("td");
    if (claseAbrev) {
      const badge = document.createElement("span");
      badge.className = `badge-clase-view ${claseLower}`;
      badge.textContent = claseAbrev;
      tdClase.appendChild(badge);
    } else {
      tdClase.textContent = "—";
    }

    const tdCant = document.createElement("td");
    if (c.variable_cantidad) {
      const pill = document.createElement("span");
      pill.className = `pill-variable ${v?.categoria || ""}`;
      pill.textContent = v ? v.nombre : `(${c.variable_cantidad})`;
      tdCant.appendChild(pill);
    } else {
      tdCant.textContent = "—";
    }

    const tdPrecio = document.createElement("td");
    tdPrecio.textContent = c.tipo_precio === "Fijo" ? "F" : "V";

    const tdPago = document.createElement("td");
    tdPago.textContent = c.forma_pago || "";

    const tdAccion = document.createElement("td");
    tdAccion.className = "text-center";
    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.className = "btn-delete-link";
    btnDel.setAttribute("aria-label", `Eliminar ${c.concepto || "concepto"}`);
    btnDel.dataset.id = c.id;
    btnDel.textContent = "❌";
    btnDel.onclick = () => handleDeleteConcept(c.id, btnDel);
    tdAccion.appendChild(btnDel);

    tr.append(tdCod, tdConcepto, tdClase, tdCant, tdPrecio, tdPago, tdAccion);
    tbody.appendChild(tr);
  });
}

function bindStaticListeners() {
  if (listenersBound) return;
  listenersBound = true;

  const btnNuevo = document.getElementById("btn-nuevo-concepto");
  if (btnNuevo) {
    btnNuevo.addEventListener("click", () => startEdit(null));
  }
}

export function initConceptsUI(uid) {
  const hasTable = Boolean(document.getElementById("tbody-conceptos"));
  if (!hasTable || !uid) {
    return () => {};
  }

  cleanupSubscriptions();
  activeUid = uid;
  bindStaticListeners();

  unsubscribeVars = subscribeConceptVariables(
    uid,
    (catDocs) => {
      viewState.variables = buildVariablesFromCategoryDocs(catDocs);
      renderConceptsUI();
    },
    async (err) => {
      await showAlert(
        err?.message || "Error al cargar variables de categorías.",
        "❌ ERROR"
      );
    }
  );

  unsubscribeConcepts = subscribeConcepts(
    uid,
    (items) => {
      viewState.conceptos = sortConcepts(items);
      renderConceptsUI();
    },
    async (err) => {
      await showAlert(
        err?.message || "Error al cargar conceptos de nómina.",
        "❌ ERROR"
      );
    }
  );

  return () => {
    cleanupSubscriptions();
    activeUid = null;
  };
}
