// js/shared/modalDialog.js
// Qué hace este archivo: las ventanas de aviso de la app. Una sola
// ventana se reutiliza para todo: avisos con un botón y
// confirmaciones con Aceptar y Cancelar. Quien la usa espera la
// respuesta con await, como si fuera una pregunta directa.

// La ventana ya creada, para reutilizarla en cada aviso.
let ventanaGuardada = null;

/**
 * Qué hace: crea la estructura de la ventana: título, mensaje y
 *           hueco para los botones.
 * Recibe: nada.
 * Devuelve: la ventana lista, aún escondida.
 */
function crearVentana() {
  const ventana = document.createElement("div");
  ventana.id = "app-modal-overlay";
  ventana.className = "modal-backdrop hidden";
  ventana.setAttribute("role", "dialog");
  ventana.setAttribute("aria-modal", "true");

  ventana.innerHTML = `
        <div class="modal-brutal-box" data-modal-card>
            <div class="modal-brutal-header" data-modal-title></div>
            <div class="modal-brutal-body" data-modal-message></div>
            <div class="modal-brutal-actions" data-modal-actions></div>
        </div>
    `;

  document.body.appendChild(ventana);
  return ventana;
}

/**
 * Qué hace: da la ventana de avisos, creándola la primera vez y
 *           reutilizándola después. Si la página ya traía una,
 *           usa esa.
 * Recibe: nada.
 * Devuelve: la ventana lista para enseñar.
 */
function obtenerVentana() {
  if (ventanaGuardada && document.body.contains(ventanaGuardada)) {
    return ventanaGuardada;
  }

  const existente = document.getElementById("app-modal-overlay");
  ventanaGuardada = existente || crearVentana();
  return ventanaGuardada;
}

/**
 * Qué hace: crea un botón de la ventana con su texto y su aspecto.
 * Recibe: el texto, la clase de aspecto y qué hacer al tocarlo.
 * Devuelve: el botón listo.
 */
function crearBoton(texto, claseAspecto, alTocar) {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = `btn-modal-brutal ${claseAspecto}`;
  boton.textContent = texto;
  boton.addEventListener("click", alTocar);
  return boton;
}

/**
 * Qué hace: enseña la ventana y espera la respuesta. Se puede
 *           cerrar con los botones, con la tecla Escape o tocando
 *           fuera; en una confirmación, escapar cuenta como cancelar.
 * Recibe: título, mensaje, textos de los botones y si hay cancelar.
 * Devuelve: una promesa con true si acepta y false si cancela.
 */
function abrirVentana({
  title = "Aviso",
  message = "",
  confirmText = "Aceptar",
  cancelText = "Cancelar",
  showCancel = false
}) {
  const ventana = obtenerVentana();
  const titulo = ventana.querySelector("[data-modal-title]");
  const cuerpo = ventana.querySelector("[data-modal-message]");
  const acciones = ventana.querySelector("[data-modal-actions]");

  titulo.textContent = title;
  cuerpo.textContent = message;
  acciones.innerHTML = "";

  return new Promise((resolve) => {
    let respondido = false;

    // Cierra la ventana una sola vez y entrega la respuesta.
    const cerrar = (resultado) => {
      if (respondido) return;
      respondido = true;
      ventana.classList.add("hidden");
      document.removeEventListener("keydown", alPulsarTecla);
      ventana.removeEventListener("click", alTocarFuera);
      resolve(resultado);
    };

    // Escape cierra: en confirmación cancela, en aviso acepta.
    const alPulsarTecla = (evento) => {
      if (evento.key === "Escape") {
        cerrar(showCancel ? false : true);
      }
    };

    // Tocar el fondo, fuera de la tarjeta, cierra igual que Escape.
    const alTocarFuera = (evento) => {
      if (evento.target === ventana) {
        cerrar(showCancel ? false : true);
      }
    };

    if (showCancel) {
      acciones.appendChild(
        crearBoton(cancelText, "cancel", () => cerrar(false))
      );
    }

    const botonAceptar = crearBoton(confirmText, "accept", () => cerrar(true));
    acciones.appendChild(botonAceptar);

    ventana.classList.remove("hidden");
    document.addEventListener("keydown", alPulsarTecla);
    ventana.addEventListener("click", alTocarFuera);
    botonAceptar.focus();
  });
}

/**
 * Qué hace: enseña un aviso con un solo botón y espera a que el
 *           usuario lo pulse.
 * Recibe: el mensaje, el título y el texto del botón.
 * Devuelve: una promesa que termina al pulsar el botón.
 */
export function showAlert(message, title = "Aviso", confirmText = "Aceptar") {
  return abrirVentana({
    title,
    message,
    confirmText,
    showCancel: false
  });
}

/**
 * Qué hace: enseña una confirmación y espera la decisión, por
 *           ejemplo antes de eliminar un día.
 * Recibe: el mensaje, el título y los textos de los botones.
 * Devuelve: true si acepta, false si cancela o escapa.
 */
export function showConfirm(
  message,
  title = "Confirmar acción",
  confirmText = "Confirmar",
  cancelText = "Cancelar"
) {
  return abrirVentana({
    title,
    message,
    confirmText,
    cancelText,
    showCancel: true
  });
}

/**
 * Qué hace: alias antiguo de showAlert, para que las llamadas de
 *           antes sigan funcionando igual.
 * Recibe: el mensaje y el título.
 * Devuelve: una promesa que termina al pulsar Aceptar.
 */
export function mostrarAlertaCustom(mensaje, titulo = "Aviso") {
  return showAlert(mensaje, titulo, "Aceptar");
}
