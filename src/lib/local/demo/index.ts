// ==============================================================================
// src/lib/local/demo/index.ts
// Ciclo de vida de la cuenta demo (100 % en el navegador del visitante):
//
//   entrarDemo()    → activa el modo demo, siembra (o reancla fechas), aplica el
//                     tema Coffe brown y navega.
//   salirDemo()     → vuelve a modo nube conservando la DB demo de ESTE navegador
//                     (si vuelve, sus cambios locales siguen ahí) y restaura el
//                     tema que tenía el visitante antes de entrar.
//   asegurarDemo()  → idempotente: siembra si está vacía o si la versión del
//                     seed cambió; si ya hay datos de la versión actual,
//                     desplaza las fechas los días transcurridos desde el ancla.
//   reiniciarDemo() → borra la DB demo y vuelve a sembrar desde cero (hoy).
//
// Nada de esto llama al backend: cada navegador tiene su propia copia en
// IndexedDB (`nezzura_local_demo`). Al entrar se limpia en este dispositivo
// cualquier sesión Supabase real para que su JWT no quede disponible para la
// demo (que nunca debe hablar con la nube).
// ==============================================================================

import { abrirDB, borrarDBLocal } from "../db"
import { DEMO_TENANT_ID, obtenerModo, ponerModo } from "../modo"
import { supabase } from "@/lib/supabase"
import {
    asegurarFechasDemo, borrarAnclaDemo, guardarAnclaDemo, hoyLocal,
} from "./fechas"
import { DEMO_SEED_VERSION, sembrarDemo } from "./seed"

export { DEMO_TENANT_ID }

let enCurso: Promise<void> | null = null
let reinicioEnCurso: Promise<void> | null = null

// Versión del seed sembrado en ESTE navegador. Sin marca (null) = seed v1
// (antigua «Tienda Aurora»): al abrir la demo se re-siembra una vez con la
// ambientación actual.
const CLAVE_SEED_VERSION = "nezzura_demo_seed_version"

// Tema visual de la cuenta demo (gestor y catálogo público). Coincide con la
// clave de globals.css y con TEMA_CATALOGO_DEMO de demo/catalogo.ts.
const TEMA_DEMO = "coffe-brown"
// Tema que tenía el visitante antes de entrar a la demo: se restaura al salir
// para no dejarle el gestor pintado de café si venía de otro tema.
const CLAVE_TEMA_PREVIO = "nezzura_tema_antes_demo"

/** Escribe el tema en localStorage y en la cookie espejo del layout. */
function escribirTema(tema: string): void {
    try { localStorage.setItem("tema", tema) } catch { /* sin storage: el script del layout usa default */ }
    try { document.cookie = `tema=${tema};path=/;max-age=31536000;samesite=lax` } catch { /* sin cookies: solo aplica el atributo */ }
    try { document.documentElement.setAttribute("data-theme", tema) } catch { /* noop */ }
}

/**
 * Aplica Coffe brown al entrar a la demo. Guarda una sola vez el tema previo
 * del visitante (si vuelve a entrar a la demo no se pisa con coffe-brown).
 */
function aplicarTemaDemo(): void {
    try {
        const previoGuardado = localStorage.getItem(CLAVE_TEMA_PREVIO)
        const actual = localStorage.getItem("tema")
        if (!previoGuardado) {
            localStorage.setItem(CLAVE_TEMA_PREVIO, actual && actual !== TEMA_DEMO ? actual : "default")
        }
    } catch { /* sin storage no hay nada que recordar */ }
    escribirTema(TEMA_DEMO)
}

/** Restaura el tema previo del visitante al salir de la demo. */
function restaurarTemaPrevio(): void {
    try {
        const previo = localStorage.getItem(CLAVE_TEMA_PREVIO)
        if (previo) {
            escribirTema(previo)
            localStorage.removeItem(CLAVE_TEMA_PREVIO)
            return
        }
        if (localStorage.getItem("tema") === TEMA_DEMO) escribirTema("default")
    } catch { /* sin storage: se conserva el tema actual */ }
}

function versionSeedGuardada(): number | null {
    try {
        const crudo = localStorage.getItem(CLAVE_SEED_VERSION)
        if (crudo === null) return null
        const n = Number(crudo)
        return Number.isFinite(n) ? n : null
    } catch {
        return null
    }
}

function guardarVersionSeed(): void {
    try {
        localStorage.setItem(CLAVE_SEED_VERSION, String(DEMO_SEED_VERSION))
    } catch { /* sin storage el seed funciona; solo se re-sembrará la próxima vez */ }
}

async function asegurarDemoInterno(): Promise<void> {
    if (obtenerModo() !== "demo") return
    const hoy = hoyLocal()
    const db = abrirDB()
    // El perfil es la marca de "demo ya sembrada": si el visitante borra a
    // propósito todos los productos, no debemos re-sembrar y perder el resto
    // de sus cambios locales.
    const perfil = await db.perfil.get(1)
    const version = versionSeedGuardada()
    // Primera visita, DB borrada a mano o seed de una ambientación anterior:
    // se (re)siembra el negocio ficticio actual.
    if (!perfil || version !== DEMO_SEED_VERSION) {
        await sembrarDemo(db, hoy)
        guardarAnclaDemo(hoy)
        guardarVersionSeed()
        return
    }
    // Visitas posteriores: los datos locales se conservan, pero las fechas se
    // desplazan lo necesario para que «hoy» y «este mes» sigan teniendo datos.
    await asegurarFechasDemo(hoy)
}

/** Deja la demo lista para usarse (siembra o reancla fechas). Idempotente. */
export function asegurarDemo(): Promise<void> {
    if (reinicioEnCurso) return reinicioEnCurso
    if (!enCurso) {
        // La comparación `enCurso === p` evita que el finally de una promesa
        // vieja limpie la promesa nueva si hubo un reinicio en medio.
        const p = asegurarDemoInterno().finally(() => {
            if (enCurso === p) enCurso = null
        })
        enCurso = p
    }
    return enCurso
}

/**
 * Entra a la demo desde /login o /demo. La navegación es con recarga completa
 * a propósito: los proveedores (TenantContext, queries) deben montar ya en
 * modo demo, igual que hace el modo offline al activarse.
 */
export async function entrarDemo(destino = "/"): Promise<void> {
    if (!ponerModo("demo")) {
        throw new Error("Este navegador bloquea el almacenamiento local o las cookies; la demo necesita guardar sus datos en este dispositivo.")
    }
    try {
        await asegurarDemo()
        // Aislamiento: si en este navegador había una sesión real de Supabase,
        // se limpia solo en este dispositivo para que ningún código o request
        // accidental use su JWT mientras opera la demo local.
        try { await supabase.auth.signOut({ scope: "local" }) } catch { /* noop */ }
    } catch (e) {
        // Si el navegador no permite IndexedDB (p. ej. privacidad estricta),
        // no dejamos la cookie de modo puesta apuntando a una DB inexistente.
        ponerModo("nube")
        throw e
    }
    // La demo (gestor y su catálogo público) siempre se muestra en Coffe brown.
    aplicarTemaDemo()
    window.location.assign(destino)
}

/** Sale de la demo. La DB local, el ancla y el tema previo del visitante se conservan/restauran. */
export function salirDemo(): void {
    ponerModo("nube")
    restaurarTemaPrevio()
}

/** Borra los datos demo de este navegador y los vuelve a sembrar desde hoy. */
export async function reiniciarDemo(): Promise<void> {
    if (obtenerModo() !== "demo") return
    if (reinicioEnCurso) return reinicioEnCurso
    reinicioEnCurso = (async () => {
        const anterior = enCurso
        enCurso = null
        // Esperar cualquier siembra/anclaje en vuelo antes de borrar la DB.
        if (anterior) await anterior.catch(() => {})
        await borrarDBLocal()
        borrarAnclaDemo()
        await asegurarDemoInterno()
    })().finally(() => {
        reinicioEnCurso = null
    })
    return reinicioEnCurso
}
