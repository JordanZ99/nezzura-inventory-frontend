// ==============================================================================
// src/lib/local/demo/index.ts
// Ciclo de vida de la cuenta demo (100 % en el navegador del visitante):
//
//   entrarDemo()    → activa el modo demo, siembra (o reancla fechas) y navega.
//   salirDemo()     → vuelve a modo nube conservando la DB demo de ESTE navegador
//                     (si vuelve, sus cambios locales siguen ahí).
//   asegurarDemo()  → idempotente: siembra si está vacía; si ya hay datos,
//                     desplaza las fechas los días transcurridos desde el ancla.
//   reiniciarDemo() → borra la DB demo y vuelve a sembrar desde cero (hoy).
//
// Nada de esto llama al backend ni a Supabase: cada navegador tiene su propia
// copia en IndexedDB (`nezzura_local_demo`).
// ==============================================================================

import { abrirDB, borrarDBLocal } from "../db"
import { DEMO_TENANT_ID, obtenerModo, ponerModo } from "../modo"
import {
    asegurarFechasDemo, borrarAnclaDemo, guardarAnclaDemo, hoyLocal,
} from "./fechas"
import { sembrarDemo } from "./seed"

export { DEMO_TENANT_ID }

let enCurso: Promise<void> | null = null

async function asegurarDemoInterno(): Promise<void> {
    if (obtenerModo() !== "demo") return
    const hoy = hoyLocal()
    const db = abrirDB()
    const productos = await db.productos.count()
    if (productos === 0) {
        // Primera visita (o DB borrada a mano): sembrar el negocio ficticio.
        await sembrarDemo(db, hoy)
        guardarAnclaDemo(hoy)
        return
    }
    // Visitas posteriores: los datos locales se conservan, pero las fechas se
    // desplazan lo necesario para que «hoy» y «este mes» sigan teniendo datos.
    await asegurarFechasDemo(hoy)
}

/** Deja la demo lista para usarse (siembra o reancla fechas). Idempotente. */
export function asegurarDemo(): Promise<void> {
    if (!enCurso) {
        enCurso = asegurarDemoInterno().finally(() => { enCurso = null })
    }
    return enCurso
}

/**
 * Entra a la demo desde /login o /demo. La navegación es con recarga completa
 * a propósito: los proveedores (TenantContext, queries) deben montar ya en
 * modo demo, igual que hace el modo offline al activarse.
 */
export async function entrarDemo(destino = "/"): Promise<void> {
    ponerModo("demo")
    try {
        await asegurarDemo()
    } catch (e) {
        // Si el navegador no permite IndexedDB (p. ej. privacidad estricta),
        // no dejamos la cookie de modo puesta apuntando a una DB inexistente.
        ponerModo("nube")
        throw e
    }
    window.location.assign(destino)
}

/** Sale de la demo. La DB local y el ancla se conservan para la próxima visita. */
export function salirDemo(): void {
    ponerModo("nube")
}

/** Borra los datos demo de este navegador y los vuelve a sembrar desde hoy. */
export async function reiniciarDemo(): Promise<void> {
    if (obtenerModo() !== "demo") return
    await borrarDBLocal()
    borrarAnclaDemo()
    enCurso = null
    await asegurarDemo()
}
