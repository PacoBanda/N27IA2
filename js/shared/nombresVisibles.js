// js/shared/nombresVisibles.js
// Qué hace este archivo: traduce los nombres internos del sistema
// (Lista_Turnos, Base_AT...) al nombre bonito que ve el usuario
// (Turnos, Base A.T....). Solo cambia lo que se pinta en pantalla:
// los datos guardados, los identificadores y las claves de
// Firestore quedan exactamente como están.

// Diccionario de nombres internos y su nombre visible. Entran tanto
// el nombre guardado como el identificador, porque en algunos sitios
// solo se tiene el identificador y no debe verse en pantalla.
const NOMBRES_VISIBLES = {
  // Categorías del sistema.
  Lista_Turnos: "Turnos",
  C_turnos: "Turnos",
  Lista_TipoDia: "Tipo de día",
  C_tipodia: "Tipo de día",
  Lista_Sistema: "Sistema",
  C_sistema: "Sistema",
  "Complementos de Cantidad": "Cantidad de sumar",
  S_complementos: "Cantidad de sumar",

  // Variables del sistema que un concepto puede usar como cantidad.
  Base_AT: "Base A.T.",
  C_S_base_at: "Base A.T.",
  Base_CC: "Base C.C.",
  C_S_base_cc: "Base C.C.",
  Base_HE: "Base H.E.",
  C_S_base_he: "Base H.E.",
  Base_IRPF: "Base IRPF",
  Base_Desempleo: "Base desempleo",
  Base_MEI: "Base MEI",
  Base_FP: "Base F.P.",
  Base_FOGASA: "Base FOGASA",
  Base_SSB: "Base S.S.B.",
  C_S_total_devengado: "Total Devengado",
  C_S_cantidad_1: "Cantidad 1"
};

/**
 * Qué hace: da el nombre bonito de una categoría o variable del
 *           sistema para enseñarlo en pantalla. Lo que no está en
 *           el diccionario (las categorías y elementos del usuario)
 *           se devuelve tal cual, sin tocar ni una letra.
 * Recibe: el nombre guardado o el identificador interno.
 * Devuelve: el nombre visible. Si viene compuesto, como
 *           «Lista_Turnos → Mañana», traduce cada parte.
 */
export function nombreVisible(nombre) {
  const texto = String(nombre ?? "");
  if (!texto) return texto;

  if (texto.includes(" → ")) {
    return texto.split(" → ").map(nombreVisible).join(" → ");
  }

  return NOMBRES_VISIBLES[texto.trim()] ?? texto;
}
