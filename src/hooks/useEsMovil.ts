// ==============================================================================
// src/hooks/useEsMovil.ts
// Detecta si el viewport es móvil (por defecto < 768px) escuchando matchMedia.
// Se usa en el CRM para cambiar la tabla de clientes por tarjetas apiladas.
// ==============================================================================

import { useEffect, useState } from "react"

export function useEsMovil(maxWidth = 767): boolean {
    const query = `(max-width: ${maxWidth}px)`
    const [esMovil, setEsMovil] = useState(() => (
        typeof window !== "undefined" && window.matchMedia(query).matches
    ))

    useEffect(() => {
        const mq = window.matchMedia(`(max-width: ${maxWidth}px)`)
        const actualizar = () => setEsMovil(mq.matches)
        actualizar()
        mq.addEventListener?.("change", actualizar)
        return () => mq.removeEventListener?.("change", actualizar)
    }, [maxWidth])

    return esMovil
}
