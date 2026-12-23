"use client"
// ==============================================================================
// src/hooks/useCierreConAtras.ts
// Enlaza un overlay (modal de producto, drawer de canasta) con el historial del
// navegador para que el botón/gesto "atrás" de un teléfono lo CIERRE en vez de
// abandonar la página del catálogo.
//
// Cómo funciona:
//   - Al abrirse el overlay se empuja una entrada en el historial SIN cambiar
//     la URL. Esa entrada lleva un token propio en `history.state`.
//   - Si el usuario pulsa "atrás", el navegador saca esa entrada y dispara
//     `popstate`: como el token activo ya no está en `event.state`, llamamos a
//     `onCerrar()` y la página del menú sigue montada (scroll y estado intactos).
//   - Si el overlay se cierra por la UI (X, tocar el fondo, Escape), consumimos
//     con `history.back()` la entrada que habíamos empujado; así el siguiente
//     "atrás" sale del menú de una sola vez (sin un "atrás fantasma").
//   - El token se conserva mientras el overlay siga abierto: cambiar de
//     platillo con las flechas no acumula entradas en el historial.
// ==============================================================================

import { useEffect, useRef } from "react"

/** Clave propia dentro de `history.state`. Se conserva el resto del estado
 *  (Next.js guarda su propia información ahí) para no romper la navegación. */
const CLAVE_ESTADO = "__catalogoOverlay"

let secuencia = 0

interface EstadoConOverlay {
    [CLAVE_ESTADO]?: string
    [key: string]: unknown
}

function leerEstado(): EstadoConOverlay {
    const actual = window.history.state
    return actual && typeof actual === "object" ? (actual as EstadoConOverlay) : {}
}

/**
 * @param abierto  true mientras el overlay esté visible
 * @param onCerrar callback que lo cierra (se lee por ref para no re-suscribir)
 */
export function useCierreConAtras(abierto: boolean, onCerrar: () => void) {
    const onCerrarRef = useRef(onCerrar)
    useEffect(() => {
        onCerrarRef.current = onCerrar
    }, [onCerrar])

    // Token de la entrada de historial que este overlay empujó (null = cerrado).
    const tokenRef = useRef<string | null>(null)
    // "atrás" que nosotros mismos disparamos al cerrar por UI: su popstate es
    // asíncrono y debe ignorarse (si no, un cierre + reapertura rápida cerraría
    // el overlay nuevo sin que el usuario lo pidiera).
    const retrocesosPendientesRef = useRef(0)

    // Abrir: empujar la entrada una sola vez por apertura.
    // Cerrar desde la UI: consumir esa entrada con history.back().
    useEffect(() => {
        if (typeof window === "undefined") return

        if (abierto) {
            if (tokenRef.current) return
            const token = `overlay-${Date.now()}-${++secuencia}`
            tokenRef.current = token
            window.history.pushState({ ...leerEstado(), [CLAVE_ESTADO]: token }, "")
            return
        }

        const token = tokenRef.current
        if (!token) return
        tokenRef.current = null
        // Solo retrocedemos si la entrada actual sigue siendo la nuestra. Si el
        // cierre vino de un "atrás" del usuario, esa entrada ya no está y no
        // debemos tocar el historial (evita salir del menú por accidente).
        if (leerEstado()[CLAVE_ESTADO] === token) {
            retrocesosPendientesRef.current += 1
            window.history.back()
        }
    }, [abierto])

    // Botón/gesto "atrás" del navegador: cerrar sin navegar.
    useEffect(() => {
        if (typeof window === "undefined") return

        const onPopState = (e: PopStateEvent) => {
            // Consumir el popstate del history.back() que disparamos nosotros.
            if (retrocesosPendientesRef.current > 0) {
                retrocesosPendientesRef.current -= 1
                return
            }
            const token = tokenRef.current
            if (!token) return
            const estado = e.state && typeof e.state === "object" ? (e.state as EstadoConOverlay) : null
            // Si el estado al que llegamos es el de este overlay, no lo cerramos
            // (útil si hay overlays apilados y el "atrás" cerró solo el de arriba).
            if (estado && estado[CLAVE_ESTADO] === token) return
            tokenRef.current = null
            onCerrarRef.current()
        }

        window.addEventListener("popstate", onPopState)
        return () => window.removeEventListener("popstate", onPopState)
    }, [])

    // Desmontaje con el overlay abierto (p. ej. navegación fuera del catálogo):
    // retirar la entrada pendiente para no dejar basura en el historial.
    useEffect(() => {
        return () => {
            const token = tokenRef.current
            if (!token) return
            tokenRef.current = null
            if (leerEstado()[CLAVE_ESTADO] === token) {
                retrocesosPendientesRef.current += 1
                window.history.back()
            }
        }
    }, [])
}
