// js/features/conceptos/conceptsRepository.js
import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

function getConceptsCollectionRef(uid) {
  if (!uid) throw new Error("UID no válido.");
  return collection(db, "usuarios", uid, "ConceptosNomina");
}

function getCategoriesCollectionRef(uid) {
  if (!uid) throw new Error("UID no válido.");
  return collection(db, "usuarios", uid, "categorias");
}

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

export async function saveConceptDoc(uid, conceptId, payload) {
  const docRef = doc(db, "usuarios", uid, "ConceptosNomina", conceptId);
  await setDoc(docRef, payload);
}

export async function deleteConceptDoc(uid, conceptId) {
  const docRef = doc(db, "usuarios", uid, "ConceptosNomina", conceptId);
  await deleteDoc(docRef);
}