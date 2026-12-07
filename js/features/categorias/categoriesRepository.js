// js/features/categorias/categoriesRepository.js
import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

export const CATEGORY_IDS = {
  SUMAR_FIJA: "S_complementos",
  CONTAR_SISTEMA: "C_sistema",
  CONTAR_TURNOS: "C_turnos",
  CONTAR_TIPODIA: "C_tipodia"
};

export const DEFAULT_SYSTEM_DOCS = {
  [CATEGORY_IDS.SUMAR_FIJA]: {
    nombre: "Complementos de Cantidad",
    opciones: []
  },
  [CATEGORY_IDS.CONTAR_SISTEMA]: {
    nombre: "Lista_Sistema",
    seleccionMultiple: false,
    opciones: [
      { id: "C_S_base_at", valor: "Base_AT", color: "#cc0000" },
      { id: "C_S_base_cc", valor: "Base_CC", color: "#cc0000" },
      { id: "C_S_base_he", valor: "Base_HE", color: "#cc0000" },
      { id: "C_S_total_devengado", valor: "Total Devengado", color: "#cc0000" },
      { id: "C_S_cantidad_1", valor: "Cantidad 1", color: "#cc0000" }
    ]
  },
  [CATEGORY_IDS.CONTAR_TURNOS]: {
    nombre: "Lista_Turnos",
    seleccionMultiple: false,
    opciones: []
  },
  [CATEGORY_IDS.CONTAR_TIPODIA]: {
    nombre: "Lista_TipoDia",
    seleccionMultiple: false,
    opciones: []
  }
};

function getCategoriesCollectionRef(uid) {
  if (!uid) {
    throw new Error("No hay un UID de usuario activo.");
  }
  return collection(db, "usuarios", uid, "categorias");
}

function getCategoryDocRef(uid, categoriaId) {
  if (!uid || !categoriaId) {
    throw new Error("UID o ID de categoría no válido.");
  }
  return doc(db, "usuarios", uid, "categorias", categoriaId);
}

export function subscribeCategoriesCollection(uid, onNext, onError) {
  const colRef = getCategoriesCollectionRef(uid);
  return onSnapshot(colRef, onNext, onError);
}

export async function ensureSystemCategoryDoc(uid, categoriaId, defaultPayload) {
  const docRef = getCategoryDocRef(uid, categoriaId);
  await setDoc(docRef, defaultPayload, { merge: true });
}

export async function createNamedCategoryDoc(uid, docId, payload) {
  const docRef = getCategoryDocRef(uid, docId);
  await setDoc(docRef, payload);
}

export async function deleteCategoryDocument(uid, categoriaId) {
  const docRef = getCategoryDocRef(uid, categoriaId);
  await deleteDoc(docRef);
}

export async function updateCategoryMultipleSelection(uid, categoriaId, seleccionMultiple) {
  const docRef = getCategoryDocRef(uid, categoriaId);
  await updateDoc(docRef, { seleccionMultiple: Boolean(seleccionMultiple) });
}

export async function appendCategoryOption(uid, categoriaId, newOption) {
  const docRef = getCategoryDocRef(uid, categoriaId);
  const snap = await getDoc(docRef);
  const currentOptions = snap.exists() ? snap.data().opciones || [] : [];
  await updateDoc(docRef, { opciones: [...currentOptions, newOption] });
}

export async function replaceCategoryOption(uid, categoriaId, optionId, updatedOption) {
  const docRef = getCategoryDocRef(uid, categoriaId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return;

  const currentOptions = snap.data().opciones || [];
  const nextOptions = currentOptions.map((opc) =>
    opc.id === optionId ? updatedOption : opc
  );
  await updateDoc(docRef, { opciones: nextOptions });
}

export async function removeCategoryOption(uid, categoriaId, optionId) {
  const docRef = getCategoryDocRef(uid, categoriaId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return;

  const currentOptions = snap.data().opciones || [];
  const nextOptions = currentOptions.filter((opc) => opc.id !== optionId);
  await updateDoc(docRef, { opciones: nextOptions });
}

export async function updateFormulaComponents(uid, formulaId, nextComponents) {
  const docRef = getCategoryDocRef(uid, formulaId);
  await updateDoc(docRef, { componentes: nextComponents });
}