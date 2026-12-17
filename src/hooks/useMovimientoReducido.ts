// ==============================================================================
// src/hooks/useMovimientoReducido.ts
// Lee prefers-reduced-motion y se actualiza si cambia mientras la app está abierta.
// Lo usan las gráficas y los componentes con animaciones (SlidingPills, etc.).
// ==============================================================================

import { useEffect, useState } from "react"

export function useMovimientoReducido(): boolean {
    const [reducido, setReducido] = useState(false)

    useEffect(() => {
        const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
        const actualizar = () => setReducido(mq.matches)
        actualizar()
        mq.addEventListener?.("change", actualizar)
        return () => mq.removeEventListener?.("change", actualizar)
    }, [])

    return reducido
}
