// ==============================================================================
// src/hooks/useSubTabUrl.ts
// Sincroniza la sub-vista activa de una pestaña de Estadísticas con ?sub= para
// que el estado sobreviva a un refresco, se pueda compartir por enlace y
// responda a atrás/adelante. Si el valor de la URL no es válido (o el rol no
// lo permite) cae al valor por defecto sin romper la vista.
// ==============================================================================

import { useCallback, useEffect, useState } from "react"

export function useSubTabUrl<T extends string>(permitidos: readonly T[], porDefecto: T) {
    const [valor, setValor] = useState<T>(porDefecto)

    // Lee la URL al montar y en cada navegación del historial.
    useEffect(() => {
        const leer = () => {
            const pedido = new URLSearchParams(window.location.search).get("sub")
            setValor(pedido && (permitidos as readonly string[]).includes(pedido) ? (pedido as T) : porDefecto)
        }
        leer()
        window.addEventListener("popstate", leer)
        return () => window.removeEventListener("popstate", leer)
    }, [permitidos, porDefecto])

    const cambiar = useCallback((nuevo: T) => {
        setValor(nuevo)
        const url = new URL(window.location.href)
        if (nuevo === porDefecto) url.searchParams.delete("sub")
        else url.searchParams.set("sub", nuevo)
        window.history.replaceState(null, "", url.toString())
    }, [porDefecto])

    return [valor, cambiar] as const
}
