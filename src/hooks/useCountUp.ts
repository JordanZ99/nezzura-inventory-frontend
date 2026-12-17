// ==============================================================================
// src/hooks/useCountUp.ts
// Anima un número desde su valor visible actual hasta `target` con
// requestAnimationFrame y easing easeOutCubic.
//
// Se usa en las 4 KPIs de Estadísticas para que, cuando llegan los datos,
// el valor pase de 0 al real en lugar de saltar de golpe. Respeta
// prefers-reduced-motion (salta directo al valor final) y reinicia la
// animación si el objetivo cambia (p. ej. al cambiar el período contable).
// ==============================================================================

import { useEffect, useRef, useState } from "react"

export interface UseCountUpOptions {
    /** Duración total de la animación en ms (default 900). */
    duration?: number
    /** Retraso antes de empezar, para escalonar varias cards (default 0). */
    delay?: number
}

export function useCountUp(target: number, { duration = 900, delay = 0 }: UseCountUpOptions = {}): number {
    const [valor, setValor] = useState(0)
    const valorRef = useRef(0)
    const frameRef = useRef<number | null>(null)
    const timeoutRef = useRef<number | null>(null)

    useEffect(() => {
        const destino = Number.isFinite(target) ? target : 0

        const cancelar = () => {
            if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
            if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current)
            frameRef.current = null
            timeoutRef.current = null
        }

        cancelar()

        if (typeof window === "undefined") return
        const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches

        if (sinMovimiento || duration <= 0 || valorRef.current === destino) {
            valorRef.current = destino
            setValor(destino)
            return cancelar
        }

        // Si el objetivo vuelve a 0 (inicio de carga o cambio de rango),
        // saltamos directo para no gastar una animación yendo a cero.
        if (destino === 0) {
            valorRef.current = 0
            setValor(0)
            return cancelar
        }

        const inicio = valorRef.current

        const ejecutar = () => {
            const t0 = performance.now()
            const tick = (ahora: number) => {
                // Clamp a [0,1]: el timestamp de rAF puede ser levemente anterior
                // a performance.now() del primer frame y dar un progreso negativo.
                const progreso = Math.max(0, Math.min(1, (ahora - t0) / duration))
                const eased = 1 - Math.pow(1 - progreso, 3)
                const actual = inicio + (destino - inicio) * eased
                valorRef.current = actual
                setValor(actual)
                if (progreso < 1) {
                    frameRef.current = requestAnimationFrame(tick)
                } else {
                    valorRef.current = destino
                    setValor(destino)
                    frameRef.current = null
                }
            }
            frameRef.current = requestAnimationFrame(tick)
        }

        if (delay > 0) timeoutRef.current = window.setTimeout(ejecutar, delay)
        else ejecutar()

        return cancelar
    }, [target, duration, delay])

    return valor
}
