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

export async function saveDayEntry(uid, monthKey, dayNumber, dayPayload, totalsMap) {
  const docRef = getMonthDocRef(uid, monthKey);
  const hasData = dayPayload && Object.keys(dayPayload).length > 0;

  await setDoc(
    docRef,
    {
      [String(dayNumber)]: hasData ? dayPayload : deleteField(),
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