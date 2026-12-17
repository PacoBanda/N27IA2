// js/features/precios/pricesRepository.js
// Qué hace este archivo: es la puerta entre los precios y Firestore:
// escuchar conceptos y precios, crear, renombrar y eliminar columnas
// de mes de vigencia, y guardar cada precio al cambiarlo. La vigencia
// siempre se guarda como día 1 del mes elegido.

import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

import {
  normalizarMesVigencia,
  etiquetaMesVigencia
} from "./pricesService.js";

/**
 * Qué hace: localiza una colección del usuario.
 * Recibe: el usuario y el nombre de la colección.
 * Devuelve: la referencia. Sin usuario, da error.
 */
function getColRef(uid, colName) {
  if (!uid) throw new Error("UID no válido.");
  return collection(db, "usuarios", uid, colName);
}

/**
 * Qué hace: localiza un documento de una colección del usuario.
 * Recibe: el usuario, la colección y el identificador.
 * Devuelve: la referencia. Si falta algo, da error.
 */
function getDocRef(uid, colName, docId) {
  if (!uid || !docId) throw new Error("UID o identificador de documento no válido.");
  return doc(db, "usuarios", uid, colName, docId);
}

/**
 * Qué hace: escucha los conceptos para saber qué filas pintar en
 *           las tablas de precios.
 * Recibe: el usuario, qué hacer con la lista y si falla.
 * Devuelve: la función para dejar de escuchar.
 */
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

/**
 * Qué hace: escucha las columnas de precios fijos por fecha.
 * Recibe: el usuario, qué hacer con las columnas y si falla.
 * Devuelve: la función para dejar de escuchar.
 */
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

/**
 * Qué hace: escucha los precios variables por meses.
 * Recibe: el usuario, qué hacer con los documentos y si falla.
 * Devuelve: la función para dejar de escuchar.
 */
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

/**
 * Qué hace: crea una columna de precios fijos para un mes de
 *           vigencia, guardándola como día 1 y solo si no existe
 *           ya otra columna de ese mes.
 * Recibe: el usuario y el mes AAAA-MM (o una fecha antigua).
 * Devuelve: una promesa que termina al crear. Si ya existía, da error.
 */
export async function createFixedPriceColumn(uid, mesVigencia) {
  const fechaVigor = normalizarMesVigencia(mesVigencia);
  if (!fechaVigor) {
    throw new Error("Elige un mes y un año válidos para la entrada en vigor.");
  }

  const docRef = getDocRef(uid, "PreciosFijos", fechaVigor);

  await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(docRef);
    if (snap.exists()) {
      throw new Error(
        `Ya existe una columna de precios para ${etiquetaMesVigencia(fechaVigor)}.`
      );
    }

    transaction.set(docRef, {
      fechaVigor,
      valores: {}
    });
  });
}

/**
 * Qué hace: cambia el mes de vigencia de una columna moviendo sus
 *           precios al día 1 del mes nuevo, sin pisar otra columna.
 * Recibe: el usuario, el identificador viejo, el mes nuevo y los
 *         datos actuales.
 * Devuelve: una promesa que termina al mover. Si el mes nuevo ya
 *           existía o la columna vieja desapareció, da error.
 */
export async function renameFixedPriceColumn(uid, oldId, mesNuevo, existingData) {
  const newId = normalizarMesVigencia(mesNuevo);
  if (!newId) {
    throw new Error("Elige un mes y un año válidos para la entrada en vigor.");
  }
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
      throw new Error(
        `Ya existe una columna de precios para ${etiquetaMesVigencia(newId)}.`
      );
    }

    const baseData = oldSnap.data() || existingData || {};
    transaction.set(newRef, {
      ...baseData,
      fechaVigor: newId
    });
    transaction.delete(oldRef);
  });
}

/**
 * Qué hace: elimina una columna de precios fijos entera.
 * Recibe: el usuario y el identificador de la columna.
 * Devuelve: una promesa que termina al borrar.
 */
export async function deleteFixedPriceColumn(uid, dateId) {
  await deleteDoc(getDocRef(uid, "PreciosFijos", dateId));
}

/**
 * Qué hace: guarda el precio fijo de un concepto en una columna,
 *           sin tocar los demás precios de esa fecha.
 * Recibe: el usuario, la columna, el concepto y el precio.
 * Devuelve: una promesa que termina al guardar.
 */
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

/**
 * Qué hace: guarda el precio variable de un concepto en un mes,
 *           sin tocar los demás meses.
 * Recibe: el usuario, el documento, el concepto, el mes y el precio.
 * Devuelve: una promesa que termina al guardar.
 */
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