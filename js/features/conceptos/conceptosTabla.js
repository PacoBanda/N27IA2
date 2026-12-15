// js/features/conceptos/conceptosTabla.js
// Qué hace este archivo: pinta la tabla de conceptos y su fila de
// edición con pastillas. No escucha Firestore ni guarda: la pantalla
// le pasa los datos y un contexto con qué hacer al guardar, salir,
// editar o eliminar.

import {
  CLASS_OPTIONS,
  PRICE_TYPE_OPTIONS,
  PAYMENT_PERIOD_OPTIONS
} from "./conceptsService.js";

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
 * Qué hace: crea las pastillas de un grupo de opciones, marcando la
 *           que está elegida. El nombre se pone después, como texto,
 *           para que ningún nombre raro rompa el HTML.
 * Recibe: el campo, las opciones y el valor actual.
 * Devuelve: el HTML de las pastillas.
 */
function crearPastillasHtml(campo, opciones, valorActual) {
  return opciones
    .map((op) => {
      const activeClass = valorActual === op.id ? "active" : "";
      const catClass = escapeHtml(op.categoria || "");
      return `<button type="button" class="btn-pill-brutal ${activeClass} ${catClass}" data-campo="${escapeHtml(campo)}" data-val="${escapeHtml(op.id)}"></button>`;
    })
    .join("");
}


/**
 * Qué hace: pinta la fila de edición de un concepto: código, nombre
 *           y pastillas para clase, cantidad, precio y forma de pago,
 *           con Guardar y Salir. Solo una pastilla por grupo queda
 *           activa, como en Compose con una selección única.
 * Recibe: el cuerpo de la tabla, los datos del concepto y el
 *         contexto (variables y qué hacer al guardar o salir).
 * Devuelve: nada; deja la fila pintada y conectada.
 */
export function pintarFilaEdicion(tbody, data, contexto) {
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
          ${crearPastillasHtml("clase", CLASS_OPTIONS, data.clase)}
        </div>
      </td>
      <td>
        <div class="columna-vertical">
          ${crearPastillasHtml("variable_cantidad", contexto.variables, data.variable_cantidad)}
        </div>
      </td>
      <td>
        <div class="columna-vertical">
          ${crearPastillasHtml("tipo_precio", PRICE_TYPE_OPTIONS, data.tipo_precio)}
        </div>
      </td>
      <td>
        <div class="columna-vertical">
          ${crearPastillasHtml("forma_pago", PAYMENT_PERIOD_OPTIONS, data.forma_pago)}
        </div>
      </td>
      <td class="contenedor-acciones-edicion">
        <div class="columna-vertical">
          <button type="button" id="btn-guardar-inline" class="btn-guardar-brutal" style="width: 100%;">Guardar</button>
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
  contexto.variables.forEach((o) =>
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
    ?.addEventListener("click", contexto.alGuardar);

  document
    .getElementById("btn-cancelar-inline")
    ?.addEventListener("click", contexto.alSalir);
}


/**
 * Qué hace: pinta la lista de conceptos: código, nombre tocable para
 *           editar, clase, variable de cantidad, tipo de precio,
 *           forma de pago y botón de eliminar.
 * Recibe: los conceptos, las variables y el contexto con qué hacer
 *         al tocar un concepto o su botón de eliminar.
 * Devuelve: nada; deja la tabla pintada.
 */
export function pintarListaConceptos(conceptos, variables, contexto) {
  const tbody = document.getElementById("tbody-conceptos");
  if (!tbody) return;

  tbody.innerHTML = "";

  if (conceptos.length === 0) {
    const emptyRow = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 7;
    td.style.textAlign = "center";
    td.textContent = "No hay conceptos.";
    emptyRow.appendChild(td);
    tbody.appendChild(emptyRow);
    return;
  }

  conceptos.forEach((c) => {
    const tr = document.createElement("tr");
    const v = variables.find((item) => item.id === c.variable_cantidad);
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
    tdConcepto.onclick = () => contexto.alEditar(c.id);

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
    btnDel.onclick = () => contexto.alEliminar(c.id, btnDel);
    tdAccion.appendChild(btnDel);

    tr.append(tdCod, tdConcepto, tdClase, tdCant, tdPrecio, tdPago, tdAccion);
    tbody.appendChild(tr);
  });
}

