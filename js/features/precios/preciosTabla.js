// js/features/precios/preciosTabla.js
// Qué hace este archivo: pinta las dos tablas de precios, la de
// fijos por fecha de vigencia y la de variables por meses. No
// guarda nada: al cambiar una casilla, la pantalla lo escucha y
// guarda. Aquí solo se pinta lo que se recibe.

import {
  getFixedConcepts,
  getVariableConcepts,
  sortFixedPriceDocs,
  buildVariableMatrix,
  mesDeVigencia,
  etiquetaMesVigencia
} from "./pricesService.js";

/**
 * Qué hace: pinta la tabla de precios fijos: una fila por concepto
 *           y una columna por mes de vigencia, con su selector de
 *           mes y año y su botón de eliminar columna.
 * Recibe: los conceptos, las columnas y qué columnas están en
 *         operación (deshabilitadas mientras se mueven o borran).
 * Devuelve: nada; deja la tabla pintada.
 */
export function pintarPreciosFijos(listaConceptos, fixedPriceDocs, columnasEnOperacion) {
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
    dateInput.type = "month";
    dateInput.className = "input-fecha-columna";
    dateInput.setAttribute(
      "aria-label",
      `Mes de entrada en vigor: ${etiquetaMesVigencia(docItem.id)}`
    );
    dateInput.dataset.oldId = docItem.id;
    dateInput.value = mesDeVigencia(docItem.id) || "";
    dateInput.disabled = columnasEnOperacion.has(docItem.id);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-eliminar-columna";
    delBtn.setAttribute("aria-label", `Eliminar columna ${docItem.id}`);
    delBtn.dataset.fecha = docItem.id;
    delBtn.textContent = "❌";
    delBtn.disabled = columnasEnOperacion.has(docItem.id);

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
      input.min = "0";
      input.className = "input-valor-fijo";
      input.setAttribute(
        "aria-label",
        `Precio fijo ${concepto.concepto || concepto.id} (${etiquetaMesVigencia(docItem.id)})`
      );
      input.dataset.id = docItem.id;
      input.dataset.concepto = concepto.id;
      input.value = String(val);

      td.appendChild(input);
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}


/**
 * Qué hace: pinta la tabla de precios variables: una fila por
 *           concepto y una casilla por cada mes del año.
 * Recibe: los conceptos, los documentos de precios y el año.
 * Devuelve: nada; deja la tabla pintada.
 */
export function pintarPreciosVariables(listaConceptos, variablePriceDocs, activeYear) {
  const tbody = document.getElementById("tbodyPrecioVariable");
  if (!tbody) return;

  const conceptosVars = getVariableConcepts(listaConceptos);
  const dataMatriz = buildVariableMatrix(variablePriceDocs, activeYear);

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
      input.min = "0";
      input.className = "input-matriz-var";
      input.setAttribute(
        "aria-label",
        `Precio variable ${concepto.concepto || concepto.id} mes ${m} (${activeYear})`
      );
      input.dataset.idConcepto = concepto.id;
      input.dataset.mes = monthKey;
      input.value = String(meses[monthKey] ?? 0);

      td.appendChild(input);
      tr.appendChild(td);
    }

    tbody.appendChild(tr);
  });
}

