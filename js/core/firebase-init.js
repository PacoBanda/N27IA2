// js/core/firebase-init.js
// Qué hace este archivo: conecta la app con Firebase una sola vez
// y entrega las dos puertas que usa todo el proyecto: auth para
// las cuentas y db para los datos en Firestore. La configuración
// de abajo identifica el proyecto; no es una contraseña.
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

// Datos públicos que identifican el proyecto de Firebase.
const firebaseConfig = {
    apiKey: "AIzaSyDMW1GAJtKzWWHz9y6SLfXAZDfIYZcAV-g",
    authDomain: "appprueba-347a3.firebaseapp.com",
    projectId: "appprueba-347a3",
    storageBucket: "appprueba-347a3.firebasestorage.app",
    messagingSenderId: "282178230649",
    appId: "1:282178230649:web:58779aab9bb32be355f7a8"
};

// Si la app ya estaba conectada se reutiliza; si no, se conecta.
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Puerta de cuentas: entrar, registrarse y cerrar sesión.
export const auth = getAuth(app);
// Puerta de datos: diario, conceptos, precios y nóminas cerradas.
export const db = getFirestore(app);
export { app };