// js/features/precios/pricesRepository.js
import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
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
  await setDoc(getDocRef(uid, "PreciosFijos", dateStr), {
    fechaVigor: dateStr,
    valores: {}
  });
}

export async function renameFixedPriceColumn(uid, oldId, newId, existingData) {
  await setDoc(getDocRef(uid, "PreciosFijos", newId), {
    ...(existingData || {}),
    fechaVigor: newId
  });
  await deleteDoc(getDocRef(uid, "PreciosFijos", oldId));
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
  const campoMes = `meses.${monthKey}`;

  try {
    await updateDoc(docRef, {
      [campoMes]: numericValue
    });
  } catch (error) {
    if (
      error?.code === "not-found" ||
      String(error?.message || "").includes("No document to update")
    ) {
      await setDoc(
        docRef,
        {
          idConcepto: conceptId,
          meses: { [monthKey]: numericValue }
        },
        { merge: true }
      );
    } else {
      throw error;
    }
  }
}