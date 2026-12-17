// js/features/categorias/categoriesService.js
// Qué hace este archivo: las acciones sobre las categorías con sus
// reglas: crear sin duplicar, añadir y editar opciones, piezas de
// fórmula y crear los documentos del sistema que falten. Los datos
// puros viven en categoriasDatos.js y la puerta sencilla a Firestore
// en categoriesRepository.js. Aquí se coordina con transacciones
// para que dos guardados a la vez no se pisen.

import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  getDocs,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";
import { state, setState } from "../../core/state.js";
import { normalizeHex } from "../../shared/color.js";
import {
  CATEGORY_IDS,
  slugifyName,
  normalizarHoras,
  validarNombreCategoria,
  comprobarNombreNoReservado,
  hayCategoriaDuplicada,
  isSystemFixedCategory,
  hasDuplicateOptionName,
  buildOptionPayload,
  buildFormulaPiece,
  processCategoriesSnapshot
} from "./categoriasDatos.js";
import {
  subscribeCategoriesCollection,
  ensureSystemCategoryDoc,
  deleteCategoryDocument,
  updateCategoryMultipleSelection,
  removeCategoryOption
} from "./categoriesRepository.js";

// Se reexporta lo que la pantalla ya pedía a este archivo, para que
// por fuera nada cambie aunque por dentro esté ordenado.
export { CATEGORY_IDS };
export {
  slugifyName,
  getOptionTextColor,
  isSystemFixedCategory,
  isDynamicCountCategory,
  hasDuplicateOptionName,
  buildOptionPayload,
  buildFormulaPiece,
  processCategoriesSnapshot
} from "./categoriasDatos.js";

// Candados para no crear dos veces lo mismo si el usuario toca dos
// veces seguidas mientras un guardado va en camino.
const creacionesEnCurso = new Set();
const opcionesGuardandose = new Set();
const sistemasIntentados = new Set();

/**
 * Qué hace: decide qué usuario manda: el que se pasa o el de la sesión.
 * Recibe: el usuario explícito, si lo hay.
 * Devuelve: el identificador del usuario, o null si no hay sesión.
 */
function resolverUid(explicitUid) {
  return explicitUid || state.usuarioActual?.uid || null;
}

/**
 * Qué hace: da las categorías ya conocidas de un tipo, según el
 *           estado guardado, para comprobar duplicados sin esperar
 *           a Firestore.
 * Recibe: el tipo, «count» para contar o «formula» para fórmulas.
 * Devuelve: la lista de categorías conocidas de ese tipo.
 */
function categoriasConocidas(kind = "count") {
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

/**
 * Qué hace: localiza la colección de categorías de un usuario.
 * Recibe: el usuario.
 * Devuelve: la referencia a la colección.
 */
function referenciaColeccion(uid) {
  return collection(db, "usuarios", uid, "categorias");
}

/**
 * Qué hace: localiza el documento de una categoría concreta.
 * Recibe: el usuario y la categoría.
 * Devuelve: la referencia al documento.
 */
function referenciaCategoria(uid, categoriaId) {
  return doc(db, "usuarios", uid, "categorias", categoriaId);
}

/**
 * Qué hace: saca las opciones guardadas en un documento.
 * Recibe: la foto del documento.
 * Devuelve: sus opciones, o lista vacía si no hay.
 */
function opcionesDelDocumento(snap) {
  return snap.exists() && Array.isArray(snap.data().opciones)
    ? snap.data().opciones
    : [];
}

/**
 * Qué hace: impide usar un nombre que ya tiene otra categoría
 *           conocida del mismo tipo.
 * Recibe: la candidata con su identificador, nombre y tipo.
 * Devuelve: nada; si está repetido, da error.
 */
function comprobarNombreLibre({ docId, slug, cleanName, kind }) {
  const entries = categoriasConocidas(kind);
  if (hayCategoriaDuplicada(entries, { docId, slug, cleanName })) {
    throw new Error("Ya existe una categoría con ese nombre.");
  }
}

/**
 * Qué hace: trae de Firestore las categorías del mismo tipo, para
 *           comprobar duplicados con datos frescos antes de crear.
 * Recibe: el usuario y el tipo.
 * Devuelve: las categorías existentes de ese tipo.
 */
async function categoriasExistentes(uid, kind) {
  const currentDocsSnap = await getDocs(referenciaColeccion(uid));
  const candidateEntries = [];
  currentDocsSnap.forEach((snapDoc) => {
    const id = snapDoc.id;
    const isFormula = id.startsWith("F_");
    if ((kind === "formula" && isFormula) || (kind === "count" && !isFormula)) {
      candidateEntries.push({ id, data: snapDoc.data() });
    }
  });
  return candidateEntries;
}

/**
 * Qué hace: crea una categoría solo si no existe ya otra con ese
 *           nombre o identificador. La comprobación final va en
 *           transacción, para que nadie se cuele entre medias.
 * Recibe: el usuario, el identificador, el contenido y el tipo.
 * Devuelve: una promesa que termina al crear. Si ya existía, da error.
 */
async function crearCategoriaSiNoExiste(uid, docId, payload, kind) {
  const candidateEntries = await categoriasExistentes(uid, kind);

  if (
    hayCategoriaDuplicada(candidateEntries, {
      docId,
      slug: payload.nombre,
      cleanName: payload.nombre
    })
  ) {
    throw new Error("Ya existe una categoría con ese nombre.");
  }

  const docRef = referenciaCategoria(uid, docId);
  await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(docRef);
    if (snap.exists()) {
      throw new Error("Ya existe una categoría con ese nombre.");
    }
    transaction.set(docRef, payload);
  });
}

/**
 * Qué hace: crea una categoría o fórmula con su candado, para que un
 *           doble toque no la cree dos veces.
 * Recibe: el usuario, el identificador, el contenido y el tipo.
 * Devuelve: true al crearla. Si ya se estaba creando, da error.
 */
async function crearConCandado(uid, docId, payload, kind) {
  if (creacionesEnCurso.has(docId)) {
    throw new Error("Ya se está creando una categoría con ese nombre.");
  }

  creacionesEnCurso.add(docId);
  try {
    await crearCategoriaSiNoExiste(uid, docId, payload, kind);
    return true;
  } finally {
    creacionesEnCurso.delete(docId);
  }
}

/**
 * Qué hace: olvida los intentos de crear documentos del sistema que
 *           ya existen, para poder reintentar si un día faltan.
 * Recibe: el usuario y la foto de la colección.
 * Devuelve: nada.
 */
function limpiarIntentosSistema(uid, snapshot) {
  const existingIds = new Set();
  snapshot.forEach((d) => existingIds.add(d.id));
  Array.from(sistemasIntentados).forEach((key) => {
    if (key.startsWith(`${uid}::`)) {
      const docId = key.split("::")[1];
      if (existingIds.has(docId)) {
        sistemasIntentados.delete(key);
      }
    }
  });
}

/**
 * Qué hace: crea los documentos del sistema que falten en la cuenta,
 *           una sola vez cada uno aunque la escucha se repita.
 * Recibe: el usuario y los documentos que faltan.
 * Devuelve: true si se creó alguno, para esperar a la siguiente foto.
 */
async function crearSistemasQueFaltan(uid, missingSystemDocs) {
  const docsToCreateNow = missingSystemDocs.filter(
    (missing) => !sistemasIntentados.has(`${uid}::${missing.id}`)
  );

  for (const missing of docsToCreateNow) {
    sistemasIntentados.add(`${uid}::${missing.id}`);
    try {
      await ensureSystemCategoryDoc(uid, missing.id, missing.payload);
    } catch (err) {
      console.warn(`No se pudo inicializar documento del sistema ${missing.id}:`, err);
    }
  }

  return docsToCreateNow.length > 0;
}

/**
 * Qué hace: escucha las categorías, crea los documentos del sistema
 *           que falten en una cuenta nueva y entrega el modelo listo
 *           para pintar, guardándolo también en el estado global.
 * Recibe: qué hacer con el modelo, qué hacer si falla y el usuario.
 * Devuelve: la función para dejar de escuchar.
 */
export function watchCategories(onModelChange, onError, explicitUid = null) {
  const uid = resolverUid(explicitUid);
  if (!uid) return () => {};

  return subscribeCategoriesCollection(
    uid,
    async (snapshot) => {
      try {
        const model = processCategoriesSnapshot(snapshot);
        limpiarIntentosSistema(uid, snapshot);

        if (await crearSistemasQueFaltan(uid, model.missingSystemDocs)) {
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

/**
 * Qué hace: crea una categoría de contar nueva, sin opciones y de
 *           selección única, comprobando nombre y duplicados.
 * Recibe: el nombre y el usuario si se pasa.
 * Devuelve: true al crearla.
 */
export async function createCountCategory(name, explicitUid = null) {
  const uid = resolverUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");

  const { cleanName, slug } = validarNombreCategoria(name);
  comprobarNombreNoReservado(slug);

  const docId = `C_${slug}`;
  comprobarNombreLibre({ docId, slug, cleanName, kind: "count" });

  return crearConCandado(
    uid,
    docId,
    { nombre: cleanName, seleccionMultiple: false, opciones: [] },
    "count"
  );
}

/**
 * Qué hace: crea una fórmula nueva sin piezas, comprobando nombre y
 *           duplicados entre las fórmulas.
 * Recibe: el nombre y el usuario si se pasa.
 * Devuelve: true al crearla.
 */
export async function createFormulaCategory(name, explicitUid = null) {
  const uid = resolverUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");

  const { cleanName, slug } = validarNombreCategoria(name);

  const docId = `F_E_${slug}`;
  comprobarNombreLibre({ docId, slug, cleanName, kind: "formula" });

  return crearConCandado(
    uid,
    docId,
    { nombre: cleanName, componentes: [] },
    "formula"
  );
}

/**
 * Qué hace: elimina una categoría o fórmula, nunca una del sistema.
 * Recibe: la categoría y el usuario si se pasa.
 * Devuelve: una promesa que termina al borrar.
 */
export async function deleteCategoryById(categoriaId, explicitUid = null) {
  const uid = resolverUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  if (isSystemFixedCategory(categoriaId) || categoriaId === "C_predefinida") {
    throw new Error("No se puede eliminar una categoría del sistema.");
  }
  await deleteCategoryDocument(uid, categoriaId);
}

/**
 * Qué hace: guarda si en una categoría se pueden elegir varias
 *           opciones a la vez.
 * Recibe: la categoría, si es múltiple y el usuario si se pasa.
 * Devuelve: una promesa que termina al guardar.
 */
export async function toggleCategoryMultiple(categoriaId, checked, explicitUid = null) {
  const uid = resolverUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  await updateCategoryMultipleSelection(uid, categoriaId, checked);
}

/**
 * Qué hace: añade una opción a una categoría en transacción,
 *           comprobando que no haya otra con el mismo nombre.
 * Recibe: la categoría, los datos de la opción y el usuario.
 * Devuelve: la opción creada.
 */
export async function addCategoryOption(categoriaId, optionInput, explicitUid = null) {
  const uid = resolverUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");

  const cleanName = String(optionInput?.name || "").trim();
  const saveKey = `${categoriaId}::${cleanName.toLowerCase()}`;

  if (opcionesGuardandose.has(saveKey)) {
    throw new Error("Ya se está guardando ese elemento.");
  }

  opcionesGuardandose.add(saveKey);
  try {
    return await runTransaction(db, async (transaction) => {
      const docRef = referenciaCategoria(uid, categoriaId);
      const snap = await transaction.get(docRef);
      if (!snap.exists()) {
        throw new Error("La categoría ya no existe.");
      }

      const currentOptions = opcionesDelDocumento(snap);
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
    opcionesGuardandose.delete(saveKey);
  }
}

/**
 * Qué hace: deja una opción editada lista para guardar: nombre
 *           limpio, color válido y horas de turno saneadas.
 * Recibe: la categoría, la opción y sus datos editados.
 * Devuelve: la opción normalizada. Si el nombre no vale, da error.
 */
function normalizarOpcionEditada(categoriaId, optionId, updatedOption) {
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
    normalized.totalHoras = normalizarHoras(normalized.totalHoras);
  }

  return normalized;
}

/**
 * Qué hace: guarda una opción editada en transacción, comprobando
 *           que sigue existiendo y que el nombre no choca con otra.
 * Recibe: la categoría, la opción, sus datos y el usuario.
 * Devuelve: una promesa que termina al guardar.
 */
export async function saveEditedCategoryOption(
  categoriaId,
  optionId,
  updatedOption,
  explicitUid = null
) {
  const uid = resolverUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");

  const normalized = normalizarOpcionEditada(categoriaId, optionId, updatedOption);

  await runTransaction(db, async (transaction) => {
    const docRef = referenciaCategoria(uid, categoriaId);
    const snap = await transaction.get(docRef);
    if (!snap.exists()) {
      throw new Error("La categoría ya no existe.");
    }

    const currentOptions = opcionesDelDocumento(snap);
    if (!currentOptions.some((option) => option.id === optionId)) {
      throw new Error("El elemento ya no existe en esta categoría.");
    }
    if (hasDuplicateOptionName(currentOptions, normalized.valor, optionId)) {
      throw new Error("Ya existe un elemento con ese nombre en esta categoría.");
    }

    const nextOptions = currentOptions.map((option) =>
      option.id === optionId ? normalized : option
    );
    transaction.update(docRef, { opciones: nextOptions });
  });
}

/**
 * Qué hace: elimina una opción de una categoría.
 * Recibe: la categoría, la opción y el usuario si se pasa.
 * Devuelve: una promesa que termina al borrar.
 */
export async function deleteCategoryOption(categoriaId, optionId, explicitUid = null) {
  const uid = resolverUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  await removeCategoryOption(uid, categoriaId, optionId);
}

/**
 * Qué hace: actualiza las piezas de una fórmula en transacción,
 *           partiendo de las que haya guardadas en ese momento.
 * Recibe: el usuario, la fórmula y cómo transformar sus piezas.
 * Devuelve: una promesa que termina al guardar.
 */
async function actualizarPiezasFormula(uid, formulaId, transformar) {
  await runTransaction(db, async (transaction) => {
    const docRef = referenciaCategoria(uid, formulaId);
    const snap = await transaction.get(docRef);
    if (!snap.exists()) {
      throw new Error("La fórmula ya no existe.");
    }
    const existing = Array.isArray(snap.data().componentes) ? snap.data().componentes : [];
    transaction.update(docRef, { componentes: transformar(existing) });
  });
}

/**
 * Qué hace: añade una pieza al final de una fórmula.
 * Recibe: la fórmula, sus piezas actuales, la pieza nueva y el usuario.
 * Devuelve: true si se añadió, false si la pieza venía vacía.
 */
export async function addFormulaPiece(formulaId, _currentComponents, pieceInput, explicitUid = null) {
  const uid = resolverUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");
  const piece = buildFormulaPiece(pieceInput);
  if (!piece) return false;

  await actualizarPiezasFormula(uid, formulaId, (existing) => [...existing, piece]);
  return true;
}

/**
 * Qué hace: quita una pieza de una fórmula por su posición.
 * Recibe: la fórmula, sus piezas actuales, la posición y el usuario.
 * Devuelve: una promesa que termina al guardar.
 */
export async function removeFormulaPiece(formulaId, _currentComponents, index, explicitUid = null) {
  const uid = resolverUid(explicitUid);
  if (!uid) throw new Error("Usuario no autenticado.");

  await actualizarPiezasFormula(uid, formulaId, (existing) =>
    existing.filter((_, idx) => idx !== index)
  );
}
