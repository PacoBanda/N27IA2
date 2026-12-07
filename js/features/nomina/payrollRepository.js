// js/features/nomina/payrollRepository.js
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

const DATE_ISO_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export async function getClosedPayroll(uid, periodKey) {
  if (!uid || !periodKey) return null;
  const snap = await getDoc(doc(db, "usuarios", uid, "NominasCerradas", periodKey));
  return snap.exists() ? snap.data() : null;
}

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
  if (!uid || !conceptId || !DATE_ISO_PATTERN.test(String(periodDateStr || ""))) {
    return 0;
  }

  const q = query(
    collection(db, "usuarios", uid, "PreciosFijos"),
    where("fechaVigor", "<=", periodDateStr),
    orderBy("fechaVigor", "desc"),
    limit(1)
  );
  const snap = await getDocs(q);
  if (snap.empty) return 0;

  const val = Number(snap.docs[0].data().valores?.[conceptId]);
  return Number.isFinite(val) ? val : 0;
}

export async function getVariablePriceForPeriod(uid, conceptId, year, monthInt) {
  if (!uid || !conceptId || !year || !monthInt) return 0;

  const snap = await getDoc(
    doc(db, "usuarios", uid, "PreciosVariables", `${conceptId}_${year}`)
  );
  if (!snap.exists()) return 0;

  const val = Number(snap.data().meses?.[`m${monthInt}`]);
  return Number.isFinite(val) ? val : 0;
}
