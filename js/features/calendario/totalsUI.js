// js/features/calendario/totalsUI.js
import { normalizeHex, getContrastingTextColor } from "../../shared/color.js";
import { calcularTotales } from "./totalsService.js";

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderizarTotales(datosMesActual = {}, categoriesConfig = {}, fechaActual = new Date()) {
  const contenedorTotales = document.getElementById("totals-grid");
  if (!contenedorTotales) return;

  if (!categoriesConfig || Object.keys(categoriesConfig).length === 0) {
    contenedorTotales.innerHTML = `<p class="no-data-text">Configurando categorías...</p>`;
    return;
  }

  const totales = calcularTotales(datosMesActual, categoriesConfig, fechaActual);
  if (!totales) {
    contenedorTotales.innerHTML = `<p class="no-data-text">No hay datos.</p>`;
    return;
  }

  let html = "";

  Object.keys(categoriesConfig).forEach((catId) => {
    if (catId === "S_complementos" || catId === "C_sistema" || catId.startsWith("F_E_")) {
      return;
    }

    const cat = categoriesConfig[catId];
    if (!cat) return;

    let items = "";
    (cat.opciones || []).forEach((opc) => {
      const cantidad = totales[opc.id] || 0;
      if (cantidad > 0) {
        const badgeColor = normalizeHex(opc.color) || "#a3e635";
        items += `
          <div class="total-row-item">
            <span class="total-badge" style="background:${escapeHtml(badgeColor)}"></span>
            <span class="total-name">${escapeHtml(opc.valor)}:</span>
            <strong>${escapeHtml(String(cantidad))}</strong>
          </div>
        `;
      }
    });

    if (items) {
      html += `
        <div class="total-card-block">
          <h4>${escapeHtml(cat.nombre || catId)}</h4>
          ${items}
        </div>
      `;
    }
  });

  if (categoriesConfig["S_complementos"]) {
    let items = "";
    (categoriesConfig["S_complementos"].opciones || []).forEach((opc) => {
      const cantidad = totales[opc.id] || 0;
      if (cantidad > 0) {
        items += `
          <div class="total-row-item">
            <span class="total-name">${escapeHtml(opc.valor)}:</span>
            <strong>${escapeHtml(String(cantidad))}</strong>
          </div>
        `;
      }
    });

    if (items) {
      html += `
        <div class="total-card-block">
          <h4>Complementos</h4>
          ${items}
        </div>
      `;
    }
  }

  let fItems = "";
  Object.keys(categoriesConfig).forEach((catId) => {
    if (catId.startsWith("F_E_") && totales[catId] !== undefined) {
      const fConf = categoriesConfig[catId];
      fItems += `
        <div class="total-row-item">
          <span class="total-name">⚡ ${escapeHtml(fConf?.nombre || catId)}:</span>
          <strong>${escapeHtml(String(totales[catId]))}</strong>
        </div>
      `;
    }
  });

  if (fItems) {
    html += `
      <div class="total-card-block">
        <h4>🧮 Fórmulas</h4>
        ${fItems}
      </div>
    `;
  }

  contenedorTotales.innerHTML = html || `<p class="no-data-text">No hay datos.</p>`;
}

export function getChipTextColor(colorHex) {
  const normalized = normalizeHex(colorHex);
  if (!normalized) return "#000000";
  return getContrastingTextColor(normalized);
}