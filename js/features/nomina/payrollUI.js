// js/features/nomina/payrollUI.js
import { showConfirm, showAlert } from "../../shared/modalDialog.js";
import {
  getCurrentPeriodKey,
  shiftPeriodKey,
  sortPayrollConcepts,
  calculatePayrollSnapshot
} from "./payrollService.js";
import {
  getClosedPayroll,
  saveClosedPayroll,
  getPayrollInputs,
  getFixedPriceForPeriod,
  getVariablePriceForPeriod
} from "./payrollRepository.js";

let activeUid = null;
let periodoActual = getCurrentPeriodKey();
let snapshotNominaActual = { items: [], totales: { bruto: 0, deducciones: 0, neto: 0 } };
let listenersBound = false;

function toggleCloseButton(isClosed) {
  const btnCerrar = document.getElementById("btn-cerrar-nomina");
  if (btnCerrar) {
    btnCerrar.style.display = isClosed ? "none" : "block";
  }
}

function createStandardRow(item) {
  const tr = document.createElement("tr");

  const tdCod = document.createElement("td");
  tdCod.textContent = item.codigo || "--";

  const tdName = document.createElement("td");
  tdName.textContent = item.nombre || "";

  const tdCant = document.createElement("td");
  tdCant.textContent = Number(item.cantidad || 0).toFixed(1);

  const tdPrecio = document.createElement("td");
  tdPrecio.textContent = `${Number(item.precio || 0).toFixed(2)} €`;

  const tdSub = document.createElement("td");
  const strong = document.createElement("strong");
  strong.textContent = `${Number(item.subtotal || 0).toFixed(2)} €`;
  tdSub.appendChild(strong);

  tr.append(tdCod, tdName, tdCant, tdPrecio, tdSub);
  return tr;
}

function createBaseRow(item) {
  const tr = document.createElement("tr");

  const tdName = document.createElement("td");
  tdName.textContent = item.nombre || "";

  const tdSub = document.createElement("td");
  const strong = document.createElement("strong");
  strong.textContent = `${Number(item.subtotal || 0).toFixed(2)} €`;
  tdSub.appendChild(strong);

  tr.append(tdName, tdSub);
  return tr;
}

function appendEmptyRowIfNeeded(tbody, colSpan, message) {
  if (!tbody || tbody.children.length > 0) return;
  const tr = document.createElement("tr");
  const td = document.createElement("td");
  td.colSpan = colSpan;
  td.className = "no-data";
  td.textContent = message;
  tr.appendChild(td);
  tbody.appendChild(tr);
}

function renderPayrollTables(snapshot, periodKey, isClosed) {
  const tbodyDev = document.getElementById("tbody-devengos");
  const tbodyRet = document.getElementById("tbody-retenciones");
  const tbodyBase = document.getElementById("tbody-bases");

  if (tbodyDev) tbodyDev.innerHTML = "";
  if (tbodyRet) tbodyRet.innerHTML = "";
  if (tbodyBase) tbodyBase.innerHTML = "";

  (snapshot.items || []).forEach((item) => {
    if (item.clase === "retencion") {
      tbodyRet?.appendChild(createStandardRow(item));
    } else if (item.clase === "base") {
      tbodyBase?.appendChild(createBaseRow(item));
    } else {
      tbodyDev?.appendChild(createStandardRow(item));
    }
  });

  const bruto = Number(snapshot.totales?.bruto || 0);
  const deducciones = Number(snapshot.totales?.deducciones || 0);
  const neto = Number(snapshot.totales?.neto ?? bruto - deducciones);

  const elBruto = document.getElementById("txt-total-bruto");
  const elDed = document.getElementById("txt-total-deducciones");
  const elNeto = document.getElementById("txt-total-neto");
  const elTitulo = document.getElementById("titulo-mes-anio-nomina");

  if (elBruto) elBruto.textContent = `${bruto.toFixed(2)} €`;
  if (elDed) elDed.textContent = `${deducciones.toFixed(2)} €`;
  if (elNeto) elNeto.textContent = `${neto.toFixed(2)} €`;
  if (elTitulo) {
    const prefix = isClosed ? "PERIODO CERRADO" : "PERIODO";
    elTitulo.textContent = `${prefix}: ${periodKey.replace("_", "/")}`;
  }

  appendEmptyRowIfNeeded(
    tbodyDev,
    5,
    isClosed ? "Sin devengos registrados" : "Sin devengos en este periodo"
  );
  appendEmptyRowIfNeeded(
    tbodyRet,
    5,
    isClosed ? "Sin retenciones registradas" : "Sin retenciones en este periodo"
  );
  appendEmptyRowIfNeeded(
    tbodyBase,
    2,
    isClosed ? "Sin bases registradas" : "Sin bases de cotización"
  );
}

export async function ejecutarMotorCalculo(periodKey = periodoActual) {
  if (!activeUid) return;
  periodoActual = periodKey;

  try {
    const closedData = await getClosedPayroll(activeUid, periodKey);
    if (closedData) {
      snapshotNominaActual = {
        items: closedData.items || [],
        totales: closedData.totales || { bruto: 0, deducciones: 0, neto: 0 }
      };
      renderPayrollTables(snapshotNominaActual, periodKey, true);
      toggleCloseButton(true);
      return;
    }

    toggleCloseButton(false);
    const [anio, mes] = periodKey.split("_");
    const mesInt = parseInt(mes, 10);

    const { conceptos: rawConceptos, valoresTotales } = await getPayrollInputs(
      activeUid,
      periodKey
    );
    const conceptos = sortPayrollConcepts(rawConceptos);

    const preciosResueltos = await Promise.all(
      conceptos.map((c) =>
        c.tipo_precio === "Variable"
          ? getVariablePriceForPeriod(activeUid, c.id, anio, mesInt)
          : getFixedPriceForPeriod(activeUid, c.id, `${anio}-${mes}-01`)
      )
    );

    snapshotNominaActual = calculatePayrollSnapshot({
      periodKey,
      conceptos,
      valoresTotales,
      preciosResueltos
    });

    renderPayrollTables(snapshotNominaActual, periodKey, false);
  } catch (err) {
    await showAlert(
      err?.message || "Error al calcular la nómina del periodo.",
      "❌ ERROR"
    );
  }
}

async function handleClosePayroll() {
  if (!activeUid) return;
  const periodoFormateado = periodoActual.replace("_", "/");

  const confirmed = await showConfirm(
    `¿Cerrar nómina de ${periodoFormateado}? Los datos serán inmutables, aunque cambies datos en el calendario.`,
    "⚠️ CERRAR NÓMINA"
  );
  if (!confirmed) return;

  try {
    await saveClosedPayroll(activeUid, periodoActual, {
      ...snapshotNominaActual,
      fechaCierre: new Date().toISOString(),
      periodo: periodoActual
    });
    await ejecutarMotorCalculo(periodoActual);
  } catch (err) {
    await showAlert(
      err?.message || "No se pudo cerrar la nómina.",
      "❌ ERROR"
    );
  }
}

function bindEvents() {
  if (listenersBound) return;
  listenersBound = true;

  document.getElementById("btn-mes-anterior")?.addEventListener("click", () => {
    ejecutarMotorCalculo(shiftPeriodKey(periodoActual, -1));
  });

  document.getElementById("btn-mes-siguiente")?.addEventListener("click", () => {
    ejecutarMotorCalculo(shiftPeriodKey(periodoActual, 1));
  });

  document
    .getElementById("btn-cerrar-nomina")
    ?.addEventListener("click", handleClosePayroll);
}

export function initPayrollUI(uid) {
  const hasPayrollTable = Boolean(document.getElementById("tbody-devengos"));
  if (!hasPayrollTable || !uid) {
    return () => {};
  }

  activeUid = uid;
  bindEvents();
  ejecutarMotorCalculo(periodoActual);

  return () => {
    activeUid = null;
  };
}