// js/features/precios/pricesUI.js
import { showConfirm, showAlert } from "../../shared/modalDialog.js";
import {
  getFixedConcepts,
  getVariableConcepts,
  sortFixedPriceDocs,
  buildVariableMatrix,
  parseNumericPrice
} from "./pricesService.js";
import {
  subscribeConceptsForPrices,
  subscribeFixedPrices,
  subscribeVariablePrices,
  createFixedPriceColumn,
  renameFixedPriceColumn,
  deleteFixedPriceColumn,
  saveFixedPriceValue,
  saveVariablePriceValue
} from "./pricesRepository.js";

const CURRENT_YEAR = String(new Date().getFullYear());

let activeUid = null;
let listaConceptos = [];
let fixedPriceDocs = [];
let variablePriceDocs = [];
let unsubConcepts = null;
let unsubFixed = null;
let unsubVariable = null;
let listenersBound = false;

function cleanupSubscriptions() {
  if (typeof unsubConcepts === "function") {
    unsubConcepts();
    unsubConcepts = null;
  }
  if (typeof unsubFixed === "function") {
    unsubFixed();
    unsubFixed = null;
  }
  if (typeof unsubVariable === "function") {
    unsubVariable();
    unsubVariable = null;
  }
}

export function renderPreciosFijos() {
  const tbody = document.getElementById("tbodyPrecioFijo");
  const theadRow = document.querySelector("#Tabla_PrecioFijo thead tr");
  if (!tbody || !theadRow) return;

  const sortedDocs = sortFixedPriceDocs(fixedPriceDocs);
  const conceptosFijos = getFixedConcepts(listaConceptos);

  theadRow.innerHTML = "";
  const thConcept = document.createElement("th");
  thConcept.textContent = "Concepto";
  theadRow.appendChild(thConcept);

  sortedDocs.forEach((docItem) => {
    const th = document.createElement("th");

    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.className = "input-fecha-columna";
    dateInput.dataset.oldId = docItem.id;
    dateInput.value = docItem.id;

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-eliminar-columna";
    delBtn.dataset.fecha = docItem.id;
    delBtn.textContent = "❌";

    th.append(dateInput, delBtn);
    theadRow.appendChild(th);
  });

  tbody.innerHTML = "";
  conceptosFijos.forEach((concepto) => {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    tdName.textContent = concepto.concepto || "";
    tr.appendChild(tdName);

    sortedDocs.forEach((docItem) => {
      const td = document.createElement("td");
      const val = docItem.data?.valores?.[concepto.id] ?? 0;

      const input = document.createElement("input");
      input.type = "number";
      input.step = "any";
      input.className = "input-valor-fijo";
      input.dataset.id = docItem.id;
      input.dataset.concepto = concepto.id;
      input.value = String(val);

      td.appendChild(input);
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}

export function renderPreciosVariables() {
  const tbody = document.getElementById("tbodyPrecioVariable");
  if (!tbody) return;

  const conceptosVars = getVariableConcepts(listaConceptos);
  const dataMatriz = buildVariableMatrix(variablePriceDocs);

  tbody.innerHTML = "";

  conceptosVars.forEach((concepto) => {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    tdName.textContent = concepto.concepto || "";
    tr.appendChild(tdName);

    const meses = dataMatriz[concepto.id] || {};
    for (let m = 1; m <= 12; m++) {
      const monthKey = `m${m}`;
      const td = document.createElement("td");

      const input = document.createElement("input");
      input.type = "number";
      input.step = "any";
      input.className = "input-matriz-var";
      input.dataset.idConcepto = concepto.id;
      input.dataset.mes = monthKey;
      input.value = String(meses[monthKey] ?? 0);

      td.appendChild(input);
      tr.appendChild(td);
    }

    tbody.appendChild(tr);
  });
}

async function handleChangeEvent(e) {
  if (!activeUid) return;
  const target = e.target;
  if (!(target instanceof HTMLElement)) return;

  try {
    if (target.classList.contains("input-fecha-columna")) {
      const oldId = target.dataset.oldId;
      const newId = target.value;
      if (!oldId || !newId || oldId === newId) return;

      const docOld = fixedPriceDocs.find((d) => d.id === oldId);
      if (docOld) {
        await renameFixedPriceColumn(activeUid, oldId, newId, docOld.data);
      }
      return;
    }

    if (target.classList.contains("input-valor-fijo")) {
      const dateId = target.dataset.id;
      const conceptoId = target.dataset.concepto;
      if (!dateId || !conceptoId) return;
      const numericValue = parseNumericPrice(target.value);
      await saveFixedPriceValue(activeUid, dateId, conceptoId, numericValue);
      return;
    }

    if (target.classList.contains("input-matriz-var")) {
      const idConcepto = target.dataset.idConcepto;
      const monthKey = target.dataset.mes;
      if (!idConcepto || !monthKey) return;
      const numericValue = parseNumericPrice(target.value);
      const docId = `${idConcepto}_${CURRENT_YEAR}`;
      await saveVariablePriceValue(
        activeUid,
        docId,
        idConcepto,
        monthKey,
        numericValue
      );
    }
  } catch (err) {
    await showAlert(
      err?.message || "No se pudo guardar el cambio de precio.",
      "❌ ERROR"
    );
  }
}

async function handleClickEvent(e) {
  if (!activeUid) return;
  const target = e.target;
  if (!(target instanceof HTMLElement)) return;

  if (target.classList.contains("btn-eliminar-columna")) {
    const fechaId = target.dataset.fecha;
    if (!fechaId) return;

    const confirmed = await showConfirm(
      "¿Eliminar esta columna de precios fijos?",
      "⚠️ ELIMINAR COLUMNA"
    );
    if (!confirmed) return;

    try {
      await deleteFixedPriceColumn(activeUid, fechaId);
    } catch (err) {
      await showAlert(
        err?.message || "No se pudo eliminar la columna de precios fijos.",
        "❌ ERROR"
      );
    }
  }
}

function bindEvents() {
  if (listenersBound) return;
  listenersBound = true;

  document.getElementById("btn-toggle-fijo")?.addEventListener("click", () => {
    document.getElementById("bloque-fijo")?.classList.toggle("hidden");
  });

  document.getElementById("btnAñadirFijo")?.addEventListener("click", async () => {
    if (!activeUid) return;
    const fechaDefault = new Date().toISOString().split("T")[0];
    try {
      await createFixedPriceColumn(activeUid, fechaDefault);
    } catch (err) {
      await showAlert(
        err?.message || "No se pudo añadir la columna de precios fijos.",
        "❌ ERROR"
      );
    }
  });

  document.addEventListener("change", handleChangeEvent);
  document.addEventListener("click", handleClickEvent);
}

export function initPricesUI(uid) {
  const hasPriceTables = Boolean(
    document.getElementById("tbodyPrecioFijo") ||
      document.getElementById("tbodyPrecioVariable")
  );
  if (!hasPriceTables || !uid) {
    return () => {};
  }

  cleanupSubscriptions();
  activeUid = uid;
  bindEvents();

  unsubConcepts = subscribeConceptsForPrices(
    uid,
    (concepts) => {
      listaConceptos = concepts;
      renderPreciosFijos();
      renderPreciosVariables();
    },
    async (err) => {
      await showAlert(
        err?.message || "Error al cargar los conceptos para precios.",
        "❌ ERROR"
      );
    }
  );

  unsubFixed = subscribeFixedPrices(
    uid,
    (docs) => {
      fixedPriceDocs = docs;
      renderPreciosFijos();
    },
    async (err) => {
      await showAlert(
        err?.message || "Error al cargar los precios fijos.",
        "❌ ERROR"
      );
    }
  );

  unsubVariable = subscribeVariablePrices(
    uid,
    (docs) => {
      variablePriceDocs = docs;
      renderPreciosVariables();
    },
    async (err) => {
      await showAlert(
        err?.message || "Error al cargar los precios variables.",
        "❌ ERROR"
      );
    }
  );

  return () => {
    cleanupSubscriptions();
    activeUid = null;
  };
}