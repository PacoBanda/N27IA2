// js/features/categorias/categoriesRepository.js
// Qué hace este archivo: es la puerta sencilla entre las categorías
// y Firestore: escuchar la colección, crear los documentos del
// sistema y borrar o actualizar una categoría. Las operaciones con
// más reglas (crear sin duplicar, añadir opciones) viven en
// categoriesService.js, que usa transacciones.

import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

// Los identificadores y contenidos por defecto del sistema viven en
// categoriasDatos.js; se reexportan aquí para quien ya los pedía a
// este archivo.
export { CATEGORY_IDS, DEFAULT_SYSTEM_DOCS } from "./categoriasDatos.js";

/**
 * Qué hace: localiza la colección de categorías de un usuario.
 * Recibe: el usuario.
 * Devuelve: la referencia a la colección. Sin usuario, da error.
 */
function getCategoriesCollectionRef(uid) {
  if (!uid) {
    throw new Error("No hay un UID de usuario activo.");
  }
  return collection(db, "usuarios", uid, "categorias");
}

/**
 * Qué hace: localiza el documento de una categoría concreta.
 * Recibe: el usuario y el identificador de la categoría.
 * Devuelve: la referencia al documento. Si falta algo, da error.
 */
function getCategoryDocRef(uid, categoriaId) {
  if (!uid || !categoriaId) {
    throw new Error("UID o ID de categoría no válido.");
  }
  return doc(db, "usuarios", uid, "categorias", categoriaId);
}

/**
 * Qué hace: escucha todas las categorías del usuario y avisa de
 *           cada cambio.
 * Recibe: el usuario, qué hacer con la foto y qué hacer si falla.
 * Devuelve: la función para dejar de escuchar.
 */
export function subscribeCategoriesCollection(uid, onNext, onError) {
  const colRef = getCategoriesCollectionRef(uid);
  return onSnapshot(colRef, onNext, onError);
}

/**
 * Qué hace: crea un documento del sistema si falta, sin pisar lo que
 *           ya hubiera.
 * Recibe: el usuario, la categoría y su contenido por defecto.
 * Devuelve: una promesa que termina al guardar.
 */
export async function ensureSystemCategoryDoc(uid, categoriaId, defaultPayload) {
  const docRef = getCategoryDocRef(uid, categoriaId);
  await setDoc(docRef, defaultPayload, { merge: true });
}

/**
 * Qué hace: crea el documento de una categoría con su contenido.
 * Recibe: el usuario, el identificador y el contenido.
 * Devuelve: una promesa que termina al guardar.
 */
export async function createNamedCategoryDoc(uid, docId, payload) {
  const docRef = getCategoryDocRef(uid, docId);
  await setDoc(docRef, payload);
}

/**
 * Qué hace: elimina el documento de una categoría.
 * Recibe: el usuario y la categoría.
 * Devuelve: una promesa que termina al borrar.
 */
export async function deleteCategoryDocument(uid, categoriaId) {
  const docRef = getCategoryDocRef(uid, categoriaId);
  await deleteDoc(docRef);
}

/**
 * Qué hace: guarda si en una categoría se pueden elegir varias
 *           opciones a la vez.
 * Recibe: el usuario, la categoría y si es múltiple.
 * Devuelve: una promesa que termina al guardar.
 */
export async function updateCategoryMultipleSelection(uid, categoriaId, seleccionMultiple) {
  const docRef = getCategoryDocRef(uid, categoriaId);
  await updateDoc(docRef, { seleccionMultiple: Boolean(seleccionMultiple) });
}

/**
 * Qué hace: quita una opción de una categoría, dejando las demás.
 * Recibe: el usuario, la categoría y la opción.
 * Devuelve: una promesa que termina al guardar. Si la categoría ya
 *           no existe, no hace nada.
 */
export async function removeCategoryOption(uid, categoriaId, optionId) {
  const docRef = getCategoryDocRef(uid, categoriaId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return;

  const currentOptions = snap.data().opciones || [];
  const nextOptions = currentOptions.filter((opc) => opc.id !== optionId);
  await updateDoc(docRef, { opciones: nextOptions });
}

/**
 * Qué hace: guarda las piezas completas de una fórmula.
 * Recibe: el usuario, la fórmula y sus piezas.
 * Devuelve: una promesa que termina al guardar.
 */
export async function updateFormulaComponents(uid, formulaId, nextComponents) {
  const docRef = getCategoryDocRef(uid, formulaId);
  await updateDoc(docRef, { componentes: nextComponents });
}
