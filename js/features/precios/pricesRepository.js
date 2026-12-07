// js/features/precios/pricesRepository.js
import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

function getColRef(uid, colName) {
  if (!uid) throw new Error("UID no válido.");
  return collection(db, "usuarios", uid, colName);
}

function getDocRef(uid, colName, docId) {
  if (!uid || !docId) throw new Error("UID o identificador de documento no válido.");
  return doc(db, "usuarios", uid, colName, docId);
}

export function subscribeConceptsForPrices(uid, onNext, onError) {
  return onSnapshot(
    getColRef(uid, "ConceptosNomina"),
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      onNext(list);
    },
    onError
  );
}

export function subscribeFixedPrices(uid, onNext, onError) {
  return onSnapshot(
    getColRef(uid, "PreciosFijos"),
    (snapshot) => {
      const docs = snapshot.docs.map((d) => ({ id: d.id, data: d.data() || {} }));
      onNext(docs);
    },
    onError
  );
}

export function subscribeVariablePrices(uid, onNext, onError) {
  return onSnapshot(
    getColRef(uid, "PreciosVariables"),
    (snapshot) => {
      const docs = snapshot.docs.map((d) => ({ id: d.id, data: d.data() || {} }));
      onNext(docs);
    },
    onError
  );
}

export async function createFixedPriceColumn(uid, dateStr) {
  const docRef = getDocRef(uid, "PreciosFijos", dateStr);

  await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(docRef);
    if (snap.exists()) {
      throw new Error(`Ya existe una columna de precios para ${dateStr}.`);
    }

    transaction.set(docRef, {
      fechaVigor: dateStr,
      valores: {}
    });
  });
}

export async function renameFixedPriceColumn(uid, oldId, newId, existingData) {
  if (oldId === newId) return;

  const oldRef = getDocRef(uid, "PreciosFijos", oldId);
  const newRef = getDocRef(uid, "PreciosFijos", newId);

  await runTransaction(db, async (transaction) => {
    const oldSnap = await transaction.get(oldRef);
    if (!oldSnap.exists()) {
      throw new Error("La columna de precios original ya no existe.");
    }

    const newSnap = await transaction.get(newRef);
    if (newSnap.exists()) {
      throw new Error(`Ya existe una columna de precios para ${newId}.`);
    }

    const baseData = oldSnap.data() || existingData || {};
    transaction.set(newRef, {
      ...baseData,
      fechaVigor: newId
    });
    transaction.delete(oldRef);
  });
}

export async function deleteFixedPriceColumn(uid, dateId) {
  await deleteDoc(getDocRef(uid, "PreciosFijos", dateId));
}

export async function saveFixedPriceValue(uid, dateId, conceptId, numericValue) {
  await setDoc(
    getDocRef(uid, "PreciosFijos", dateId),
    {
      fechaVigor: dateId,
      valores: {
        [conceptId]: numericValue
      }
    },
    { merge: true }
  );
}

export async function saveVariablePriceValue(uid, docId, conceptId, monthKey, numericValue) {
  const docRef = getDocRef(uid, "PreciosVariables", docId);

  await setDoc(
    docRef,
    {
      idConcepto: conceptId,
      meses: { [monthKey]: numericValue }
    },
    { merge: true }
  );
}