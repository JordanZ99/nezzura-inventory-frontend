// ==============================================================================
// src/lib/sesion-empleado.ts
// Estado de sesión de empleado en el navegador (migración 107).
//
// La credencial real vive en una cookie HttpOnly emitida por el backend
// (`api.nezzura.digital`), que JavaScript no puede leer. Aquí solo se maneja
// una cookie bandera NO sensible en el dominio del frontend
// (`nezzura_empleado=1`) para que el middleware de Next deje navegar las rutas
// protegidas sin una sesión Supabase (el servidor sigue siendo la frontera
// real: sin cookie HttpOnly la API responde 401).
// ==============================================================================

export const COOKIE_BANDERA_EMPLEADO = "nezzura_empleado"
export const EVENTO_SESION_EMPLEADO_PERDIDA = "nezzura:sesion-empleado-perdida"
export const RUTA_EMPLEADO = "/empleado"
export const RUTA_VINCULAR = "/vincular"
export const MAX_EDAD_BANDERA = 30 * 24 * 60 * 60 // 30 días

function esHttps(): boolean {
    return typeof window !== "undefined" && window.location.protocol === "https:"
}

export function tieneBanderaEmpleado(): boolean {
    if (typeof document === "undefined") return false
    try {
        return document.cookie
            .split(";")
            .some(parte => parte.trim() === `${COOKIE_BANDERA_EMPLEADO}=1`)
    } catch {
        return false
    }
}

export function marcarEmpleadoActivo(): void {
    if (typeof document === "undefined") return
    try {
        const secure = esHttps() ? "; secure" : ""
        document.cookie = `${COOKIE_BANDERA_EMPLEADO}=1; path=/; max-age=${MAX_EDAD_BANDERA}; samesite=lax${secure}`
    } catch { /* cookies deshabilitadas: la sesión no persiste */ }
}

export function limpiarBanderaEmpleado(): void {
    if (typeof document === "undefined") return
    try {
        const secure = esHttps() ? "; secure" : ""
        document.cookie = `${COOKIE_BANDERA_EMPLEADO}=; path=/; max-age=0; samesite=lax${secure}`
    } catch { /* noop */ }
}

/** Avisa a EmpleadoContext que el backend rechazó la sesión de empleado. */
export function notificarSesionEmpleadoPerdida(): void {
    if (typeof window === "undefined") return
    window.dispatchEvent(new CustomEvent(EVENTO_SESION_EMPLEADO_PERDIDA))
}

export function suscribirSesionEmpleadoPerdida(callback: () => void): () => void {
    if (typeof window === "undefined") return () => {}
    window.addEventListener(EVENTO_SESION_EMPLEADO_PERDIDA, callback)
    return () => window.removeEventListener(EVENTO_SESION_EMPLEADO_PERDIDA, callback)
}
