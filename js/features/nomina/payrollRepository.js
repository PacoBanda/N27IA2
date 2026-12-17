// js/features/nomina/payrollRepository.js
// Qué hace este archivo: es la única puerta entre la pantalla de la
// nómina y Firestore. Lee la nómina cerrada, los conceptos, los
// totales del diario y los precios, y guarda el cierre del mes.
import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  query,
  where,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

import { limiteFinDeMesVigencia } from "../precios/pricesService.js";

/**
 * Qué hace: busca la foto guardada de un mes cerrado.
 * Recibe: el usuario y el periodo.
 * Devuelve: la nómina cerrada, o null si ese mes sigue abierto.
 */
export async function getClosedPayroll(uid, periodKey) {
  if (!uid || !periodKey) return null;
  const snap = await getDoc(doc(db, "usuarios", uid, "NominasCerradas", periodKey));
  return snap.exists() ? snap.data() : null;
}

/**
 * Qué hace: guarda la foto de un mes al cerrarlo. Si ya estaba
 *           cerrado, no lo sobrescribe: da error, porque lo pagado
 *           no se reescribe.
 * Recibe: el usuario, el periodo y la foto a guardar.
 * Devuelve: una promesa que termina al guardar.
 */
export async function saveClosedPayroll(uid, periodKey, closureData) {
  if (!uid || !periodKey) throw new Error("UID o periodo no válidos.");
  const docRef = doc(db, "usuarios", uid, "NominasCerradas", periodKey);

  await runTransaction(db, async (transaction) => {
    const existingSnap = await transaction.get(docRef);
    if (existingSnap.exists()) {
      const err = new Error("La nómina de este periodo ya estaba cerrada.");
      err.code = "PAYROLL_ALREADY_CLOSED";
      throw err;
    }
    transaction.set(docRef, closureData);
  });
}

/**
 * Qué hace: trae lo necesario para calcular un mes abierto: los
 *           conceptos configurados y los totales del diario.
 * Recibe: el usuario y el periodo.
 * Devuelve: conceptos y valores totales del mes.
 */
export async function getPayrollInputs(uid, periodKey) {
  if (!uid || !periodKey) throw new Error("UID o periodo no válidos.");
  const [snapConceptos, docDiario] = await Promise.all([
    getDocs(collection(db, "usuarios", uid, "ConceptosNomina")),
    getDoc(doc(db, "usuarios", uid, "diario", periodKey))
  ]);

  const conceptos = snapConceptos.docs.map((d) => ({
    id: d.id,
    ...d.data()
  }));

  const valoresTotales = docDiario.exists()
    ? docDiario.data().valoresTotales || {}
    : {};

  return { conceptos, valoresTotales };
}

/**
 * Qué hace: busca el precio fijo vigente de un concepto en un mes:
 *           la última columna cuyo mes de vigencia sea ese mes o
 *           uno anterior. Una columna antigua guardada a mitad de
 *           mes cuenta para todo su mes, nunca deja el mes a cero.
 * Recibe: el usuario, el concepto y una fecha del periodo.
 * Devuelve: el precio, o 0 si aún no hay ninguno vigente.
 */
export async function getFixedPriceForPeriod(uid, conceptId, periodDateStr) {
  const limiteMes = limiteFinDeMesVigencia(periodDateStr);
  if (!uid || !conceptId || !limiteMes) {
    return 0;
  }

  const q = query(
    collection(db, "usuarios", uid, "PreciosFijos"),
    where("fechaVigor", "<=", limiteMes),
    orderBy("fechaVigor", "desc"),
    limit(1)
  );
  const snap = await getDocs(q);
  if (snap.empty) return 0;

  const val = Number(snap.docs[0].data().valores?.[conceptId]);
  return Number.isFinite(val) ? val : 0;
}

/**
 * Qué hace: busca el precio variable de un concepto en un mes
 *           concreto, de la tabla de precios por meses.
 * Recibe: el usuario, el concepto, el año y el mes.
 * Devuelve: el precio de ese mes, o 0 si no hay.
 */
export async function getVariablePriceForPeriod(uid, conceptId, year, monthInt) {
  if (!uid || !conceptId || !year || !monthInt) return 0;

  const snap = await getDoc(
    doc(db, "usuarios", uid, "PreciosVariables", `${conceptId}_${year}`)
  );
  if (!snap.exists()) return 0;

  const val = Number(snap.data().meses?.[`m${monthInt}`]);
  return Number.isFinite(val) ? val : 0;
}
