// ==============================================================================
// src/lib/local/modo.ts
// Interruptor nube/local/demo.
//   - "local": modo offline híbrido del dueño (DB local + sync con Supabase).
//   - "demo": cuenta de ejemplo 100 % local y por navegador (sin Supabase, sin
//     sync y sin tocar el backend). Usa los mismos repos locales sobre su
//     propia DB `nezzura_local_demo`.
//
// El flag vive en localStorage (accesible desde el cliente siempre) y se
// espeja en una cookie (leíble por el middleware edge de Next: es su única
// forma de dejar pasar rutas de un usuario SIN sesión Supabase).
// ==============================================================================

export type Modo = "nube" | "local" | "demo"

export const CLAVE_MODO = "nezzura_modo"
export const COOKIE_MODO = "nezzura_modo"

/** tenant_id reservado para la demo: nombre de su DB local (nezzura_local_demo). */
export const DEMO_TENANT_ID = "demo"

export function obtenerModo(): Modo {
    if (typeof window === "undefined") return "nube"
    try {
        const valor = localStorage.getItem(CLAVE_MODO)
        return valor === "local" || valor === "demo" ? valor : "nube"
    } catch {
        return "nube"
    }
}

export function ponerModo(modo: Modo): void {
    try {
        if (modo === "local" || modo === "demo") {
            localStorage.setItem(CLAVE_MODO, modo)
            // Para el middleware (server/edge): cookie de 1 año, sin HttpOnly
            // porque la escribe JS. El middleware solo usa su EXISTENCIA.
            document.cookie = `${COOKIE_MODO}=${modo};path=/;max-age=31536000;samesite=lax`
        } else {
            localStorage.removeItem(CLAVE_MODO)
            document.cookie = `${COOKIE_MODO}=;path=/;max-age=0`
        }
    } catch {
        // Sin storage disponible: no hay modo local/demo posible
    }
}
