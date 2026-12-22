"use client"
// ==============================================================================
// src/hooks/useAnalisisInteligente.ts
// Estado del Análisis Inteligente: se dispara bajo demanda (no al abrir la
// página) y expone los estados que ve el usuario: cargando → reporte / error.
// - ocultar(): pliega el panel sin perder el reporte (reabrirlo es gratis).
// - cerrar(): además descarta el reporte (se usa al salir del período).
// - Al cambiar el período el reporte viejo deja de corresponder y se limpia.
// ==============================================================================

import { useCallback, useEffect, useState } from "react"
import { ApiError, api } from "@/lib/api"
import type { AnalisisInteligente as Analisis } from "@/types"

export function useAnalisisInteligente(rango: { desde?: string; hasta?: string; todo: boolean }) {
    const [datos, setDatos] = useState<Analisis | null>(null)
    const [cargando, setCargando] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [abierto, setAbierto] = useState(false)

    const generar = useCallback(async () => {
        setCargando(true)
        setError(null)
        setAbierto(true)
        try {
            const r = await api.getAnalisis({ desde: rango.desde, hasta: rango.hasta, todo: rango.todo })
            setDatos(r)
        } catch (e) {
            setError(e instanceof ApiError ? e.message : "error inesperado")
        } finally {
            setCargando(false)
        }
    }, [rango.desde, rango.hasta, rango.todo])

    /** Vuelve a mostrar el panel con el reporte ya calculado (sin regenerar). */
    const mostrar = useCallback(() => setAbierto(true), [])

    /** Pliega el panel pero conserva el reporte ya calculado. */
    const ocultar = useCallback(() => setAbierto(false), [])

    /** Descarta el reporte (p. ej. si cambia el período o el usuario lo cierra del todo). */
    const cerrar = useCallback(() => {
        setAbierto(false)
        setDatos(null)
        setError(null)
    }, [])

    // El reporte es de un período concreto: si el rango cambia, no debe quedar
    // abierto mostrando cifras de otro período.
    useEffect(() => {
        setDatos(null)
        setError(null)
        setAbierto(false)
    }, [rango.desde, rango.hasta, rango.todo])

    return { datos, cargando, error, abierto, generar, mostrar, ocultar, cerrar }
}
