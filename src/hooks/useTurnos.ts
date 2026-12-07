// ==============================================================================
// src/hooks/useTurnos.ts
// Turnos de caja (Fase C): consulta del historial + acciones abrir/cerrar con
// arqueo. El cierre devuelve esperado/contado/diferencia para mostrar el
// resultado al cajero.
// ==============================================================================

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { api, type Turno } from "@/lib/api"
import { fmtMoneda } from "@/lib/formato"
import { useTenant } from "@/contexts/TenantContext"
import { useToast } from "@/components/ui/Toast"

export function useTurnos() {
    const { tenant } = useTenant()
    const { mostrarMsg } = useToast()
    const queryClient = useQueryClient()
    const tenantId = tenant?.tenant_id

    const turnosQuery = useQuery({
        queryKey: tenantId ? ["turnos", tenantId] : ["turnos", "sin-tenant"],
        queryFn: () => api.getTurnos(),
        enabled: Boolean(tenantId),
    })

    const turnoAbierto: Turno | null = turnosQuery.data?.find(t => t.estado === "Abierto") ?? null
    const historial: Turno[] = turnosQuery.data?.filter(t => t.estado === "Cerrado") ?? []

    function invalidar() {
        if (tenantId) queryClient.invalidateQueries({ queryKey: ["turnos", tenantId] })
    }

    async function abrir(montoApertura: number): Promise<boolean> {
        try {
            await api.abrirTurno(montoApertura)
            mostrarMsg(true, "Turno abierto")
            invalidar()
            return true
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
            return false
        }
    }

    async function cerrar(turnoId: string, efectivoContado: number, notas?: string) {
        try {
            const r = await api.cerrarTurno(turnoId, efectivoContado, notas)
            const signo = r.diferencia === 0 ? "cuadrado" : r.diferencia > 0 ? `sobrante +${fmtMoneda(r.diferencia)}` : `faltante -${fmtMoneda(Math.abs(r.diferencia))}`
            mostrarMsg(true, `Turno cerrado — esperado ${fmtMoneda(r.efectivo_esperado)}, contado ${fmtMoneda(r.efectivo_contado)} (${signo})`)
            invalidar()
            return r
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
            return null
        }
    }

    /** Edición amable de turnos: fondo (abierto) y corrección de arqueo (cerrado) */
    async function editar(turnoId: string, data: { monto_apertura?: number; efectivo_contado?: number; notas?: string | null }): Promise<boolean> {
        try {
            const r = await api.editarTurno(turnoId, data)
            if ("diferencia" in r && r.ok) {
                const signo = r.diferencia === 0 ? "cuadrado" : r.diferencia > 0 ? `sobrante +${fmtMoneda(r.diferencia)}` : `faltante -${fmtMoneda(Math.abs(r.diferencia))}`
                mostrarMsg(true, `Arqueo corregido — esperado ${fmtMoneda(r.efectivo_esperado)}, contado ${fmtMoneda(r.efectivo_contado)} (${signo})`)
            } else {
                mostrarMsg(true, "Turno actualizado")
            }
            invalidar()
            return true
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
            return false
        }
    }

    return { turnoAbierto, historial, cargando: turnosQuery.isPending, abrir, cerrar, editar }
}
