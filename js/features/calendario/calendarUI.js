// js/features/calendario/calendarUI.js
import { showAlert } from "../../shared/modalDialog.js";
import { abrirEditorDia } from "./dayEditorUI.js";
import { renderizarTotales } from "./totalsUI.js";
import {
  formatMonthKey,
  subscribeCategories,
  subscribeMonthData,
  subscribeCalendarSlotsConfig,
  saveCalendarSlotsConfig
} from "./calendarRepository.js";

const DIAS_SEMANA = ["D", "L", "M", "X", "J", "V", "S"];
const ORDEN_SLOTS = ["slot_1", "slot_2", "slot_3"];

let activeUid = null;
let mapaSlotsConfig = {};
let datosMesActual = {};
let categoriesConfig = {};
let fechaActual = new Date();
let unsubscribeMonth = null;
let unsubscribeCategories = null;
let unsubscribeSlots = null;
let listenersBound = false;

function cleanupSubscriptions() {
  if (typeof unsubscribeMonth === "function") {
    unsubscribeMonth();
    unsubscribeMonth = null;
  }
  if (typeof unsubscribeCategories === "function") {
    unsubscribeCategories();
    unsubscribeCategories = null;
  }
  if (typeof unsubscribeSlots === "function") {
    unsubscribeSlots();
    unsubscribeSlots = null;
  }
}

function subscribeCurrentMonth() {
  if (!activeUid) return;
  if (typeof unsubscribeMonth === "function") {
    unsubscribeMonth();
    unsubscribeMonth = null;
  }

  const monthKey = formatMonthKey(fechaActual);
  unsubscribeMonth = subscribeMonthData(
    activeUid,
    monthKey,
    (data) => {
      datosMesActual = data || {};
      actualizarPantallaCompleta();
    },
    async (err) => {
      await showAlert(err?.message || "Error al cargar los datos del mes.", "❌ ERROR");
    }
  );
}

function cambiarMes(delta) {
  fechaActual = new Date(
    fechaActual.getFullYear(),
    fechaActual.getMonth() + delta,
    1
  );
  datosMesActual = {};
  subscribeCurrentMonth();
}

function abrirModalConfig() {
  const container = document.getElementById("config-slots-container");
  const modal = document.getElementById("modal-config");
  if (!container || !modal) return;

  container.innerHTML = "";

  ORDEN_SLOTS.forEach((slotKey, index) => {
    const row = document.createElement("div");
    row.style.marginBottom = "10px";

    const label = document.createElement("label");
    label.htmlFor = slotKey;
    label.textContent = `Slot ${index + 1}: `;

    const select = document.createElement("select");
    select.className = "slot-select";
    select.id = slotKey;

    const emptyOpt = document.createElement("option");
    emptyOpt.value = "";
    emptyOpt.textContent = "-- Vacío --";
    select.appendChild(emptyOpt);

    Object.keys(categoriesConfig || {}).forEach((catId) => {
      const esValida = catId.startsWith("C_") || catId === "S_complementos";
      if (!esValida) return;

      const opt = document.createElement("option");
      opt.value = catId;
      opt.textContent = categoriesConfig[catId]?.nombre || catId;
      if (mapaSlotsConfig[slotKey] === catId) {
        opt.selected = true;
      }
      select.appendChild(opt);
    });

    row.appendChild(label);
    row.appendChild(select);
    container.appendChild(row);
  });

  const notaWrapper = document.createElement("div");
  notaWrapper.style.marginTop = "20px";
  notaWrapper.style.borderTop = "1px solid #ccc";
  notaWrapper.style.paddingTop = "10px";

  const notaLabel = document.createElement("label");
  const notaCheckbox = document.createElement("input");
  notaCheckbox.type = "checkbox";
  notaCheckbox.id = "check-slot-nota";
  notaCheckbox.checked = mapaSlotsConfig.slot_nota === "true";

  notaLabel.appendChild(notaCheckbox);
  notaLabel.appendChild(document.createTextNode(" Mostrar columna de NOTAS"));
  notaWrapper.appendChild(notaLabel);
  container.appendChild(notaWrapper);

  modal.classList.remove("hidden");
}

async function guardarConfig() {
  if (!activeUid) return;

  const nuevoMapa = {};
  document.querySelectorAll(".slot-select").forEach((el) => {
    nuevoMapa[el.id] = el.value;
  });

  nuevoMapa.slot_nota = document.getElementById("check-slot-nota")?.checked
    ? "true"
    : "false";

  try {
    await saveCalendarSlotsConfig(activeUid, nuevoMapa);
    mapaSlotsConfig = nuevoMapa;
    document.getElementById("modal-config")?.classList.add("hidden");
    renderizarCalendarioCompleto();
  } catch (err) {
    await showAlert(
      err?.message || "No se pudo guardar la configuración de columnas.",
      "❌ ERROR"
    );
  }
}

function abrirModalNotaCompleta(numeroDia, fechaRef, textoNota) {
  const modal = document.getElementById("modal-nota-completa");
  const titleEl = document.getElementById("modal-nota-titulo");
  const bodyEl = document.getElementById("modal-nota-texto");
  if (!modal || !titleEl || !bodyEl) return;

  const mes = String(fechaRef.getMonth() + 1).padStart(2, "0");
  const ano = fechaRef.getFullYear();
  titleEl.textContent = `Nota del día ${String(numeroDia).padStart(2, "0")}/${mes}/${ano}`;
  bodyEl.textContent = textoNota || "Sin nota registrada.";
  modal.classList.remove("hidden");

  modal.onclick = (e) => {
    if (e.target === modal) {
      modal.classList.add("hidden");
    }
  };
}

function resolveSingleOptionId(rawValue) {
  if (Array.isArray(rawValue)) {
    return rawValue[0] || null;
  }
  return rawValue || null;
}

function buildSlotCell(slotKey, datosDia) {
  const col = document.createElement("div");
  col.className = "day-col";

  const catId = mapaSlotsConfig[slotKey];
  if (!catId || !datosDia[catId] || !categoriesConfig[catId]) {
    return col;
  }

  const valGuardado = datosDia[catId];
  const categoria = categoriesConfig[catId];

  if (catId.startsWith("S_")) {
    Object.entries(valGuardado)
      .filter(([, cant]) => Number(cant) > 0)
      .forEach(([id, cant]) => {
        const opc = (categoria.opciones || []).find((o) => o.id === id);
        if (!opc) return;
        const nombre = opc.valor || "";
        const truncado = nombre.length > 9 ? nombre.slice(0, 9) : nombre;
        const line = document.createElement("div");
        line.textContent = `${truncado} ${cant}`;
        col.appendChild(line);
      });
    return col;
  }

  const values = Array.isArray(valGuardado) ? valGuardado : [valGuardado];
  values.forEach((id) => {
    const nombre =
      (categoria.opciones || []).find((o) => o.id === id)?.valor ?? id;
    const line = document.createElement("div");
    line.textContent = String(nombre);
    col.appendChild(line);
  });

  return col;
}

export function renderizarCalendarioCompleto() {
  const listContainer = document.getElementById("calendar-grid");
  const title = document.getElementById("month-year-title");
  if (!listContainer || !title) return;

  const year = fechaActual.getFullYear();
  const month = fechaActual.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  title.textContent = `${fechaActual
    .toLocaleString("es-ES", { month: "long" })
    .toUpperCase()} ${year}`;
  listContainer.innerHTML = "";

  const mostrarNotas = mapaSlotsConfig.slot_nota === "true";

  for (let day = 1; day <= daysInMonth; day++) {
    const dateObj = new Date(year, month, day);
    const datosDia = datosMesActual[day] || {};

    const row = document.createElement("div");
    row.className = "day-row";

    const turnoId = resolveSingleOptionId(datosDia.C_turnos);
    const catTurnos = categoriesConfig["C_turnos"];
    if (turnoId && Array.isArray(catTurnos?.opciones)) {
      const opcionTurno = catTurnos.opciones.find((o) => o.id === turnoId);
      if (opcionTurno?.color) {
        row.style.setProperty("--color-turno", opcionTurno.color);
        row.classList.add("con-turno");
      }
    }

    const tipoId = resolveSingleOptionId(datosDia.C_tipodia);
    const catTipos = categoriesConfig["C_tipodia"];
    if (tipoId && Array.isArray(catTipos?.opciones)) {
      const opcionTipo = catTipos.opciones.find((o) => o.id === tipoId);
      if (opcionTipo?.color) {
        row.style.setProperty("--color-tipo", opcionTipo.color);
        row.classList.add("con-tipo");
      }
    }

    if (mostrarNotas) row.classList.add("show-notes");
    if (dateObj.getDay() === 6) row.classList.add("sabado");
    if (dateObj.getDay() === 0) row.classList.add("domingo");

    const dayLabel = document.createElement("div");
    dayLabel.className = "day-label";
    dayLabel.textContent = DIAS_SEMANA[dateObj.getDay()];

    const dayNum = document.createElement("div");
    dayNum.className = "day-num";
    dayNum.textContent = String(day);

    row.appendChild(dayLabel);
    row.appendChild(dayNum);

    ORDEN_SLOTS.forEach((slotKey) => {
      row.appendChild(buildSlotCell(slotKey, datosDia));
    });

    if (mostrarNotas) {
      const notaCol = document.createElement("div");
      notaCol.className = "day-col day-col-nota";
      notaCol.textContent = datosDia.comentario || "";
      if (datosDia.comentario) {
        notaCol.title = "Ver nota completa";
        notaCol.onclick = (e) => {
          e.stopPropagation();
          abrirModalNotaCompleta(day, fechaActual, datosDia.comentario);
        };
      }
      row.appendChild(notaCol);
    }

    row.onclick = () =>
      abrirEditorDia(
        day,
        fechaActual,
        datosMesActual,
        categoriesConfig,
        renderizarCalendarioCompleto
      );

    listContainer.appendChild(row);
  }
}

function actualizarPantallaCompleta() {
  renderizarCalendarioCompleto();
  renderizarTotales(datosMesActual, categoriesConfig, fechaActual);
}

function bindStaticControls() {
  if (listenersBound) return;
  listenersBound = true;

  const btnPrev = document.getElementById("btn-prev");
  const btnNext = document.getElementById("btn-next");
  const btnConfig = document.getElementById("btn-config-visual");
  const btnCerrarConfig = document.getElementById("btn-cerrar-config");
  const btnGuardarConfig = document.getElementById("btn-guardar-config");

  if (btnPrev) btnPrev.onclick = () => cambiarMes(-1);
  if (btnNext) btnNext.onclick = () => cambiarMes(1);
  if (btnConfig) btnConfig.onclick = abrirModalConfig;
  if (btnCerrarConfig) {
    btnCerrarConfig.onclick = () =>
      document.getElementById("modal-config")?.classList.add("hidden");
  }
  if (btnGuardarConfig) btnGuardarConfig.onclick = guardarConfig;
}

export function initCalendarUI(uid) {
  const hasCalendarGrid = Boolean(document.getElementById("calendar-grid"));
  if (!hasCalendarGrid || !uid) {
    return () => {};
  }

  cleanupSubscriptions();
  activeUid = uid;
  bindStaticControls();

  subscribeCurrentMonth();

  unsubscribeSlots = subscribeCalendarSlotsConfig(
    uid,
    (slotsData) => {
      mapaSlotsConfig = slotsData || {};
      actualizarPantallaCompleta();
    },
    async (err) => {
      await showAlert(
        err?.message || "Error al cargar la configuración de columnas.",
        "❌ ERROR"
      );
    }
  );

  unsubscribeCategories = subscribeCategories(
    uid,
    (catsMap) => {
      categoriesConfig = catsMap || {};
      actualizarPantallaCompleta();
    },
    async (err) => {
      await showAlert(err?.message || "Error al cargar las categorías.", "❌ ERROR");
    }
  );

  return () => {
    cleanupSubscriptions();
    activeUid = null;
  };
}
