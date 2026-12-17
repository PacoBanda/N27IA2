// js/features/conceptos/conceptosTabla.js
// Qué hace este archivo: pinta la tabla de conceptos y su fila de
// edición con pastillas. No escucha Firestore ni guarda: la pantalla
// le pasa los datos y un contexto con qué hacer al guardar, salir,
// editar o eliminar. Eliminar solo se ofrece al modificar un
// concepto que ya existe, nunca en la lista ni al crear uno nuevo.
// Los botones de la edición van debajo de la tabla, a todo el
// ancho, para no robar una columna lateral en el móvil.

import {
  CLASS_OPTIONS,
  PRICE_TYPE_OPTIONS,
  PAYMENT_PERIOD_OPTIONS
} from "./conceptsService.js";
import { nombreVisible } from "../../shared/nombresVisibles.js";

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
 * Qué hace: vacía el hueco de botones de edición que va debajo de
 *           la tabla, para que en la lista no quede ningún botón.
 * Recibe: nada; busca el hueco en la página.
 * Devuelve: nada.
 */
function limpiarBotonesEdicion() {
  const hueco = document.getElementById("acciones-edicion-concepto");
  if (hueco) hueco.innerHTML = "";
}

/**
 * Qué hace: pinta debajo de la tabla, a todo el ancho y en una
 *           fila, los botones grandes de la edición: Guardar y
 *           Salir siempre, y Eliminar solo si el concepto ya
 *           existe. Así la tabla no pierde una columna lateral
 *           en el móvil.
 * Recibe: el contexto (qué hacer al guardar, salir o eliminar;
 *         sin alEliminar no hay botón de eliminar).
 * Devuelve: nada; deja los botones pintados y conectados.
 */
function pintarBotonesEdicion(contexto) {
  const hueco = document.getElementById("acciones-edicion-concepto");
  if (!hueco) return;

  hueco.innerHTML = `
    <button type="button" id="btn-guardar-inline" class="btn-guardar-brutal">Guardar</button>
    <button type="button" id="btn-cancelar-inline" class="btn-cancelar-brutal">Salir</button>
    ${contexto.alEliminar ? '<button type="button" id="btn-eliminar-inline" class="btn-eliminar-brutal">Eliminar</button>' : ""}
  `;

  hueco
    .querySelector("#btn-guardar-inline")
    ?.addEventListener("click", contexto.alGuardar);

  hueco
    .querySelector("#btn-cancelar-inline")
    ?.addEventListener("click", contexto.alSalir);

  const btnEliminar = hueco.querySelector("#btn-eliminar-inline");
  if (btnEliminar && contexto.alEliminar) {
    btnEliminar.addEventListener("click", () =>
      contexto.alEliminar(btnEliminar)
    );
  }
}

/**
 * Qué hace: pinta la fila de edición de un concepto: código, nombre
 *           y pastillas para clase, cantidad, precio y forma de pago.
 *           Los botones van debajo de la tabla, no en una columna
 *           lateral. Solo una pastilla por grupo queda activa,
 *           como en Compose con una selección única.
 * Recibe: el cuerpo de la tabla, los datos del concepto y el
 *         contexto (variables y qué hacer al guardar, salir o
 *         eliminar; sin alEliminar no hay botón de eliminar).
 * Devuelve: nada; deja la fila y los botones pintados y conectados.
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
    </tr>
  `;

  pintarBotonesEdicion(contexto);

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
}


/**
 * Qué hace: pinta la lista de conceptos: código, nombre tocable para
 *           editar, clase, variable de cantidad, tipo de precio y
 *           forma de pago. Sin columna de eliminar: eso se hace
 *           dentro de la pantalla de modificar. También vacía los
 *           botones de edición de debajo de la tabla.
 * Recibe: los conceptos, las variables y el contexto con qué hacer
 *         al tocar un concepto.
 * Devuelve: nada; deja la tabla pintada.
 */
export function pintarListaConceptos(conceptos, variables, contexto) {
  const tbody = document.getElementById("tbody-conceptos");
  if (!tbody) return;

  limpiarBotonesEdicion();
  tbody.innerHTML = "";

  if (conceptos.length === 0) {
    const emptyRow = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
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
      pill.textContent = v ? v.nombre : nombreVisible(c.variable_cantidad);
      tdCant.appendChild(pill);
    } else {
      tdCant.textContent = "—";
    }

    const tdPrecio = document.createElement("td");
    tdPrecio.textContent = c.tipo_precio === "Fijo" ? "F" : "V";

    const tdPago = document.createElement("td");
    tdPago.textContent = c.forma_pago || "";

    tr.append(tdCod, tdConcepto, tdClase, tdCant, tdPrecio, tdPago);
    tbody.appendChild(tr);
  });
}

