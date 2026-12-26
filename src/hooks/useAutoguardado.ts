"use client"
// ==============================================================================
// src/hooks/useAutoguardado.ts
// Autoguardado unificado de Ajustes (patrón apps sociales):
//   - selects, switches y toggles → guardar inmediato
//   - campos de texto → debounce de 650 ms
//   - los cambios que llegan mientras hay una petición en vuelo se acumulan
//     y se envían al terminar (nunca se pisan ni se pierden)
//   - al desmontar la página se hace flush de lo pendiente para no perder
//     lo último escrito al navegar a otra subpágina
// El estado ("guardando" / "guardado" / "error") se muestra en la cabecera
// con <EstadoGuardado />, así el usuario siempre sabe si quedó persistido.
// ==============================================================================

import { useCallback, useEffect, useRef, useState } from "react"

export type EstadoGuardadoValor = "inactivo" | "guardando" | "guardado" | "error"

interface OpcionesAutoguardado {
    /** Milisegundos de espera antes de guardar (solo si no es inmediato). */
    demora?: number
    /** Se llama si el guardado falla (p. ej. mostrar toast o revertir estado). */
    onError?: (error: unknown) => void
}

export function useAutoguardado<T extends Record<string, unknown>>(
    guardar: (cambios: Partial<T>) => Promise<void>,
    { demora = 650, onError }: OpcionesAutoguardado = {},
) {
    const [estado, setEstado] = useState<EstadoGuardadoValor>("inactivo")

    // Refs estables: el hook no debe re-crear timers ni repetir efectos cuando
    // el componente re-renderiza con una nueva closure de `guardar`.
    const guardarRef = useRef(guardar)
    guardarRef.current = guardar
    const onErrorRef = useRef(onError)
    onErrorRef.current = onError

    const pendiente = useRef<Partial<T>>({})
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const enVuelo = useRef(false)
    const montado = useRef(true)

    const ejecutar = useCallback(async () => {
        if (enVuelo.current) return
        const cambios = pendiente.current
        if (Object.keys(cambios).length === 0) return
        pendiente.current = {}
        enVuelo.current = true
        if (montado.current) setEstado("guardando")
        try {
            await guardarRef.current(cambios)
            enVuelo.current = false
            if (!montado.current) return
            if (Object.keys(pendiente.current).length > 0) {
                // Llegaron más cambios mientras se guardaba: encadenar.
                void ejecutar()
            } else {
                setEstado("guardado")
            }
        } catch (error) {
            enVuelo.current = false
            if (!montado.current) return
            onErrorRef.current?.(error)
            if (Object.keys(pendiente.current).length > 0) {
                void ejecutar()
            } else {
                setEstado("error")
            }
        }
    }, [])

    /**
     * Encola cambios. `inmediato=true` guarda ya (switches/selectores);
     * si no, reinicia el debounce con los cambios acumulados.
     */
    const programar = useCallback((cambios: Partial<T>, inmediato = false) => {
        pendiente.current = { ...pendiente.current, ...cambios }
        if (timer.current) {
            clearTimeout(timer.current)
            timer.current = null
        }
        if (montado.current) setEstado("guardando")
        if (inmediato) {
            void ejecutar()
            return
        }
        timer.current = setTimeout(() => {
            timer.current = null
            void ejecutar()
        }, demora)
    }, [demora, ejecutar])

    /** Fuerza el guardado de lo pendiente (p. ej. al salir de un input). */
    const flush = useCallback(() => {
        if (timer.current) {
            clearTimeout(timer.current)
            timer.current = null
        }
        void ejecutar()
    }, [ejecutar])

    /**
     * Descarta cambios pendientes de campos concretos (p. ej. el usuario
     * vació un campo obligatorio y no debe guardarse el valor anterior que
     * seguía en el debounce).
     */
    const cancelarCampos = useCallback((campos: (keyof T)[]) => {
        let cambio = false
        for (const campo of campos) {
            if (campo in pendiente.current) {
                delete pendiente.current[campo]
                cambio = true
            }
        }
        if (cambio && Object.keys(pendiente.current).length === 0 && timer.current) {
            clearTimeout(timer.current)
            timer.current = null
            if (montado.current) setEstado("inactivo")
        }
    }, [])

    useEffect(() => {
        montado.current = true
        return () => {
            montado.current = false
            if (timer.current) clearTimeout(timer.current)
            // Flush best-effort al navegar: si el usuario escribió y salió de
            // la subpágina antes del debounce, el último valor no se pierde.
            const cambios = pendiente.current
            if (Object.keys(cambios).length > 0) {
                pendiente.current = {}
                try {
                    void guardarRef.current(cambios).catch(() => { /* sin UI al desmontar */ })
                } catch { /* error síncrono al desmontar */ }
            }
        }
    }, [])

    return { estado, programar, flush, cancelarCampos, setEstado }
}
