// js/features/calendario/calendarRepository.js
// Qué hace este archivo: es la única puerta entre la pantalla del diario
// y Firestore. Aquí se leen y guardan los días, las categorías y la
// configuración de columnas. Ningún otro archivo del diario habla con
// la base de datos directamente.
import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  deleteField,
  runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";
import { configuracionColumnasACrear } from "./diarioColumnas.js";

/**
 * Qué hace: convierte una fecha en la clave del mes, por ejemplo 2026_12.
 * Recibe: una fecha.
 * Devuelve: la clave con la que se guarda ese mes en Firestore.
 */
export function formatMonthKey(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  return `${year}_${month}`;
}

/**
 * Qué hace: localiza el documento de un mes del diario en Firestore.
 * Recibe: el usuario y la clave del mes.
 * Devuelve: la referencia al documento. Si faltan datos, da error.
 */
function getMonthDocRef(uid, monthKey) {
  if (!uid || !monthKey) {
    throw new Error("UID o clave de mes no válidos.");
  }
  return doc(db, "usuarios", uid, "diario", monthKey);
}

/**
 * Qué hace: localiza el documento con la configuración de columnas.
 * Recibe: el usuario.
 * Devuelve: la referencia al documento. Si falta el usuario, da error.
 */
function getSlotsConfigDocRef(uid) {
  if (!uid) {
    throw new Error("UID no válido.");
  }
  return doc(db, "usuarios", uid, "configuracion", "calendarioSlots");
}

/**
 * Qué hace: escucha las categorías del usuario y avisa de cada cambio.
 * Recibe: el usuario, qué hacer con las categorías y qué hacer si falla.
 * Devuelve: la función para dejar de escuchar.
 */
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

/**
 * Qué hace: escucha los días apuntados de un mes y avisa de cada cambio.
 * Recibe: el usuario, la clave del mes, qué hacer con los datos
 *         y qué hacer si falla.
 * Devuelve: la función para dejar de escuchar.
 */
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

/**
 * Qué hace: prepara el cambio de un día para guardarlo sin pisar el
 *           resto del mes. Lo que se quitó del día se marca para
 *           borrarse también en Firestore.
 * Recibe: los datos nuevos del día y los que había antes.
 * Devuelve: el parche a guardar, o la orden de borrar el día si
 *           quedó vacío.
 */
function buildDayPatch(newPayload, previousPayload = {}) {
  const hasData = newPayload && Object.keys(newPayload).length > 0;
  if (!hasData) {
    return deleteField();
  }

  const patch = { ...newPayload };

  // Las claves que ya no están en el día se marcan para borrarse.
  Object.keys(previousPayload || {}).forEach((key) => {
    if (!(key in newPayload)) {
      patch[key] = deleteField();
    }
  });

  // Igual dentro de los complementos: lo quitado se borra.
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

/**
 * Qué hace: guarda un día del diario junto con los totales del mes.
 * Recibe: el usuario, la clave del mes, el número del día, los datos
 *         nuevos, los totales recalculados y los datos anteriores.
 * Devuelve: una promesa que termina cuando Firestore confirma.
 */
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

/**
 * Qué hace: borra un día del diario y actualiza los totales del mes.
 * Recibe: el usuario, la clave del mes, el número del día y los totales.
 * Devuelve: una promesa que termina cuando Firestore confirma.
 */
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

/**
 * Qué hace: escucha la configuración de columnas y avisa de cada cambio.
 * Recibe: el usuario, qué hacer con la configuración y qué hacer si falla.
 * Devuelve: la función para dejar de escuchar.
 */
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

/**
 * Qué hace: lee una sola vez la configuración de columnas.
 * Recibe: el usuario.
 * Devuelve: la configuración guardada, o null si aún no hay ninguna.
 */
export async function getCalendarSlotsConfig(uid) {
  const docRef = getSlotsConfigDocRef(uid);
  const snap = await getDoc(docRef);
  return snap.exists() ? snap.data() : null;
}

/**
 * Qué hace: crea la configuración de columnas por defecto solo si la
 *           cuenta aún no tiene ninguna, para que el diario nazca con
 *           Lista_TipoDia, Lista_Turnos y las notas visibles. Va en
 *           una transacción: si dos pestañas entran a la vez, una
 *           crea y la otra encuentra el documento ya creado, sin
 *           pisar nunca una configuración existente.
 * Recibe: el usuario.
 * Devuelve: la configuración que queda vigente: la que ya había o la
 *           por defecto recién creada.
 */
export async function crearConfiguracionColumnasSiNoExiste(uid) {
  const docRef = getSlotsConfigDocRef(uid);

  return runTransaction(db, async (transaction) => {
    const snap = await transaction.get(docRef);
    const configuracionGuardada = snap.exists() ? snap.data() : null;
    const configuracionACrear =
      configuracionColumnasACrear(configuracionGuardada);

    if (!configuracionACrear) {
      return configuracionGuardada;
    }

    transaction.set(docRef, configuracionACrear);
    return configuracionACrear;
  });
}

/**
 * Qué hace: guarda la configuración de columnas del diario.
 * Recibe: el usuario y la configuración elegida.
 * Devuelve: una promesa que termina cuando Firestore confirma.
 */
export async function saveCalendarSlotsConfig(uid, slotsConfig) {
  const docRef = getSlotsConfigDocRef(uid);
  await setDoc(docRef, slotsConfig, { merge: true });
}