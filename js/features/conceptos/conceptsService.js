// js/features/conceptos/conceptsService.js
// Qué hace este archivo: los datos puros de los conceptos de nómina.
// Las opciones de clase, precio y forma de pago, las variables que
// salen de las categorías, el orden de la lista y cómo se prepara un
// concepto para guardarlo. No toca pantalla ni Firestore.

import { nombreVisible } from "../../shared/nombresVisibles.js";

export const CLASS_OPTIONS = [
  { id: "Devengo", nombre: "Devengo" },
  { id: "Retencion", nombre: "Retención" },
  { id: "Base", nombre: "Base" }
];

export const PRICE_TYPE_OPTIONS = [
  { id: "Fijo", nombre: "Fijo" },
  { id: "Variable", nombre: "Variable" }
];

export const PAYMENT_PERIOD_OPTIONS = [
  { id: "Mensual", nombre: "Mensual" },
  { id: "Junio", nombre: "Junio" },
  { id: "Diciembre", nombre: "Diciembre" }
];

/**
 * Qué hace: convierte las categorías en la lista de variables que un
 *           concepto puede usar como cantidad: cada opción es una
 *           variable, y una categoría sin opciones cuenta ella misma
 *           (así entran las fórmulas).
 * Recibe: los documentos de categorías.
 * Devuelve: las variables con su nombre y su clase de color.
 */
export function buildVariablesFromCategoryDocs(categoryDocs = []) {
  const variables = [];

  categoryDocs.forEach(({ id: catId, data: catData }) => {
    const cssClass = `cat-${catId.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;
    if (Array.isArray(catData.opciones)) {
      catData.opciones.forEach((opc) => {
        variables.push({
          id: opc.id,
          nombre: nombreVisible(opc.valor) || nombreVisible(opc.id),
          categoria: cssClass
        });
      });
    } else {
      variables.push({
        id: catId,
        nombre:
          nombreVisible(catData.nombre) ||
          nombreVisible(catData.valor) ||
          nombreVisible(catId),
        categoria: cssClass
      });
    }
  });

  return variables;
}

/**
 * Qué hace: ordena los conceptos como se ven en la lista: primero
 *           los de clase Devengo, luego los de Retención y al final
 *           los Base; dentro de cada clase, por código de empresa
 *           ascendente (0001, 0203, 0313, 9901...). La comparación
 *           es natural: los números dentro del código cuentan como
 *           números, así «A2» va antes que «A10» y los ceros de la
 *           izquierda no estorban. Los conceptos sin código van al
 *           final de su clase. Si dos códigos son iguales, se
 *           respeta el orden en que venían, para que la lista no
 *           baile entre una carga y otra.
 * Recibe: los conceptos.
 * Devuelve: una lista nueva ordenada, sin tocar la original ni los
 *           datos guardados. Es solo el orden de esta lista; la
 *           nómina sigue con su propio orden.
 */
export function sortConcepts(concepts = []) {
  // Orden de las clases en la lista: Devengo, Retención y Base.
  const pesoClase = (concepto) => {
    const clase = String(concepto.clase ?? "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (clase === "devengo") return 0;
    if (clase === "retencion") return 1;
    if (clase === "base") return 2;
    return 3;
  };

  return concepts
    .map((concepto, indice) => ({ concepto, indice }))
    .sort((a, b) => {
      // Primero la clase: Devengo, Retención y Base.
      const porClase = pesoClase(a.concepto) - pesoClase(b.concepto);
      if (porClase !== 0) return porClase;

      const codigoA = String(a.concepto.codigo_empresa ?? "").trim();
      const codigoB = String(b.concepto.codigo_empresa ?? "").trim();

      // Sin código, al final de su clase.
      if (!codigoA && codigoB) return 1;
      if (codigoA && !codigoB) return -1;

      if (codigoA && codigoB) {
        const porCodigo = codigoA.localeCompare(codigoB, "es-ES", {
          numeric: true,
          sensitivity: "base"
        });
        if (porCodigo !== 0) return porCodigo;
      }

      // Mismo código (o ninguno): orden estable, el de llegada.
      return a.indice - b.indice;
    })
    .map(({ concepto }) => concepto);
}

/**
 * Qué hace: convierte el nombre de un concepto en identificador
 *           seguro: minúsculas, sin acentos y con guiones bajos.
 * Recibe: el nombre.
 * Devuelve: el identificador.
 */
export function slugifyConceptName(name = "") {
  return String(name)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * Qué hace: deja el nombre de un concepto listo para compararlo con
 *           otros sin que importen mayúsculas, acentos ni espacios
 *           sobrantes, igual que se comparan los nombres en
 *           Categorías. Así «Plus Noche», «plus noche» y
 *           «  PLUS  NOCHE » cuentan como el mismo nombre.
 * Recibe: el nombre.
 * Devuelve: el nombre comparable, en minúsculas y sin acentos.
 */
export function nombreConceptoComparable(nombre = "") {
  return String(nombre)
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Qué hace: busca si ya existe otro concepto con el mismo nombre,
 *           sin diferenciar mayúsculas, acentos ni espacios
 *           sobrantes. El concepto que se está modificando no
 *           cuenta como duplicado de sí mismo.
 * Recibe: los conceptos existentes, el nombre candidato y el
 *         identificador a excluir (el que se edita), si lo hay.
 * Devuelve: el concepto repetido, o null si el nombre está libre.
 */
export function buscarConceptoDuplicado(
  conceptos = [],
  nombreCandidato = "",
  idExcluir = null
) {
  const buscado = nombreConceptoComparable(nombreCandidato);
  if (!buscado) return null;

  return (
    (conceptos || []).find((concepto) => {
      if (idExcluir && concepto.id === idExcluir) return false;
      return nombreConceptoComparable(concepto.concepto) === buscado;
    }) || null
  );
}

/**
 * Qué hace: crea un concepto nuevo con los valores de partida del
 *           formulario: devengo, precio variable y pago mensual.
 * Recibe: la variable de cantidad preseleccionada.
 * Devuelve: el concepto vacío listo para editar.
 */
export function createEmptyConcept(defaultVariableId = "") {
  return {
    codigo_empresa: "",
    concepto: "",
    clase: "Devengo",
    variable_cantidad: defaultVariableId,
    tipo_precio: "Variable",
    forma_pago: "Mensual"
  };
}

/**
 * Qué hace: inventa un sufijo único para el identificador de un
 *           concepto nuevo, para no pisar otro con el mismo nombre.
 * Recibe: nada.
 * Devuelve: el sufijo.
 */
function createUniqueConceptSuffix() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  }

  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Qué hace: comprueba que un valor del formulario es uno de los
 *           permitidos, sin importar mayúsculas.
 * Recibe: el valor, las opciones permitidas y qué campo es.
 * Devuelve: el valor tal como se guarda. Si no vale, da error.
 */
function assertAllowedValue(value, options, label) {
  const normalized = String(value || "").trim().toLowerCase();
  const match = options.find(
    (option) => option.id.toLowerCase() === normalized
  );
  if (!match) {
    throw new Error(`Valor no válido para ${label}.`);
  }
  return match.id;
}

/**
 * Qué hace: limpia el código de empresa y comprueba su longitud.
 * Recibe: el código escrito.
 * Devuelve: el código limpio. Si es demasiado largo, da error.
 */
function normalizeCompanyCode(rawCode) {
  const cleaned = String(rawCode ?? "").trim();
  if (cleaned.length > 20) {
    throw new Error("El código de empresa no puede superar los 20 caracteres.");
  }
  return cleaned;
}

/**
 * Qué hace: deja un concepto listo para guardar: valida nombre,
 *           código, clase, tipo de precio y forma de pago, decide
 *           su identificador y comprueba que no haya ya otro
 *           concepto con el mismo nombre, sin diferenciar
 *           mayúsculas, acentos ni espacios sobrantes. Modificar
 *           un concepto sin cambiarle el nombre siempre se puede,
 *           aunque quedara algún duplicado de antes. Los nuevos
 *           llevan sufijo único en el identificador para no
 *           sobrescribir ningún documento existente.
 * Recibe: si es nuevo o edición, el identificador si ya existía,
 *         lo escrito en el formulario y los conceptos existentes.
 * Devuelve: el identificador y los datos a guardar. Si el nombre
 *           está repetido, da error nombrando el concepto que ya
 *           existe, para corregirlo sin salir de la edición.
 */
export function prepareConceptSave(mode, existingId, rawInput, conceptosExistentes = []) {
  const conceptoTexto = String(rawInput?.concepto || "").trim();
  if (!conceptoTexto) {
    throw new Error("El nombre del concepto es obligatorio.");
  }

  const esNuevo = mode === "NUEVO";
  const conceptoEditado = esNuevo
    ? null
    : (conceptosExistentes || []).find((c) => c.id === existingId);
  const nombreSinCambiar =
    conceptoEditado &&
    nombreConceptoComparable(conceptoEditado.concepto) ===
      nombreConceptoComparable(conceptoTexto);

  if (!nombreSinCambiar) {
    const duplicado = buscarConceptoDuplicado(
      conceptosExistentes,
      conceptoTexto,
      esNuevo ? null : existingId
    );
    if (duplicado) {
      throw new Error(
        `Ya existe un concepto llamado "${duplicado.concepto}". ` +
          "No puede haber dos conceptos con el mismo nombre: " +
          "cambia el nombre para poder guardarlo."
      );
    }
  }

  const slug = slugifyConceptName(conceptoTexto);
  if (!slug) {
    throw new Error("El nombre del concepto debe contener letras o números.");
  }

  const codigoEmpresa = normalizeCompanyCode(rawInput?.codigo_empresa);
  const clase = assertAllowedValue(rawInput?.clase, CLASS_OPTIONS, "la clase");
  const tipoPrecio = assertAllowedValue(
    rawInput?.tipo_precio,
    PRICE_TYPE_OPTIONS,
    "el tipo de precio"
  );
  const formaPago = assertAllowedValue(
    rawInput?.forma_pago,
    PAYMENT_PERIOD_OPTIONS,
    "la forma de pago"
  );

  const isNew = mode === "NUEVO";
  if (!isNew && !existingId) {
    throw new Error("No se ha indicado el concepto que se va a editar.");
  }

  // Los conceptos nuevos reciben un sufijo único para no sobrescribir
  // ningún documento existente aunque el slug coincidiera.
  const conceptId = isNew
    ? `C_N_${slug}_${createUniqueConceptSuffix()}`
    : existingId;

  const payload = {
    codigo_empresa: codigoEmpresa,
    concepto: conceptoTexto,
    clase,
    variable_cantidad: String(rawInput?.variable_cantidad || ""),
    tipo_precio: tipoPrecio,
    forma_pago: formaPago
  };

  return { conceptId, payload };
}
