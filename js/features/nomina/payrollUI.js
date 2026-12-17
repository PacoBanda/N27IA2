// js/features/nomina/payrollUI.js
// Qué hace este archivo: coordina la pantalla de la nómina. Pide los
// datos, manda calcular, manda pintar y cierra el mes cuando el
// usuario lo confirma. El cálculo vive en payrollService.js, el
// pintado en nominaTabla.js y los datos en payrollRepository.js.

import { showConfirm, showAlert } from "../../shared/modalDialog.js";
import {
  getCurrentPeriodKey,
  shiftPeriodKey,
  sortPayrollConcepts,
  calculatePayrollSnapshot
} from "./payrollService.js";
import {
  getClosedPayroll,
  saveClosedPayroll,
  getPayrollInputs,
  getFixedPriceForPeriod,
  getVariablePriceForPeriod
} from "./payrollRepository.js";
import { pintarNomina } from "./nominaTabla.js";

// Estado de la pantalla. Solo este archivo lo toca.
let usuarioActual = null;
let periodoActual = getCurrentPeriodKey();
let fotoNominaActual = {
  items: [],
  totales: { bruto: 0, deducciones: 0, neto: 0 }
};
let periodoDeLaFoto = null;
let calculando = false;
let cerrando = false;
let botonesConectados = false;

// Cada carga lleva un número. Si el usuario cambia de mes mientras
// una carga va en camino, la respuesta vieja se descarta al llegar.
let numeroDeCarga = 0;

const FORMATO_PERIODO = /^\d{4}_(0[1-9]|1[0-2])$/;

/**
 * Qué hace: dice si un periodo tiene el formato AAAA_MM.
 * Recibe: el periodo.
 * Devuelve: true si el formato es válido.
 */
function esPeriodoValido(periodo) {
  return FORMATO_PERIODO.test(String(periodo || ""));
}

/**
 * Qué hace: activa o desactiva los botones según haya trabajo en
 *           curso, para no cerrar ni cambiar de mes a mitad.
 * Recibe: nada; mira el estado.
 * Devuelve: nada.
 */
function actualizarBotones() {
  const ocupado = calculando || cerrando;
  ["btn-mes-anterior", "btn-mes-siguiente", "btn-cerrar-nomina"].forEach(
    (id) => {
      const boton = document.getElementById(id);
      if (boton) boton.disabled = ocupado;
    }
  );
}

/**
 * Qué hace: marca si se está calculando y actualiza los botones.
 * Recibe: true al empezar, false al terminar.
 * Devuelve: nada.
 */
function marcarCalculando(estaCalculando) {
  calculando = Boolean(estaCalculando);
  actualizarBotones();
}

/**
 * Qué hace: marca si se está cerrando el mes y actualiza los botones.
 * Recibe: true al empezar, false al terminar.
 * Devuelve: nada.
 */
function marcarCerrando(estaCerrando) {
  cerrando = Boolean(estaCerrando);
  actualizarBotones();
}

/**
 * Qué hace: copia la foto de la nómina para guardarla al cerrar, sin
 *           que cambios posteriores la toquen.
 * Recibe: la foto actual.
 * Devuelve: la copia independiente, con totales a cero si faltaban.
 */
function copiarFoto(foto) {
  return {
    items: Array.isArray(foto?.items)
      ? foto.items.map((linea) => ({ ...linea }))
      : [],
    totales: {
      bruto: 0,
      deducciones: 0,
      neto: 0,
      ...(foto?.totales || {})
    }
  };
}

/**
 * Qué hace: enseña u oculta el botón de cerrar según el mes ya esté
 *           cerrado o no.
 * Recibe: true si el mes está cerrado.
 * Devuelve: nada.
 */
function mostrarBotonCerrar(estaCerrado) {
  const boton = document.getElementById("btn-cerrar-nomina");
  if (boton) {
    boton.style.display = estaCerrado ? "none" : "block";
    boton.disabled = estaCerrado || calculando || cerrando;
  }
}

/**
 * Qué hace: busca el precio de cada concepto para el mes: los
 *           variables en su tabla mensual y los fijos por fecha de
 *           vigencia, a día 1 del mes calculado.
 * Recibe: el usuario, los conceptos ordenados y el periodo.
 * Devuelve: los precios en el mismo orden que los conceptos.
 */
async function resolverPrecios(uid, conceptos, periodo) {
  const [anio, mes] = periodo.split("_");
  const mesNumero = parseInt(mes, 10);
  return Promise.all(
    conceptos.map((concepto) =>
      concepto.tipo_precio === "Variable"
        ? getVariablePriceForPeriod(uid, concepto.id, anio, mesNumero)
        : getFixedPriceForPeriod(uid, concepto.id, `${anio}-${mes}-01`)
    )
  );
}

/**
 * Qué hace: deja la foto recibida como la actual y la pinta.
 * Recibe: la foto, el periodo y si el mes está cerrado.
 * Devuelve: nada.
 */
function mostrarFoto(foto, periodo, estaCerrado) {
  fotoNominaActual = foto;
  pintarNomina(fotoNominaActual, periodo, estaCerrado);
  periodoDeLaFoto = periodo;
  mostrarBotonCerrar(estaCerrado);
}

/**
 * Qué hace: carga y calcula la nómina de un periodo. Si el mes está
 *           cerrado, enseña la foto guardada tal cual, sin recalcular:
 *           es lo que se pagó. Si está abierto, calcula con los
 *           datos actuales del diario.
 * Recibe: el periodo a mostrar; si no se pasa, el actual.
 * Devuelve: una promesa que termina al pintar o al mostrar el error.
 */
export async function ejecutarMotorCalculo(periodo = periodoActual) {
  if (!usuarioActual) return;

  const periodoPedido = String(periodo || "");
  if (!esPeriodoValido(periodoPedido)) {
    await showAlert("El periodo de nómina no es válido.", "❌ ERROR");
    return;
  }

  const uid = usuarioActual;
  const miCarga = ++numeroDeCarga;
  periodoActual = periodoPedido;
  periodoDeLaFoto = null;
  marcarCalculando(true);

  // ¿Sigue siendo esta la carga que el usuario está esperando?
  const sigueVigente = () =>
    miCarga === numeroDeCarga &&
    usuarioActual === uid &&
    periodoActual === periodoPedido;

  try {
    const nominaCerrada = await getClosedPayroll(uid, periodoPedido);
    if (!sigueVigente()) return;

    if (nominaCerrada) {
      mostrarFoto(
        {
          items: nominaCerrada.items || [],
          totales: nominaCerrada.totales || {
            bruto: 0,
            deducciones: 0,
            neto: 0
          }
        },
        periodoPedido,
        true
      );
      return;
    }

    const { conceptos: conceptosSinOrdenar, valoresTotales } =
      await getPayrollInputs(uid, periodoPedido);
    if (!sigueVigente()) return;

    const conceptos = sortPayrollConcepts(conceptosSinOrdenar);
    const preciosResueltos = await resolverPrecios(
      uid,
      conceptos,
      periodoPedido
    );
    if (!sigueVigente()) return;

    const fotoCalculada = calculatePayrollSnapshot({
      periodKey: periodoPedido,
      conceptos,
      valoresTotales,
      preciosResueltos
    });
    if (!sigueVigente()) return;

    mostrarFoto(fotoCalculada, periodoPedido, false);
  } catch (error) {
    if (!sigueVigente()) return;
    await showAlert(
      error?.message || "Error al calcular la nómina del periodo.",
      "❌ ERROR"
    );
  } finally {
    if (miCarga === numeroDeCarga) {
      marcarCalculando(false);
    }
  }
}

/**
 * Qué hace: comprueba que se puede cerrar el mes: que no se esté
 *           calculando y que la foto en pantalla sea de este periodo.
 * Recibe: el periodo que se quiere cerrar.
 * Devuelve: true si se puede; si no, avisa al usuario y devuelve false.
 */
async function sePuedeCerrar(periodoCierre) {
  if (calculando) {
    await showAlert(
      "Espera a que termine el cálculo de la nómina antes de cerrarla.",
      "⏳ CÁLCULO EN CURSO"
    );
    return false;
  }

  if (periodoDeLaFoto !== periodoCierre) {
    await showAlert(
      "La nómina de este periodo todavía no está calculada. Espera a que termine la carga.",
      "⚠️ NÓMINA NO DISPONIBLE"
    );
    return false;
  }

  return true;
}

/**
 * Qué hace: pide confirmación para cerrar el mes, explicando que la
 *           foto guardada no cambiará aunque luego se toque el diario.
 * Recibe: el periodo a cerrar.
 * Devuelve: true si el usuario confirma.
 */
async function confirmarCierre(periodoCierre) {
  const periodoBonito = periodoCierre.replace("_", "/");
  return showConfirm(
    `¿Cerrar nómina de ${periodoBonito}? Los datos serán inmutables, aunque cambies datos en el calendario.`,
    "⚠️ CERRAR NÓMINA"
  );
}

/**
 * Qué hace: comprueba que nada cambió mientras el usuario decidía:
 *           mismo usuario, mismo periodo y sin cálculo en curso.
 * Recibe: el usuario y el periodo del cierre.
 * Devuelve: true si todo sigue igual.
 */
function nadaHaCambiado(uid, periodoCierre) {
  return (
    usuarioActual === uid &&
    !calculando &&
    periodoActual === periodoCierre &&
    periodoDeLaFoto === periodoCierre
  );
}

/**
 * Qué hace: cierra la nómina del mes guardando su foto. Si ya estaba
 *           cerrada, avisa y enseña la guardada. Al terminar bien,
 *           recarga el periodo para mostrarlo como cerrado.
 * Recibe: nada; usa el estado de la pantalla.
 * Devuelve: una promesa que termina al cerrar, cancelar o fallar.
 */
async function cerrarNomina() {
  if (!usuarioActual || cerrando) return;

  const uid = usuarioActual;
  const periodoCierre = periodoActual;
  const fotoCierre = copiarFoto(fotoNominaActual);

  if (!(await sePuedeCerrar(periodoCierre))) return;

  marcarCerrando(true);
  try {
    if (!(await confirmarCierre(periodoCierre))) return;

    if (!nadaHaCambiado(uid, periodoCierre)) {
      await showAlert(
        "El periodo o los datos han cambiado. Vuelve a revisar la nómina antes de cerrarla.",
        "⚠️ CIERRE CANCELADO"
      );
      return;
    }

    await saveClosedPayroll(uid, periodoCierre, {
      ...fotoCierre,
      fechaCierre: new Date().toISOString(),
      periodo: periodoCierre
    });

    if (periodoActual === periodoCierre && usuarioActual === uid) {
      await ejecutarMotorCalculo(periodoCierre);
    }
  } catch (error) {
    if (error?.code === "PAYROLL_ALREADY_CLOSED") {
      await showAlert(
        "La nómina de este periodo ya estaba cerrada. No se ha vuelto a guardar.",
        "⚠️ NÓMINA YA CERRADA"
      );
      if (periodoActual === periodoCierre && usuarioActual === uid) {
        await ejecutarMotorCalculo(periodoCierre);
      }
      return;
    }

    await showAlert(error?.message || "No se pudo cerrar la nómina.", "❌ ERROR");
  } finally {
    marcarCerrando(false);
  }
}

/**
 * Qué hace: conecta los botones de mes anterior, mes siguiente y
 *           cerrar nómina. Solo se conectan una vez.
 * Recibe: nada.
 * Devuelve: nada.
 */
function conectarBotones() {
  if (botonesConectados) return;
  botonesConectados = true;

  const navegarPeriodo = (delta) => {
    if (calculando || cerrando) return;
    void ejecutarMotorCalculo(shiftPeriodKey(periodoActual, delta));
  };

  document
    .getElementById("btn-mes-anterior")
    ?.addEventListener("click", () => navegarPeriodo(-1));
  document
    .getElementById("btn-mes-siguiente")
    ?.addEventListener("click", () => navegarPeriodo(1));
  document
    .getElementById("btn-cerrar-nomina")
    ?.addEventListener("click", cerrarNomina);
}

/**
 * Qué hace: pone en marcha la pantalla de la nómina para un usuario
 *           y carga el mes actual.
 * Recibe: el identificador del usuario conectado.
 * Devuelve: una función para apagar la pantalla al salir o cerrar
 *           sesión. Si no estamos en la pantalla, una función vacía.
 */
export function initPayrollUI(uid) {
  const estamosEnNomina = Boolean(document.getElementById("tbody-devengos"));
  if (!estamosEnNomina || !uid) {
    return () => {};
  }

  usuarioActual = uid;
  periodoActual = getCurrentPeriodKey();
  numeroDeCarga += 1;
  calculando = false;
  cerrando = false;
  periodoDeLaFoto = null;
  fotoNominaActual = {
    items: [],
    totales: { bruto: 0, deducciones: 0, neto: 0 }
  };

  conectarBotones();
  actualizarBotones();
  void ejecutarMotorCalculo(periodoActual);

  return () => {
    usuarioActual = null;
    numeroDeCarga += 1;
    calculando = false;
    cerrando = false;
  };
}
