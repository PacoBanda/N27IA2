// js/features/calendario/diarioLista.js
// Qué hace este archivo: pinta la lista del diario, un día por fila,
// con toda la información a la vista. Es la vista que prefiere el hijo
// de Paco: de un vistazo se ve el mes entero y se localiza rápido un
// día concreto sin abrir cada día. No carga ni guarda datos: recibe
// los datos ya cargados y avisa cuando se toca un día.

import { ORDEN_COLUMNAS, crearCeldaColumna } from "./diarioColumnas.js";

// Inicial de cada día de la semana, empezando en domingo porque así
// lo devuelve Date.getDay() en JavaScript (0 = domingo).
const DIAS_SEMANA = ["D", "L", "M", "X", "J", "V", "S"];

/**
 * Qué hace: saca el primer identificador de un valor guardado.
 * Recibe: un valor que puede ser un identificador suelto o una lista.
 * Devuelve: el identificador, o null si no hay ninguno.
 */
function primerIdGuardado(valor) {
  if (Array.isArray(valor)) {
    return valor[0] || null;
  }
  return valor || null;
}

/**
 * Qué hace: pone en la fila el color de una opción (turno o tipo de día).
 * Recibe: la fila, los datos del día, las categorías, qué categoría
 *         mirar, el nombre de la variable CSS y la clase a añadir.
 * Devuelve: nada; si la opción tiene color, lo aplica a la fila.
 */
function aplicarColorOpcion(
  fila,
  datosDia,
  categorias,
  categoriaId,
  variableCss,
  claseCss
) {
  const opcionId = primerIdGuardado(datosDia[categoriaId]);
  const categoria = categorias[categoriaId];
  if (!opcionId || !Array.isArray(categoria?.opciones)) return;

  const opcion = categoria.opciones.find((o) => o.id === opcionId);
  if (opcion?.color) {
    fila.style.setProperty(variableCss, opcion.color);
    fila.classList.add(claseCss);
  }
}

/**
 * Qué hace: abre la ventana con la nota completa de un día.
 * Recibe: el número del día, la fecha del mes mostrado y el texto.
 * Devuelve: nada; rellena la ventana y la muestra. Se cierra tocando
 *           fuera de ella.
 */
function abrirNotaCompleta(numeroDia, fechaMes, textoNota) {
  const ventana = document.getElementById("modal-nota-completa");
  const titulo = document.getElementById("modal-nota-titulo");
  const cuerpo = document.getElementById("modal-nota-texto");
  if (!ventana || !titulo || !cuerpo) return;

  const mes = String(fechaMes.getMonth() + 1).padStart(2, "0");
  const ano = fechaMes.getFullYear();
  titulo.textContent = `Nota del día ${String(numeroDia).padStart(2, "0")}/${mes}/${ano}`;
  cuerpo.textContent = textoNota || "Sin nota registrada.";
  ventana.classList.remove("hidden");

  ventana.onclick = (evento) => {
    if (evento.target === ventana) {
      ventana.classList.add("hidden");
    }
  };
}

/**
 * Qué hace: crea la celda de la nota de un día.
 * Recibe: el número del día, la fecha del mes y los datos del día.
 * Devuelve: la celda con la nota; si hay nota, al tocarla se abre
 *           completa sin abrir el editor del día.
 */
function crearCeldaNota(numeroDia, fechaMes, datosDia) {
  const celda = document.createElement("div");
  celda.className = "day-col day-col-nota";
  celda.textContent = datosDia.comentario || "";

  if (datosDia.comentario) {
    celda.title = "Ver nota completa";
    celda.onclick = (evento) => {
      evento.stopPropagation();
      abrirNotaCompleta(numeroDia, fechaMes, datosDia.comentario);
    };
  }

  return celda;
}

/**
 * Qué hace: crea la parte izquierda de la fila: inicial del día
 *           de la semana y número del día.
 * Recibe: la fecha del día y su número.
 * Devuelve: los dos elementos listos para meter en la fila.
 */
function crearEtiquetasDia(fechaDia, numeroDia) {
  const inicial = document.createElement("div");
  inicial.className = "day-label";
  inicial.textContent = DIAS_SEMANA[fechaDia.getDay()];

  const numero = document.createElement("div");
  numero.className = "day-num";
  numero.textContent = String(numeroDia);

  return [inicial, numero];
}

/**
 * Qué hace: marca la fila si es sábado o domingo.
 * Recibe: la fila y la fecha del día.
 * Devuelve: nada; añade la clase que le da su aspecto de fin de semana.
 */
function marcarFinDeSemana(fila, fechaDia) {
  if (fechaDia.getDay() === 6) fila.classList.add("sabado");
  if (fechaDia.getDay() === 0) fila.classList.add("domingo");
}

/**
 * Qué hace: construye la fila completa de un día del diario.
 * Recibe: el número del día, la fecha del mes, los datos del mes,
 *         las categorías, la configuración de columnas y qué hacer
 *         cuando se toca la fila.
 * Devuelve: la fila lista para meter en la lista.
 */
function crearFilaDia(
  numeroDia,
  fechaMes,
  datosMes,
  categorias,
  configColumnas,
  alTocarDia
) {
  const fechaDia = new Date(
    fechaMes.getFullYear(),
    fechaMes.getMonth(),
    numeroDia
  );
  const datosDia = datosMes[numeroDia] || {};
  const mostrarNotas = configColumnas.slot_nota === "true";

  const fila = document.createElement("div");
  fila.className = "day-row";

  aplicarColorOpcion(
    fila,
    datosDia,
    categorias,
    "C_turnos",
    "--color-turno",
    "con-turno"
  );
  aplicarColorOpcion(
    fila,
    datosDia,
    categorias,
    "C_tipodia",
    "--color-tipo",
    "con-tipo"
  );

  if (mostrarNotas) fila.classList.add("show-notes");
  marcarFinDeSemana(fila, fechaDia);

  crearEtiquetasDia(fechaDia, numeroDia).forEach((elemento) =>
    fila.appendChild(elemento)
  );

  ORDEN_COLUMNAS.forEach((claveColumna) => {
    fila.appendChild(
      crearCeldaColumna(claveColumna, datosDia, categorias, configColumnas)
    );
  });

  if (mostrarNotas) {
    fila.appendChild(crearCeldaNota(numeroDia, fechaMes, datosDia));
  }

  fila.onclick = () => alTocarDia(numeroDia);
  return fila;
}

/**
 * Qué hace: escribe el título del mes, por ejemplo «2026 DICIEMBRE».
 * Recibe: la fecha del mes mostrado.
 * Devuelve: nada; actualiza el título en pantalla.
 */
function pintarTituloMes(fechaMes) {
  const titulo = document.getElementById("month-year-title");
  if (!titulo) return;
  const nombreMes = fechaMes
    .toLocaleString("es-ES", { month: "long" })
    .toUpperCase();
  titulo.textContent = `${fechaMes.getFullYear()} ${nombreMes}`;
}

/**
 * Qué hace: pinta la lista completa del diario del mes.
 * Recibe: la fecha del mes, los datos del mes, las categorías, la
 *         configuración de columnas y qué hacer al tocar un día.
 * Devuelve: nada; deja la lista pintada en pantalla.
 */
export function pintarListaDiario(
  fechaMes,
  datosMes,
  categorias,
  configColumnas,
  alTocarDia
) {
  const contenedor = document.getElementById("calendar-grid");
  if (!contenedor) return;

  pintarTituloMes(fechaMes);
  contenedor.innerHTML = "";

  const diasDelMes = new Date(
    fechaMes.getFullYear(),
    fechaMes.getMonth() + 1,
    0
  ).getDate();

  for (let dia = 1; dia <= diasDelMes; dia++) {
    contenedor.appendChild(
      crearFilaDia(
        dia,
        fechaMes,
        datosMes,
        categorias,
        configColumnas,
        alTocarDia
      )
    );
  }
}
