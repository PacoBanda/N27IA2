// js/features/categorias/categoriesService.js
import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  getDocs,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";
import { state, setState } from "../../core/state.js";
import { normalizeHex, getContrastingTextColor } from "../../shared/color.js";
import {
  CATEGORY_IDS,
  DEFAULT_SYSTEM_DOCS,
  subscribeCategoriesCollection,
  ensureSystemCategoryDoc,
  deleteCategoryDocument,
  updateCategoryMultipleSelection,
  removeCategoryOption
} from "./categoriesRepository.js";

export { CATEGORY_IDS };

const RESERVED_COUNT_CATEGORY_IDS = new Set([
  CATEGORY_IDS.CONTAR_SISTEMA,
  CATEGORY_IDS.CONTAR_TURNOS,
  CATEGORY_IDS.CONTAR_TIPODIA,
  "C_predefinida"
]);

const RESERVED_CATEGORY_SLUGS = new Set([
  "sistema",
  "predefinida",
  "turnos",
  "tipodia",
  "lista_sistema",
  "lista_turnos",
  "lista_tipodia",
  "complementos_de_cantidad"
]);

const pendingCategoryCreations = new Set();
const pendingOptionSaves = new Set();
const attemptedSystemDocCreations = new Set();

function resolveUid(explicitUid) {
  return explicitUid || state.usuarioActual?.uid || null;
}

export function slugifyName(name = "") {
  return String(name)
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

function normalizeComparableLabel(label = "") {
  return String(label)
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function normalizeNonNegativeHours(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

function getKnownCategoryEntries(kind = "count") {
  const config = state.categoriesConfig;
  if (!config || Array.isArray(config)) return [];

  if (kind === "formula") {
    return Array.isArray(config.formulas) ? config.formulas : [];
  }

  return [
    ...(config.cantidad ? [config.cantidad] : []),
    ...(Array.isArray(config.contar) ? config.contar : [])
  ];
}

function getCategoriesCollectionRef(uid) {
  return collection(db, "usuarios", uid, "categorias");
}

function getCategoryDocRef(uid, categoriaId) {
  return doc(db, "usuarios", uid, "categorias", categoriaId);
}

function getCategoryOptionsFromDoc(snap) {
  return snap.exists() && Array.isArray(snap.data().opciones)
    ? snap.data().opciones
    : [];
}

function validateCategoryName(name) {
  const cleanName = String(name || "").trim();
  if (!cleanName) {
    throw new Error("El nombre de la categoría es obligatorio.");
  }

  const slug = slugifyName(cleanName);
  if (!slug) {
    throw new Error("El nombre debe contener al menos una letra o número.");
  }

  return { cleanName, slug };
}

function assertCountCategorySlugAllowed(slug) {
  const docId = `C_${slug}`;
  if (RESERVED_COUNT_CATEGORY_IDS.has(docId) || RESERVED_CATEGORY_SLUGS.has(slug)) {
    throw new Error("Ese nombre está reservado para una categoría del sistema.");
  }
}

function hasDuplicateCategoryInEntries(entries, { docId, slug, cleanName }) {
  const normalizedSlug = slugifyName(slug);
  const normalizedLabel = normalizeComparableLabel(cleanName);

  return (entries || []).some((entry) => {
    const existingId = String(entry?.id || "");
    const existingName = String(entry?.data?.nombre || "");
    const existingSlug = slugifyName(existingName);
    const existingLabel = normalizeComparableLabel(existingName);

    return (
      existingId === docId ||
      (normalizedSlug && existingSlug === normalizedSlug) ||
      (normalizedLabel && existingLabel === normalizedLabel)
    );
  });
}

function assertCategoryNameAvailable({ docId, slug, cleanName, kind }) {
  const entries = getKnownCategoryEntries(kind);
  if (hasDuplicateCategoryInEntries(entries, { docId, slug, cleanName })) {
    throw new Error("Ya existe una categoría con ese nombre.");
  }
}

async function createCategoryDocIfAbsent(uid, docId, payload, kind) {
  const docRef = getCategoryDocRef(uid, docId);
  const colRef = getCategoriesCollectionRef(uid);

  // Obtenemos los documentos actuales fuera/antes de la transacción para validar colisiones de nombre/slug
  const currentDocsSnap = await getDocs(colRef);
  const candidateEntries = [];
  currentDocsSnap.forEach((snapDoc) => {
    const id = snapDoc.id;
    const isFormula = id.startsWith("F_");
    if ((kind === "formula" && isFormula) || (kind === "count" && !isFormula)) {
      candidateEntries.push({ id, data: snapDoc.data() });
    }
  });

  if (
    hasDuplicateCategoryInEntries(candidateEntries, {
      docId,
      slug: payload.nombre,
      cleanName: payload.nombre
    })
  ) {
    throw new Error("Ya existe una categoría con ese nombre.");
  }

  await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(docRef);
    if (snap.exists()) {
      throw new Error("Ya existe una categoría con ese nombre.");
    }
    transaction.set(docRef, payload);
  });
}

function buildUniqueOptionId(categoryId, baseSlug, existingOptions = []) {
  const baseId = `${categoryId}_E_${baseSlug}`;
  const usedIds = new Set(
    (Array.isArray(existingOptions) ? existingOptions : [])
      .map((option) => String(option?.id || ""))
      .filter(Boolean)
  );

  let candidate = baseId;
  let counter = 2;
  while (usedIds.has(candidate)) {
    candidate = `${baseId}_${counter}`;
    counter += 1;
  }
  return candidate;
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
  totalHoras = 0,
  existingOptions = []
}) {
  const cleanCategoryId = String(categoryId || "").trim();
  if (!cleanCategoryId) {
    throw new Error("La categoría del elemento no es válida.");
  }

  const cleanName = String(name || "").trim();
  if (!cleanName) {
    throw new Error("El nombre del elemento es obligatorio.");
  }

  const baseSlug = slugifyName(cleanName);
  if (!baseSlug) {
    throw new Error("El nombre del elemento debe contener letras o números.");
  }

  const normalizedColor = normalizeHex(color) || "#a3e635";

  const option = {
    id: buildUniqueOptionId(cleanCategoryId, baseSlug, existingOptions),
    valor: cleanName,
    color: normalizedColor
  };

  if (cleanCategoryId === CATEGORY_IDS.CONTAR_TURNOS) {
    option.horaInicio = horaInicio || "00:00";
    option.horaFin = horaFin || "00:00";
    option.totalHoras = normalizeNonNegativeHours(totalHoras);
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

        // Limpiar del registro de intentos los IDs que ya existen en el snapshot
        const existingIds = new Set();
        snapshot.forEach((d) => existingIds.add(d.id));
        Array.from(attemptedSystemDocCreations).forEach((key) => {
          if (key.startsWith(`${uid}::`)) {
            const docId = key.split("::")[1];
            if (existingIds.has(docId)) {
              attemptedSystemDocCreations.delete(key);
            }
          }
        });

        const docsToCreateNow = model.missingSystemDocs.filter(
          (missing) => !attemptedSystemDocCreations.has(`${uid}::${missing.id}`)
        );

        if (docsToCreateNow.length > 0) {
          for (const missing of docsToCreateNow) {
            const attemptKey = `${uid}::${missing.id}`;
            attemptedSystemDocCreations.add(attemptKey);
            try {
              await ensureSystemCategoryDoc(uid, missing.id, missing.payload);
            } catch (err) {
              console.warn(`No se pudo inicializar documento del sistema ${missing.id}:`, err);
            }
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

  const { cleanName, slug } = validateCategoryName(name);
  assertCountCategorySlugAllowed(slug);

  const docId = `C_${slug}`;
  assertCategoryNameAvailable({ docId, slug, cleanName, kind: "count" });

  if (pendingCategoryCreations.has(docId)) {
    throw new Error("Ya se está creando una categoría con ese nombre.");
  }

  pendingCategoryCreations.add(docId);
  try {
    await createCategoryDocIfAbsent(
      uid,
      docId,
      {
        nombre: cleanName,
        seleccionMultiple: false,
        opciones: []
      },
      "count"
    );
    return true;
  } finally {
    pendingCategoryCreations.delete(docId);
  }
}

export async function createFormulaCategory(name, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");

  const { cleanName, slug } = validateCategoryName(name);

  const docId = `F_E_${slug}`;
  assertCategoryNameAvailable({ docId, slug, cleanName, kind: "formula" });

  if (pendingCategoryCreations.has(docId)) {
    throw new Error("Ya se está creando una categoría con ese nombre.");
  }

  pendingCategoryCreations.add(docId);
  try {
    await createCategoryDocIfAbsent(
      uid,
      docId,
      {
        nombre: cleanName,
        componentes: []
      },
      "formula"
    );
    return true;
  } finally {
    pendingCategoryCreations.delete(docId);
  }
}

export async function deleteCategoryById(categoriaId, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  if (isSystemFixedCategory(categoriaId) || RESERVED_COUNT_CATEGORY_IDS.has(categoriaId)) {
    throw new Error("No se puede eliminar una categoría del sistema.");
  }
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

  const cleanName = String(optionInput?.name || "").trim();
  const saveKey = `${categoriaId}::${cleanName.toLowerCase()}`;

  if (pendingOptionSaves.has(saveKey)) {
    throw new Error("Ya se está guardando ese elemento.");
  }

  pendingOptionSaves.add(saveKey);
  try {
    return await runTransaction(db, async (transaction) => {
      const docRef = getCategoryDocRef(uid, categoriaId);
      const snap = await transaction.get(docRef);
      if (!snap.exists()) {
        throw new Error("La categoría ya no existe.");
      }

      const currentOptions = getCategoryOptionsFromDoc(snap);
      if (hasDuplicateOptionName(currentOptions, cleanName)) {
        throw new Error("Ya existe un elemento con ese nombre en esta categoría.");
      }

      const newOption = buildOptionPayload({
        ...optionInput,
        categoryId: categoriaId,
        existingOptions: currentOptions
      });

      transaction.update(docRef, {
        opciones: [...currentOptions, newOption]
      });
      return newOption;
    });
  } finally {
    pendingOptionSaves.delete(saveKey);
  }
}

export async function saveEditedCategoryOption(
  categoriaId,
  optionId,
  updatedOption,
  explicitUid = null
) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");

  const cleanName = String(updatedOption?.valor || "").trim();
  if (!cleanName) {
    throw new Error("El nombre del elemento es obligatorio.");
  }
  if (!slugifyName(cleanName)) {
    throw new Error("El nombre del elemento debe contener letras o números.");
  }

  const normalized = {
    ...updatedOption,
    id: optionId,
    valor: cleanName,
    color: normalizeHex(updatedOption?.color) || "#a3e635"
  };

  if (categoriaId === CATEGORY_IDS.CONTAR_TURNOS && "totalHoras" in normalized) {
    normalized.totalHoras = normalizeNonNegativeHours(normalized.totalHoras);
  }

  await runTransaction(db, async (transaction) => {
    const docRef = getCategoryDocRef(uid, categoriaId);
    const snap = await transaction.get(docRef);
    if (!snap.exists()) {
      throw new Error("La categoría ya no existe.");
    }

    const currentOptions = getCategoryOptionsFromDoc(snap);
    if (!currentOptions.some((option) => option.id === optionId)) {
      throw new Error("El elemento ya no existe en esta categoría.");
    }
    if (hasDuplicateOptionName(currentOptions, cleanName, optionId)) {
      throw new Error("Ya existe un elemento con ese nombre en esta categoría.");
    }

    const nextOptions = currentOptions.map((option) =>
      option.id === optionId ? normalized : option
    );
    transaction.update(docRef, { opciones: nextOptions });
  });
}

export async function deleteCategoryOption(categoriaId, optionId, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  await removeCategoryOption(uid, categoriaId, optionId);
}

export async function addFormulaPiece(formulaId, _currentComponents, pieceInput, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  const piece = buildFormulaPiece(pieceInput);
  if (!piece) return false;

  await runTransaction(db, async (transaction) => {
    const docRef = getCategoryDocRef(uid, formulaId);
    const snap = await transaction.get(docRef);
    if (!snap.exists()) {
      throw new Error("La fórmula ya no existe.");
    }
    const existing = Array.isArray(snap.data().componentes) ? snap.data().componentes : [];
    transaction.update(docRef, { componentes: [...existing, piece] });
  });

  return true;
}

export async function removeFormulaPiece(formulaId, _currentComponents, index, explicitUid = null) {
  const uid = resolveUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");

  await runTransaction(db, async (transaction) => {
    const docRef = getCategoryDocRef(uid, formulaId);
    const snap = await transaction.get(docRef);
    if (!snap.exists()) {
      throw new Error("La fórmula ya no existe.");
    }
    const existing = Array.isArray(snap.data().componentes) ? snap.data().componentes : [];
    const next = existing.filter((_, idx) => idx !== index);
    transaction.update(docRef, { componentes: next });
  });
}