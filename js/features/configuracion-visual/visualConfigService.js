// js/features/configuracion-visual/visualConfigService.js
// Qué hace este archivo: guarda y carga en Firestore la
// configuración visual del usuario. Qué valores valen y cómo se
// aplican a la página vive en configuracionVisualDatos.js; aquí
// solo se habla con la base de datos. Se reexporta lo de datos
// para que quien ya lo pedía aquí siga funcionando igual.
import { doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";
import { db } from "../../core/firebase-init.js";
import {
    DEFAULT_VISUAL_CONFIG,
    sanitizeVisualConfig
} from "./configuracionVisualDatos.js";

export {
    DEFAULT_VISUAL_CONFIG,
    sanitizeVisualConfig,
    applyVisualConfigToDom
} from "./configuracionVisualDatos.js";

/**
 * Qué hace: localiza el documento del usuario en Firestore, donde
 *           vive su configuración visual junto a su nombre y correo.
 * Recibe: el identificador del usuario.
 * Devuelve: la referencia al documento.
 */
function documentoUsuario(uid) {
    return doc(db, "usuarios", uid);
}

/**
 * Qué hace: carga la configuración visual guardada del usuario.
 * Recibe: el identificador del usuario, o nada si no hay sesión.
 * Devuelve: la configuración segura; la de por defecto si no hay
 *           sesión o aún no guardó ninguna.
 */
export async function loadVisualConfig(uid) {
    if (!uid) {
        return { ...DEFAULT_VISUAL_CONFIG };
    }

    const snap = await getDoc(documentoUsuario(uid));
    if (!snap.exists()) {
        return { ...DEFAULT_VISUAL_CONFIG };
    }

    return sanitizeVisualConfig(snap.data()?.configuracionVisual);
}

/**
 * Qué hace: guarda la configuración visual del usuario sin pisar
 *           el resto de su documento.
 * Recibe: el identificador del usuario y la configuración elegida.
 * Devuelve: la configuración segura que quedó guardada.
 */
export async function saveVisualConfig(uid, config) {
    if (!uid) {
        throw new Error("No hay un usuario autenticado para guardar la configuración visual.");
    }

    const safe = sanitizeVisualConfig(config);
    await setDoc(
        documentoUsuario(uid),
        {
            configuracionVisual: safe,
            actualizadoEn: serverTimestamp()
        },
        { merge: true }
    );

    return safe;
}
