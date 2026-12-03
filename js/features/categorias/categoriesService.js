// js/features/categorias/categoriesService.js
import { state, setState } from "../../core/state.js";
import { normalizeHex, getContrastingTextColor } from "../../shared/color.js";
import {
  CATEGORY_IDS,
  DEFAULT_SYSTEM_DOCS,
  subscribeCategoriesCollection,
  ensureSystemCategoryDoc,
  createNamedCategoryDoc,
  deleteCategoryDocument,
  updateCategoryMultipleSelection,
  appendCategoryOption,
  replaceCategoryOption,
  removeCategoryOption,
  updateFormulaComponents
} from "./categoriesRepository.js";

export { CATEGORY_IDS };

function resolveUid(explicitUid) {
  return explicitUid || state.usuarioActual?.uid || null;
}

export function slugifyName(name = "") {
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

export function getOptionTextColor(colorHex) {
  const normalized = normalizeHex(colorHex) || "#a3e635";
  return getContrastingTextColor(normalized);
}

export function isSystemFixedCategory(id) {
  return (
    id === CATEGORY_IDS.CONTAR_SISTEMA ||
    id === CATEGORY_IDS.CONTAR_TURNOS ||
    id === CATEGORY_IDS.CONTAR_TIPODIA ||
    id === CATEGORY_IDS.SUMAR_FIJA
  );
}

export function isDynamicCountCategory(id) {
  return typeof id === "string" && id.startsWith("C_") && !isSystemFixedCategory(id);
}

export function hasDuplicateOptionName(options = [], candidateName, excludeOptionId = null) {
  const target = String(candidateName || "").trim().toLowerCase();
  if (!target) return false;

  return options.some((opt) => {
    if (excludeOptionId && opt.id === excludeOptionId) return false;
    return String(opt.valor || "").trim().toLowerCase() === target;
  });
}

export function buildOptionPayload({
  categoryId,
  name,
  color,
  horaInicio = "00:00",
  horaFin = "00:00",
  totalHoras = 0
}) {
  const cleanName = String(name || "").trim();
  const normalizedColor = normalizeHex(color) || "#a3e635";
  const prefix = String(categoryId || "").substring(0, 2) || "C_";
  const baseSlug = slugifyName(cleanName) || "item";

  const option = {
    id: `${prefix}E_${baseSlug}`,
    valor: cleanName,
    color: normalizedColor
  };

  if (categoryId === CATEGORY_IDS.CONTAR_TURNOS) {
    option.horaInicio = horaInicio || "00:00";
    option.horaFin = horaFin || "00:00";
    option.totalHoras = Number.isFinite(Number(totalHoras)) ? Number(totalHoras) : 0;
  }

  return option;
}

export function buildFormulaPiece({ signo, esNumeroFijo, valorFijo, variableId }) {
  const validSigns = ["+", "-", "*", "/"];
  if (!validSigns.includes(signo)) {
    throw new Error("Operador matemático no válido.");
  }

  if (esNumeroFijo) {
    const num = Number(valorFijo);
    if (!Number.isFinite(num)) {
      return null;
    }
    return {
      signo,
      esNumeroFijo: true,
      valorFijo: num
    };
  }

  if (!variableId) {
    return null;
  }

  return {
    signo,
    esNumeroFijo: false,
    variableId
  };
}

export function processCategoriesSnapshot(snapshot) {
  let existeTarjetaSumar = false;
  let existeContarSistema = false;
  let existeContarTurnos = false;
  let existeContarTipoDia = false;

  let dataTarjetaCantidad = null;
  const docsContar = [];
  const docsFormulas = [];
  const opcionesDisponiblesParaFormulas = [];

  snapshot.forEach((subDoc) => {
    const id = subDoc.id;
    const data = subDoc.data();
    if (!data) return;

    const idLower = id.toLowerCase();
    const esTarjetaSistemaGenerica =
      idLower === "sistema" ||
      idLower === "c_sistema" ||
      idLower === "predefinida" ||
      idLower === "c_predefinida";

    if (id === CATEGORY_IDS.SUMAR_FIJA) {
      existeTarjetaSumar = true;
      dataTarjetaCantidad = { id, data };
      (data.opciones || []).forEach((o) => {
        opcionesDisponiblesParaFormulas.push({
          id: o.id,
          nombre: `Cantidad → ${o.valor}`
        });
      });
    } else if (id.startsWith("C_") || esTarjetaSistemaGenerica) {
      if (id === CATEGORY_IDS.CONTAR_SISTEMA) existeContarSistema = true;
      if (id === CATEGORY_IDS.CONTAR_TURNOS) existeContarTurnos = true;
      if (id === CATEGORY_IDS.CONTAR_TIPODIA) existeContarTipoDia = true;

      docsContar.push({ id, data });
      (data.opciones || []).forEach((o) => {
        opcionesDisponiblesParaFormulas.push({
          id: o.id,
          nombre: `${data.nombre} → ${o.valor}`
        });
      });
    } else if (id.startsWith("F_")) {
      docsFormulas.push({ id, data });
    }
  });

  const missingSystemDocs = [];
  if (!existeTarjetaSumar) {
    missingSystemDocs.push({
      id: CATEGORY_IDS.SUMAR_FIJA,
      payload: DEFAULT_SYSTEM_DOCS[CATEGORY_IDS.SUMAR_FIJA]
    });
  }
  if (!existeContarSistema) {
    missingSystemDocs.push({
      id: CATEGORY_IDS.CONTAR_SISTEMA,
      payload: DEFAULT_SYSTEM_DOCS[CATEGORY_IDS.CONTAR_SISTEMA]
    });
  }
  if (!existeContarTurnos) {
    missingSystemDocs.push({
      id: CATEGORY_IDS.CONTAR_TURNOS,
      payload: DEFAULT_SYSTEM_DOCS[CATEGORY_IDS.CONTAR_TURNOS]
    });
  }
  if (!existeContarTipoDia) {
    missingSystemDocs.push({
      id: CATEGORY_IDS.CONTAR_TIPODIA,
      payload: DEFAULT_SYSTEM_DOCS[CATEGORY_IDS.CONTAR_TIPODIA]
    });
  }

  const priorities = {
    [CATEGORY_IDS.CONTAR_SISTEMA]: 1,
    [CATEGORY_IDS.CONTAR_TURNOS]: 2,
    [CATEGORY_IDS.CONTAR_TIPODIA]: 3
  };

  docsContar.sort((a, b) => {
    const prioA = priorities[a.id] || 99;
    const prioB = priorities[b.id] || 99;
    if (prioA !== prioB) return prioA - prioB;
    return (a.data.nombre || "").localeCompare(b.data.nombre || "");
  });

  docsFormulas.sort((a, b) =>
    (a.data.nombre || "").localeCompare(b.data.nombre || "")
  );

  const docsContarVisibles = docsContar.filter(
    (docItem) => docItem.id !== CATEGORY_IDS.CONTAR_SISTEMA
  );

  return {
    missingSystemDocs,
    dataTarjetaCantidad,
    docsContar,
    docsContarVisibles,
    docsFormulas,
    opcionesDisponiblesParaFormulas
  };
}

export function watchCategories(onModelChange, onError, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) return () => {};

  return subscribeCategoriesCollection(
    uid,
    async (snapshot) => {
      try {
        const model = processCategoriesSnapshot(snapshot);

        if (model.missingSystemDocs.length > 0) {
          for (const missing of model.missingSystemDocs) {
            await ensureSystemCategoryDoc(uid, missing.id, missing.payload);
          }
          return;
        }

        setState({
          categoriesConfig: {
            cantidad: model.dataTarjetaCantidad,
            contar: model.docsContar,
            formulas: model.docsFormulas,
            formulaOptions: model.opcionesDisponiblesParaFormulas
          }
        });

        onModelChange?.(model);
      } catch (err) {
        onError?.(err);
      }
    },
    (err) => onError?.(err)
  );
}

export async function createCountCategory(name, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");

  const cleanName = String(name || "").trim();
  if (!cleanName) return false;

  const slug = slugifyName(cleanName);
  await createNamedCategoryDoc(uid, `C_${slug}`, {
    nombre: cleanName,
    seleccionMultiple: false,
    opciones: []
  });
  return true;
}

export async function createFormulaCategory(name, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");

  const cleanName = String(name || "").trim();
  if (!cleanName) return false;

  const slug = slugifyName(cleanName);
  await createNamedCategoryDoc(uid, `F_E_${slug}`, {
    nombre: cleanName,
    componentes: []
  });
  return true;
}

export async function deleteCategoryById(categoriaId, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  await deleteCategoryDocument(uid, categoriaId);
}

export async function toggleCategoryMultiple(categoriaId, checked, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  await updateCategoryMultipleSelection(uid, categoriaId, checked);
}

export async function addCategoryOption(categoriaId, optionInput, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  const newOption = buildOptionPayload({ categoryId, ...optionInput });
  await appendCategoryOption(uid, categoriaId, newOption);
  return newOption;
}

export async function saveEditedCategoryOption(
  categoriaId,
  optionId,
  updatedOption,
  explicitUid = null
) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  const normalized = {
    ...updatedOption,
    color: normalizeHex(updatedOption.color) || "#a3e635"
  };
  await replaceCategoryOption(uid, categoriaId, optionId, normalized);
}

export async function deleteCategoryOption(categoriaId, optionId, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  await removeCategoryOption(uid, categoriaId, optionId);
}

export async function addFormulaPiece(formulaId, currentComponents, pieceInput, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  const piece = buildFormulaPiece(pieceInput);
  if (!piece) return false;
  await updateFormulaComponents(uid, formulaId, [...(currentComponents || []), piece]);
  return true;
}

export async function removeFormulaPiece(formulaId, currentComponents, index, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  const next = (currentComponents || []).filter((_, idx) => idx !== index);
  await updateFormulaComponents(uid, formulaId, next);
}