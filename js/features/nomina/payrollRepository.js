// js/features/nomina/payrollRepository.js
import { db } from "../../core/firebase-init.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  query,
  where,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

export async function getClosedPayroll(uid, periodKey) {
  if (!uid || !periodKey) return null;
  const snap = await getDoc(doc(db, "usuarios", uid, "NominasCerradas", periodKey));
  return snap.exists() ? snap.data() : null;
}

export async function saveClosedPayroll(uid, periodKey, closureData) {
  if (!uid || !periodKey) throw new Error("UID o periodo no válidos.");
  await setDoc(
    doc(db, "usuarios", uid, "NominasCerradas", periodKey),
    closureData,
    { merge: true }
  );
}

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

export async function getFixedPriceForPeriod(uid, conceptId, periodDateStr) {
  const q = query(
    collection(db, "usuarios", uid, "PreciosFijos"),
    where("fechaVigor", "<=", periodDateStr),
    orderBy("fechaVigor", "desc"),
    limit(1)
  );
  const snap = await getDocs(q);
  if (snap.empty) return 0;
  return parseFloat(snap.docs[0].data().valores?.[conceptId] || 0) || 0;
}

export async function getVariablePriceForPeriod(uid, conceptId, year, monthInt) {
  const snap = await getDoc(
    doc(db, "usuarios", uid, "PreciosVariables", `${conceptId}_${year}`)
  );
  if (!snap.exists()) return 0;
  return parseFloat(snap.data().meses?.[`m${monthInt}`] || 0) || 0;
}