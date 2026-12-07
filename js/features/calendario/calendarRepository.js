// js/features/calendario/calendarRepository.js
import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  deleteField
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

export function formatMonthKey(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  return `${year}_${month}`;
}

function getMonthDocRef(uid, monthKey) {
  if (!uid || !monthKey) {
    throw new Error("UID o clave de mes no válidos.");
  }
  return doc(db, "usuarios", uid, "diario", monthKey);
}

function getSlotsConfigDocRef(uid) {
  if (!uid) {
    throw new Error("UID no válido.");
  }
  return doc(db, "usuarios", uid, "configuracion", "calendarioSlots");
}

export function subscribeCategories(uid, onNext, onError) {
  if (!uid) throw new Error("UID no válido.");
  const colRef = collection(db, "usuarios", uid, "categorias");
  return onSnapshot(
    colRef,
    (snapshot) => {
      const map = {};
      snapshot.forEach((docSnap) => {
        map[docSnap.id] = docSnap.data();
      });
      onNext(map);
    },
    onError
  );
}

export function subscribeMonthData(uid, monthKey, onNext, onError) {
  const docRef = getMonthDocRef(uid, monthKey);
  return onSnapshot(
    docRef,
    (snap) => {
      onNext(snap.exists() ? snap.data() : {});
    },
    onError
  );
}

function buildDayPatch(newPayload, previousPayload = {}) {
  const hasData = newPayload && Object.keys(newPayload).length > 0;
  if (!hasData) {
    return deleteField();
  }

  const patch = { ...newPayload };

  // Marcar claves de primer nivel eliminadas con deleteField()
  Object.keys(previousPayload || {}).forEach((key) => {
    if (!(key in newPayload)) {
      patch[key] = deleteField();
    }
  });

  // Marcar sub-claves eliminadas dentro de S_complementos
  if (
    previousPayload?.S_complementos &&
    typeof previousPayload.S_complementos === "object" &&
    newPayload?.S_complementos &&
    typeof newPayload.S_complementos === "object"
  ) {
    const compPatch = { ...newPayload.S_complementos };
    Object.keys(previousPayload.S_complementos).forEach((compId) => {
      if (!(compId in newPayload.S_complementos)) {
        compPatch[compId] = deleteField();
      }
    });
    patch.S_complementos = compPatch;
  }

  return patch;
}

export async function saveDayEntry(
  uid,
  monthKey,
  dayNumber,
  dayPayload,
  totalsMap,
  previousDayPayload = {}
) {
  const docRef = getMonthDocRef(uid, monthKey);
  const dayPatch = buildDayPatch(dayPayload, previousDayPayload);

  await setDoc(
    docRef,
    {
      [String(dayNumber)]: dayPatch,
      valoresTotales: totalsMap || {}
    },
    { merge: true }
  );
}

export async function deleteDayEntry(uid, monthKey, dayNumber, totalsMap) {
  const docRef = getMonthDocRef(uid, monthKey);
  await setDoc(
    docRef,
    {
      [String(dayNumber)]: deleteField(),
      valoresTotales: totalsMap || {}
    },
    { merge: true }
  );
}

export function subscribeCalendarSlotsConfig(uid, onNext, onError) {
  const docRef = getSlotsConfigDocRef(uid);
  return onSnapshot(
    docRef,
    (snap) => {
      onNext(snap.exists() ? snap.data() : {});
    },
    onError
  );
}

export async function getCalendarSlotsConfig(uid) {
  const docRef = getSlotsConfigDocRef(uid);
  const snap = await getDoc(docRef);
  return snap.exists() ? snap.data() : null;
}

export async function saveCalendarSlotsConfig(uid, slotsConfig) {
  const docRef = getSlotsConfigDocRef(uid);
  await setDoc(docRef, slotsConfig, { merge: true });
}