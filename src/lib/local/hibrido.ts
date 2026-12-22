// ==============================================================================
// src/lib/local/hibrido.ts
// Modo OFFLINE HÍBRIDO (todos los planes): la app opera contra los repos
// locales (SQLite/Dexie) y la autenticación es la sesión Supabase. Al
// reconectar, la sincronización (repos/sync.ts) sube el delta de
// ventas/gastos/productos y baja los cambios hechos en la web.
//
// Qué guarda: el tenant_id en localStorage (offline no hay de dónde leerlo)
// y un id de dispositivo estable (namespace de las uids de la sync).
// La DB local es nezzura_local_<tenant_id>, la misma convención de siempre:
// los datos de una sesión anterior sobreviven y la primera sync los sube.
// ==============================================================================

import { ponerModo, obtenerModo, DEMO_TENANT_ID } from "./modo"

const CLAVE_TENANT = "nezzura_tenant_hibrido"
const CLAVE_EMPRESA = "nezzura_empresa_hibrido"
const CLAVE_PLAN = "nezzura_plan_hibrido"
const CLAVE_DISPOSITIVO = "nezzura_dispositivo"

/** Activa el modo offline híbrido. Requiere sesión de Supabase activa.
 * El plan se guarda para que la UI (features de plus, etc.) siga igual
 * mientras la app opera offline. */
export function activarModoOffline(tenantId: string, empresa: string, plan: string): void {
    try {
        localStorage.setItem(CLAVE_TENANT, tenantId)
        localStorage.setItem(CLAVE_EMPRESA, empresa || "")
        localStorage.setItem(CLAVE_PLAN, plan || "basico")
        ponerModo("local")
    } catch {
        // sin storage: no hay modo híbrido posible
    }
}

/** tenant_id del modo híbrido (null si no está activado / modo nube).
 *  En modo demo devuelve el tenant reservado "demo": su DB es
 *  nezzura_local_demo, aislada de cualquier negocio real. */
export function obtenerTenantIdHibrido(): string | null {
    const modo = obtenerModo()
    if (modo === "demo") return DEMO_TENANT_ID
    if (modo !== "local") return null
    try {
        return localStorage.getItem(CLAVE_TENANT)
    } catch {
        return null
    }
}

/** Nombre del negocio guardado al activar (solo para el perfil inicial). */
export function obtenerEmpresaHibrida(): string {
    try {
        return localStorage.getItem(CLAVE_EMPRESA) || ""
    } catch {
        return ""
    }
}

/** Plan guardado al activar (la UI lo usa mientras está offline). La demo
 *  enseña el plan Plus: es una cuenta de ejemplo, no un límite real. */
export function obtenerPlanHibrido(): string {
    if (obtenerModo() === "demo") return "plus"
    try {
        return localStorage.getItem(CLAVE_PLAN) || "basico"
    } catch {
        return "basico"
    }
}

/** Id estable de este dispositivo+tenant: namespace de las uids de sync
 * (dos dispositivos NUNCA generan la misma uid para filas distintas). */
export function obtenerIdDispositivo(): string {
    try {
        let id = localStorage.getItem(CLAVE_DISPOSITIVO)
        if (!id) {
            id = crypto.randomUUID().slice(0, 8)
            localStorage.setItem(CLAVE_DISPOSITIVO, id)
        }
        return id
    } catch {
        return "dev"
    }
}

/** Sale del modo offline de vuelta a la nube (limpia flag y cookie de modo). */
export function salirModoOffline(): void {
    try {
        localStorage.removeItem(CLAVE_TENANT)
        localStorage.removeItem(CLAVE_EMPRESA)
        localStorage.removeItem(CLAVE_PLAN)
    } catch { /* noop */ }
    ponerModo("nube")
}
