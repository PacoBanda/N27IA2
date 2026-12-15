// js/features/conceptos/conceptsRepository.js
// Qué hace este archivo: es la puerta entre los conceptos y
// Firestore: escuchar conceptos y categorías, guardar y eliminar.

import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

/**
 * Qué hace: localiza la colección de conceptos de un usuario.
 * Recibe: el usuario.
 * Devuelve: la referencia. Sin usuario, da error.
 */
function getConceptsCollectionRef(uid) {
  if (!uid) throw new Error("UID no válido.");
  return collection(db, "usuarios", uid, "ConceptosNomina");
}

/**
 * Qué hace: localiza la colección de categorías de un usuario, de
 *           donde salen las variables de cantidad.
 * Recibe: el usuario.
 * Devuelve: la referencia. Sin usuario, da error.
 */
function getCategoriesCollectionRef(uid) {
  if (!uid) throw new Error("UID no válido.");
  return collection(db, "usuarios", uid, "categorias");
}

/**
 * Qué hace: escucha las categorías y avisa de cada cambio, para
 *           refrescar las variables que un concepto puede usar.
 * Recibe: el usuario, qué hacer con los documentos y si falla.
 * Devuelve: la función para dejar de escuchar.
 */
export function subscribeConceptVariables(uid, onNext, onError) {
  const colRef = getCategoriesCollectionRef(uid);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const docs = [];
      snapshot.forEach((docSnap) => {
        docs.push({ id: docSnap.id, data: docSnap.data() || {} });
      });
      onNext(docs);
    },
    onError
  );
}

/**
 * Qué hace: escucha los conceptos de nómina y avisa de cada cambio.
 * Recibe: el usuario, qué hacer con la lista y si falla.
 * Devuelve: la función para dejar de escuchar.
 */
export function subscribeConcepts(uid, onNext, onError) {
  const colRef = getConceptsCollectionRef(uid);
  return onSnapshot(
    colRef,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data()
      }));
      onNext(items);
    },
    onError
  );
}

/**
 * Qué hace: guarda un concepto, nuevo o editado.
 * Recibe: el usuario, su identificador y sus datos.
 * Devuelve: una promesa que termina al guardar.
 */
export async function saveConceptDoc(uid, conceptId, payload) {
  const docRef = doc(db, "usuarios", uid, "ConceptosNomina", conceptId);
  await setDoc(docRef, payload);
}

/**
 * Qué hace: elimina un concepto.
 * Recibe: el usuario y su identificador.
 * Devuelve: una promesa que termina al borrar.
 */
export async function deleteConceptDoc(uid, conceptId) {
  const docRef = doc(db, "usuarios", uid, "ConceptosNomina", conceptId);
  await deleteDoc(docRef);
}