// ==============================================================================
// src/lib/sesion-empleado.ts
// Credenciales de la sesión de EMPLEADO en la tablet (migración 094).
//
// ── Por qué separado del snapshot ──
// El backend emite un token opaco al validar el PIN (POST /empleados/verificar)
// y lo exige en la cabecera `X-Empleado-Sesion` junto al JWT de Supabase. El
// token vive en su propia clave `pos_empleado_token:{tenant_id}` para que
// `client.ts` lo encuentre al vuelo a partir del `sub` del JWT (que es el
// tenant_id) sin depender de React. El snapshot del rol sigue en
// `pos_empleado:{tenant_id}` solo para pintar la UI.
//
// ── Evento de sesión perdida ──
// Cuando el backend responde 401 SESION_EMPLEADO_REQUERIDA / EXPIRADA,
// `client.ts` limpia estas claves y dispara un evento de ventana para que
// EmpleadoContext vuelva a mostrar la pantalla de PIN sin recargar.
// ==============================================================================

export const CABECERA_SESION_EMPLEADO = "X-Empleado-Sesion"
export const EVENTO_SESION_EMPLEADO_PERDIDA = "nezzura:sesion-empleado-perdida"

const PREFIJO_TOKEN = "pos_empleado_token:"
const PREFIJO_SNAPSHOT = "pos_empleado:"

/** Clave de localStorage del snapshot del rol para un tenant. */
export function claveSnapshotEmpleado(tenantId: string): string {
    return `${PREFIJO_SNAPSHOT}${tenantId}`
}

function claveToken(tenantId: string): string {
    return `${PREFIJO_TOKEN}${tenantId}`
}

export function guardarTokenEmpleado(tenantId: string, token: string): void {
    try {
        localStorage.setItem(claveToken(tenantId), token)
    } catch { /* storage deshabilitado: la sesión vivirá solo en memoria */ }
}

export function leerTokenEmpleado(tenantId: string): string | null {
    try {
        return localStorage.getItem(claveToken(tenantId))
    } catch {
        return null
    }
}

export function borrarTokenEmpleado(tenantId: string): void {
    try {
        localStorage.removeItem(claveToken(tenantId))
    } catch { /* noop */ }
}

/**
 * Limpia token y snapshot del empleado de un tenant. Se usa al expirar la
 * sesión en servidor (401) y al cerrar sesión.
 */
export function limpiarSesionEmpleadoLocal(tenantId: string): void {
    try {
        localStorage.removeItem(claveToken(tenantId))
        localStorage.removeItem(claveSnapshotEmpleado(tenantId))
    } catch { /* noop */ }
}

/**
 * Lee el `sub` del JWT de Supabase sin verificar firma (el servidor ya valida
 * firma y audiencia; aquí solo sirve para elegir qué token de empleado enviar).
 */
export function tenantIdDelJwt(jwt: string | null | undefined): string | null {
    if (!jwt) return null
    try {
        const parte = jwt.split(".")[1]
        if (!parte) return null
        const base64 = parte.replace(/-/g, "+").replace(/_/g, "/")
        const relleno = "=".repeat((4 - (base64.length % 4)) % 4)
        const payload = JSON.parse(atob(base64 + relleno)) as { sub?: unknown }
        return typeof payload.sub === "string" && payload.sub ? payload.sub : null
    } catch {
        return null
    }
}

/** Avisa a EmpleadoContext que la sesión de servidor ya no es válida. */
export function notificarSesionEmpleadoPerdida(): void {
    if (typeof window === "undefined") return
    window.dispatchEvent(new CustomEvent(EVENTO_SESION_EMPLEADO_PERDIDA))
}

/** Suscripción al evento de sesión perdida (devuelve el unsubscribe). */
export function suscribirSesionEmpleadoPerdida(callback: () => void): () => void {
    if (typeof window === "undefined") return () => {}
    const listener = () => callback()
    window.addEventListener(EVENTO_SESION_EMPLEADO_PERDIDA, listener)
    return () => window.removeEventListener(EVENTO_SESION_EMPLEADO_PERDIDA, listener)
}
