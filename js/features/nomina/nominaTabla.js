// js/features/nomina/nominaTabla.js
// Qué hace este archivo: pinta la nómina en pantalla: las tablas de
// devengos, retenciones y bases, y los totales de bruto, deducciones
// y neto. El cálculo vive en payrollService.js; aquí solo se pinta
// la foto ya calculada o la guardada al cerrar el mes.

/**
 * Qué hace: escribe un importe como se lee en España, con dos
 *           decimales y el símbolo del euro.
 * Recibe: el importe.
 * Devuelve: el texto listo para pintar, por ejemplo «1.000,00 €».
 *           Solo es presentación: el cálculo no cambia.
 */
function textoImporte(importe) {
  return Number(importe || 0).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR",
    useGrouping: "always"
  });
}

/**
 * Qué hace: escribe una cantidad con coma decimal, como se lee
 *           en España, sin ceros de relleno innecesarios.
 * Recibe: la cantidad.
 * Devuelve: el texto listo para pintar, por ejemplo «1,5».
 */
function textoCantidad(cantidad) {
  return Number(cantidad || 0).toLocaleString("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
}

/**
 * Qué hace: crea una celda de tabla con un texto.
 * Recibe: el texto y si va en negrita.
 * Devuelve: la celda lista.
 */
function crearCelda(texto, enNegrita = false) {
  const celda = document.createElement("td");
  if (enNegrita) {
    const fuerte = document.createElement("strong");
    fuerte.textContent = texto;
    celda.appendChild(fuerte);
  } else {
    celda.textContent = texto;
  }
  return celda;
}

/**
 * Qué hace: crea la fila de un devengo o una retención: código,
 *           concepto, cantidad, precio y subtotal.
 * Recibe: la línea de la nómina.
 * Devuelve: la fila lista para su tabla.
 */
function crearFilaConcepto(linea) {
  const fila = document.createElement("tr");
  fila.append(
    crearCelda(linea.codigo || "--"),
    crearCelda(linea.nombre || ""),
    crearCelda(textoCantidad(linea.cantidad)),
    crearCelda(textoImporte(linea.precio)),
    crearCelda(textoImporte(linea.subtotal), true)
  );
  return fila;
}

/**
 * Qué hace: crea la fila de una base de cotización: solo su nombre
 *           y su importe, porque no se cobra ni se descuenta.
 * Recibe: la línea de la base.
 * Devuelve: la fila lista para su tabla.
 */
function crearFilaBase(linea) {
  const fila = document.createElement("tr");
  fila.append(
    crearCelda(linea.nombre || ""),
    crearCelda(textoImporte(linea.subtotal), true)
  );
  return fila;
}

/**
 * Qué hace: si una tabla quedó vacía, pone una fila que lo explica,
 *           para que no parezca que la pantalla está rota.
 * Recibe: el cuerpo de la tabla, cuántas columnas abarca y el mensaje.
 * Devuelve: nada.
 */
function ponerFilaVaciaSiHaceFalta(cuerpoTabla, columnas, mensaje) {
  if (!cuerpoTabla || cuerpoTabla.children.length > 0) return;
  const fila = document.createElement("tr");
  const celda = document.createElement("td");
  celda.colSpan = columnas;
  celda.className = "no-data";
  celda.textContent = mensaje;
  fila.appendChild(celda);
  cuerpoTabla.appendChild(fila);
}

/**
 * Qué hace: busca los cuerpos de las tres tablas de la nómina.
 * Recibe: nada.
 * Devuelve: devengos, retenciones y bases, los que existan en pantalla.
 */
function buscarTablas() {
  return {
    devengos: document.getElementById("tbody-devengos"),
    retenciones: document.getElementById("tbody-retenciones"),
    bases: document.getElementById("tbody-bases")
  };
}

/**
 * Qué hace: vacía las tres tablas antes de repintarlas.
 * Recibe: las tablas encontradas.
 * Devuelve: nada.
 */
function vaciarTablas(tablas) {
  Object.values(tablas).forEach((tabla) => {
    if (tabla) tabla.innerHTML = "";
  });
}

/**
 * Qué hace: reparte cada línea de la nómina en su tabla según su
 *           clase: devengos, retenciones o bases.
 * Recibe: las tablas y las líneas de la nómina.
 * Devuelve: nada.
 */
function repartirLineas(tablas, lineas) {
  (lineas || []).forEach((linea) => {
    if (linea.clase === "retencion") {
      tablas.retenciones?.appendChild(crearFilaConcepto(linea));
    } else if (linea.clase === "base") {
      tablas.bases?.appendChild(crearFilaBase(linea));
    } else {
      tablas.devengos?.appendChild(crearFilaConcepto(linea));
    }
  });
}

/**
 * Qué hace: escribe bruto, deducciones y neto en su sitio.
 * Recibe: los totales de la nómina.
 * Devuelve: nada.
 */
function pintarTotalesNomina(totales) {
  const bruto = Number(totales?.bruto || 0);
  const deducciones = Number(totales?.deducciones || 0);
  const neto = Number(totales?.neto ?? bruto - deducciones);

  const elementoBruto = document.getElementById("txt-total-bruto");
  const elementoDeducciones = document.getElementById("txt-total-deducciones");
  const elementoNeto = document.getElementById("txt-total-neto");

  if (elementoBruto) elementoBruto.textContent = textoImporte(bruto);
  if (elementoDeducciones) {
    elementoDeducciones.textContent = textoImporte(deducciones);
  }
  if (elementoNeto) elementoNeto.textContent = textoImporte(neto);
}

/**
 * Qué hace: escribe el título del periodo, avisando si está cerrado:
 *           «PERIODO: 2026/12» o «PERIODO CERRADO: 2026/12».
 * Recibe: el periodo y si el mes está cerrado.
 * Devuelve: nada.
 */
function pintarTituloPeriodo(periodo, estaCerrado) {
  const titulo = document.getElementById("titulo-mes-anio-nomina");
  if (!titulo) return;
  const prefijo = estaCerrado ? "PERIODO CERRADO" : "PERIODO";
  titulo.textContent = `${prefijo}: ${periodo.replace("_", "/")}`;
}

/**
 * Qué hace: pone el mensaje de tabla vacía donde haga falta, con un
 *           texto distinto si el mes está cerrado.
 * Recibe: las tablas y si el mes está cerrado.
 * Devuelve: nada.
 */
function ponerMensajesVacios(tablas, estaCerrado) {
  ponerFilaVaciaSiHaceFalta(
    tablas.devengos,
    5,
    estaCerrado ? "Sin devengos registrados" : "Sin devengos en este periodo"
  );
  ponerFilaVaciaSiHaceFalta(
    tablas.retenciones,
    5,
    estaCerrado
      ? "Sin retenciones registradas"
      : "Sin retenciones en este periodo"
  );
  ponerFilaVaciaSiHaceFalta(
    tablas.bases,
    2,
    estaCerrado ? "Sin bases registradas" : "Sin bases de cotización"
  );
}

/**
 * Qué hace: pone el fondo de toda la pantalla en tono apagado si el
 *           mes está cerrado, para que se note de un vistazo sin leer
 *           la cabecera, y lo devuelve a blanco si está abierto.
 * Recibe: true si el mes está cerrado.
 * Devuelve: nada; el color vive en css/nomina.css, clase
 *           «nomina-cerrada» sobre el cuerpo de la página.
 */
function pintarFondoSegunCierre(estaCerrado) {
  document.body?.classList.toggle("nomina-cerrada", Boolean(estaCerrado));
}

/**
 * Qué hace: pinta la nómina completa en pantalla.
 * Recibe: la foto de la nómina (líneas y totales), el periodo y si
 *         el mes está cerrado.
 * Devuelve: nada; deja la pantalla pintada.
 */
export function pintarNomina(fotoNomina, periodo, estaCerrado) {
  pintarFondoSegunCierre(estaCerrado);
  const tablas = buscarTablas();
  vaciarTablas(tablas);
  repartirLineas(tablas, fotoNomina.items);
  pintarTotalesNomina(fotoNomina.totales);
  pintarTituloPeriodo(periodo, estaCerrado);
  ponerMensajesVacios(tablas, estaCerrado);
}
