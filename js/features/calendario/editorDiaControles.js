// js/features/calendario/editorDiaControles.js
// Qué hace este archivo: construye los controles del editor del día:
// las pastillas (chips) para elegir turno, tipo de día o pluses, y las
// casillas de cantidad para los complementos. No guarda nada: al tocar
// un control actualiza los datos en edición y repinta la pastilla.

import { getChipTextColor } from "./totalsUI.js";
import { nombreVisible } from "../../shared/nombresVisibles.js";
import {
  esSeleccionMultiple,
  sinSeleccion,
  opcionElegida,
  elegirOpcionUnica,
  alternarOpcionMultiple,
  limpiarSeleccion,
  fijarCantidadComplemento
} from "./editorDiaDatos.js";

/**
 * Qué hace: marca una pastilla como elegida, con el color de su opción.
 * Recibe: la pastilla y la opción que representa.
 * Devuelve: nada.
 */
function marcarPastilla(pastilla, opcion) {
  pastilla.classList.add("activo");
  if (opcion?.color) {
    pastilla.style.setProperty("background-color", opcion.color, "important");
    pastilla.style.setProperty(
      "color",
      getChipTextColor(opcion.color),
      "important"
    );
  }
}

/**
 * Qué hace: desmarca una pastilla y le quita el color.
 * Recibe: la pastilla.
 * Devuelve: nada.
 */
function desmarcarPastilla(pastilla) {
  pastilla.classList.remove("activo");
  pastilla.style.backgroundColor = "";
  pastilla.style.color = "";
}

/**
 * Qué hace: desmarca todas las pastillas de un grupo.
 * Recibe: el contenedor del grupo.
 * Devuelve: nada.
 */
function desmarcarGrupo(contenedor) {
  contenedor
    .querySelectorAll(".chip-selection-btn")
    .forEach((pastilla) => desmarcarPastilla(pastilla));
}

/**
 * Qué hace: crea la pastilla «Ninguno» de una categoría.
 * Recibe: los datos del día, la categoría, su identificador y el
 *         contenedor del grupo.
 * Devuelve: la pastilla lista; al tocarla limpia la elección.
 */
function crearPastillaNinguno(datosDia, categoria, categoriaId, contenedor) {
  const pastilla = document.createElement("button");
  pastilla.type = "button";
  pastilla.className = "chip-selection-btn";
  pastilla.textContent = "Ninguno";

  if (sinSeleccion(datosDia, categoria, categoriaId)) {
    pastilla.classList.add("activo");
  }

  pastilla.onclick = () => {
    limpiarSeleccion(datosDia, categoriaId);
    desmarcarGrupo(contenedor);
    pastilla.classList.add("activo");
  };

  return pastilla;
}

/**
 * Qué hace: crea la pastilla de una opción (Mañana, Noche, Comida…).
 * Recibe: los datos del día, la categoría, su identificador, la opción,
 *         el contenedor del grupo y la pastilla «Ninguno».
 * Devuelve: la pastilla lista; al tocarla elige o quita la opción,
 *           según la categoría admita una o varias.
 */
function crearPastillaOpcion(
  datosDia,
  categoria,
  categoriaId,
  opcion,
  contenedor,
  pastillaNinguno
) {
  const pastilla = document.createElement("button");
  pastilla.type = "button";
  pastilla.className = "chip-selection-btn";
  pastilla.textContent = nombreVisible(opcion.valor);

  if (opcionElegida(datosDia, categoria, categoriaId, opcion.id)) {
    marcarPastilla(pastilla, opcion);
  }

  pastilla.onclick = () => {
    pastillaNinguno.classList.remove("activo");

    if (esSeleccionMultiple(categoria)) {
      const quedoElegida = alternarOpcionMultiple(
        datosDia,
        categoriaId,
        opcion.id
      );
      if (quedoElegida) {
        marcarPastilla(pastilla, opcion);
      } else {
        desmarcarPastilla(pastilla);
      }
    } else {
      elegirOpcionUnica(datosDia, categoriaId, opcion.id);
      desmarcarGrupo(contenedor);
      marcarPastilla(pastilla, opcion);
    }
  };

  return pastilla;
}

/**
 * Qué hace: crea el grupo de pastillas de una categoría normal.
 * Recibe: los datos del día, la categoría y su identificador.
 * Devuelve: el contenedor con «Ninguno» y una pastilla por opción.
 */
function crearGrupoPastillas(datosDia, categoria, categoriaId) {
  const contenedor = document.createElement("div");
  contenedor.className = "chips-container-block";

  const pastillaNinguno = crearPastillaNinguno(
    datosDia,
    categoria,
    categoriaId,
    contenedor
  );
  contenedor.appendChild(pastillaNinguno);

  (categoria.opciones || []).forEach((opcion) => {
    contenedor.appendChild(
      crearPastillaOpcion(
        datosDia,
        categoria,
        categoriaId,
        opcion,
        contenedor,
        pastillaNinguno
      )
    );
  });

  return contenedor;
}

/**
 * Qué hace: crea la casilla de cantidad de un complemento, con su nombre.
 * Recibe: los datos del día y el complemento.
 * Devuelve: el bloque con nombre y casilla; al escribir se actualizan
 *           los datos en edición.
 */
function crearCasillaComplemento(datosDia, complemento) {
  const bloque = document.createElement("div");
  bloque.className = "cantidad-input-item";

  const nombre = document.createElement("span");
  nombre.textContent = `${nombreVisible(complemento.valor)}:`;

  const casilla = document.createElement("input");
  casilla.type = "number";
  casilla.step = "any";
  casilla.className = "input-cantidad-value";
  casilla.value = datosDia.S_complementos?.[complemento.id] ?? "";

  casilla.oninput = (evento) => {
    fijarCantidadComplemento(datosDia, complemento.id, evento.target.value);
  };

  bloque.appendChild(nombre);
  bloque.appendChild(casilla);
  return bloque;
}

/**
 * Qué hace: crea la rejilla de cantidades de los complementos.
 * Recibe: los datos del día y la categoría de complementos.
 * Devuelve: la rejilla con una casilla por complemento.
 */
function crearGrupoComplementos(datosDia, categoria) {
  const rejilla = document.createElement("div");
  rejilla.className = "inputs-cantidad-subgrid";

  (categoria.opciones || []).forEach((complemento) => {
    rejilla.appendChild(crearCasillaComplemento(datosDia, complemento));
  });

  return rejilla;
}

/**
 * Qué hace: crea el bloque completo de una categoría en el editor:
 *           su título y sus controles (pastillas o cantidades).
 * Recibe: los datos del día, la categoría y su identificador.
 * Devuelve: el bloque listo para meter en la ventana del editor.
 */
export function crearBloqueCategoria(datosDia, categoria, categoriaId) {
  const bloque = document.createElement("div");
  bloque.className = "editor-category-block";

  const titulo = document.createElement("div");
  titulo.className = "editor-category-title";
  titulo.textContent = `${
    nombreVisible(categoria.nombre) || nombreVisible(categoriaId)
  }:`;
  bloque.appendChild(titulo);

  if (categoriaId === "S_complementos") {
    bloque.appendChild(crearGrupoComplementos(datosDia, categoria));
  } else {
    bloque.appendChild(crearGrupoPastillas(datosDia, categoria, categoriaId));
  }

  return bloque;
}
