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
let periodoSnapshotActual = null;
let cargaEnCurso = false;
let cerrandoNomina = false;
let cargaToken = 0;
let listenersBound = false;

const PERIOD_KEY_PATTERN = /^\d{4}_(0[1-9]|1[0-2])$/;

function isValidPeriodKey(periodKey) {
  return PERIOD_KEY_PATTERN.test(String(periodKey || ""));
}

function syncControlState() {
  const busy = cargaEnCurso || cerrandoNomina;
  ["btn-mes-anterior", "btn-mes-siguiente", "btn-cerrar-nomina"].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) btn.disabled = busy;
  });
}

function setCargando(isLoading) {
  cargaEnCurso = Boolean(isLoading);
  syncControlState();
}

function setCerrando(isClosing) {
  cerrandoNomina = Boolean(isClosing);
  syncControlState();
}

function cloneSnapshot(snapshot) {
  const totales = snapshot?.totales || {};
  return {
    items: Array.isArray(snapshot?.items)
      ? snapshot.items.map((item) => ({ ...item }))
      : [],
    totales: {
      bruto: 0,
      deducciones: 0,
      neto: 0,
      ...totales
    }
  };
}

function toggleCloseButton(isClosed) {
  const btnCerrar = document.getElementById("btn-cerrar-nomina");
  if (btnCerrar) {
    btnCerrar.style.display = isClosed ? "none" : "block";
    btnCerrar.disabled = isClosed || cargaEnCurso || cerrandoNomina;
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

  const nextPeriod = String(periodKey || "");
  if (!isValidPeriodKey(nextPeriod)) {
    await showAlert("El periodo de nómina no es válido.", "❌ ERROR");
    return;
  }

  const uid = activeUid;
  const requestId = ++cargaToken;
  periodoActual = nextPeriod;
  periodoSnapshotActual = null;
  setCargando(true);

  const requestIsCurrent = () =>
    requestId === cargaToken &&
    activeUid === uid &&
    periodoActual === nextPeriod;

  try {
    const closedData = await getClosedPayroll(uid, nextPeriod);
    if (!requestIsCurrent()) return;

    if (closedData) {
      snapshotNominaActual = {
        items: closedData.items || [],
        totales: closedData.totales || { bruto: 0, deducciones: 0, neto: 0 }
      };
      renderPayrollTables(snapshotNominaActual, nextPeriod, true);
      periodoSnapshotActual = nextPeriod;
      toggleCloseButton(true);
      return;
    }

    const [anio, mes] = nextPeriod.split("_");
    const mesInt = parseInt(mes, 10);

    const { conceptos: rawConceptos, valoresTotales } = await getPayrollInputs(
      uid,
      nextPeriod
    );
    if (!requestIsCurrent()) return;

    const conceptos = sortPayrollConcepts(rawConceptos);

    const preciosResueltos = await Promise.all(
      conceptos.map((c) =>
        c.tipo_precio === "Variable"
          ? getVariablePriceForPeriod(uid, c.id, anio, mesInt)
          : getFixedPriceForPeriod(uid, c.id, `${anio}-${mes}-01`)
      )
    );
    if (!requestIsCurrent()) return;

    const nextSnapshot = calculatePayrollSnapshot({
      periodKey: nextPeriod,
      conceptos,
      valoresTotales,
      preciosResueltos
    });
    if (!requestIsCurrent()) return;

    snapshotNominaActual = nextSnapshot;
    renderPayrollTables(snapshotNominaActual, nextPeriod, false);
    periodoSnapshotActual = nextPeriod;
    toggleCloseButton(false);
  } catch (err) {
    if (!requestIsCurrent()) return;
    await showAlert(
      err?.message || "Error al calcular la nómina del periodo.",
      "❌ ERROR"
    );
  } finally {
    if (requestId === cargaToken) {
      setCargando(false);
    }
  }
}

async function handleClosePayroll() {
  if (!activeUid || cerrandoNomina) return;

  if (cargaEnCurso) {
    await showAlert(
      "Espera a que termine el cálculo de la nómina antes de cerrarla.",
      "⏳ CÁLCULO EN CURSO"
    );
    return;
  }

  const uid = activeUid;
  const periodoCierre = periodoActual;
  const snapshotCierre = cloneSnapshot(snapshotNominaActual);

  if (periodoSnapshotActual !== periodoCierre) {
    await showAlert(
      "La nómina de este periodo todavía no está calculada. Espera a que termine la carga.",
      "⚠️ NÓMINA NO DISPONIBLE"
    );
    return;
  }

  setCerrando(true);
  try {
    const periodoFormateado = periodoCierre.replace("_", "/");
    const confirmed = await showConfirm(
      `¿Cerrar nómina de ${periodoFormateado}? Los datos serán inmutables, aunque cambies datos en el calendario.`,
      "⚠️ CERRAR NÓMINA"
    );
    if (!confirmed) return;

    if (
      !activeUid ||
      activeUid !== uid ||
      cargaEnCurso ||
      periodoActual !== periodoCierre ||
      periodoSnapshotActual !== periodoCierre
    ) {
      await showAlert(
        "El periodo o los datos han cambiado. Vuelve a revisar la nómina antes de cerrarla.",
        "⚠️ CIERRE CANCELADO"
      );
      return;
    }

    await saveClosedPayroll(uid, periodoCierre, {
      ...snapshotCierre,
      fechaCierre: new Date().toISOString(),
      periodo: periodoCierre
    });

    if (periodoActual === periodoCierre && activeUid === uid) {
      await ejecutarMotorCalculo(periodoCierre);
    }
  } catch (err) {
    if (err?.code === "PAYROLL_ALREADY_CLOSED") {
      await showAlert(
        "La nómina de este periodo ya estaba cerrada. No se ha vuelto a guardar.",
        "⚠️ NÓMINA YA CERRADA"
      );
      if (periodoActual === periodoCierre && activeUid === uid) {
        await ejecutarMotorCalculo(periodoCierre);
      }
      return;
    }

    await showAlert(
      err?.message || "No se pudo cerrar la nómina.",
      "❌ ERROR"
    );
  } finally {
    setCerrando(false);
  }
}

function bindEvents() {
  if (listenersBound) return;
  listenersBound = true;

  const navegarPeriodo = (delta) => {
    if (cargaEnCurso || cerrandoNomina) return;
    void ejecutarMotorCalculo(shiftPeriodKey(periodoActual, delta));
  };

  document
    .getElementById("btn-mes-anterior")
    ?.addEventListener("click", () => navegarPeriodo(-1));

  document
    .getElementById("btn-mes-siguiente")
    ?.addEventListener("click", () => navegarPeriodo(1));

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
  periodoActual = getCurrentPeriodKey();
  cargaToken += 1;
  cargaEnCurso = false;
  cerrandoNomina = false;
  periodoSnapshotActual = null;
  snapshotNominaActual = {
    items: [],
    totales: { bruto: 0, deducciones: 0, neto: 0 }
  };

  bindEvents();
  syncControlState();
  void ejecutarMotorCalculo(periodoActual);

  return () => {
    activeUid = null;
    cargaToken += 1;
    cargaEnCurso = false;
    cerrandoNomina = false;
  };
}
