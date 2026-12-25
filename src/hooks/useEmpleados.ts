// ==============================================================================
// src/hooks/useEmpleados.ts
// Dominio "Empleados" (migración 107): nómina del negocio con rol del catálogo
// propio y dispositivos vinculados. Toda mutación invalida empleados Y roles.
// ==============================================================================

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { useTenant } from "@/contexts/TenantContext"
import { useToast } from "@/components/ui/Toast"
import type { DispositivoEmpleado, InvitacionEmpleado } from "@/types"

export interface DatosEmpleado {
    nombre: string
    rol_id?: string | null
    /** Clave legacy: solo fallback si no se envía rol_id. */
    rol?: string | null
}

export interface DatosActualizarEmpleado {
    nombre?: string
    rol_id?: string | null
    rol?: string | null
    activo?: boolean
}

export function useEmpleados({ enabled = true }: { enabled?: boolean } = {}) {
    const { tenant } = useTenant()
    const { mostrarMsg } = useToast()
    const queryClient = useQueryClient()
    const tenantId = tenant?.tenant_id

    const empleadosQuery = useQuery({
        queryKey: tenantId ? ["empleados", tenantId] : ["empleados", "sin-tenant"],
        queryFn: () => api.getEmpleados(),
        enabled: Boolean(tenantId) && enabled,
        refetchInterval: 60_000,
    })

    function invalidar() {
        if (!tenantId) return
        queryClient.invalidateQueries({ queryKey: ["empleados", tenantId] })
        queryClient.invalidateQueries({ queryKey: ["roles", tenantId] })
    }

    async function crear(data: DatosEmpleado): Promise<boolean> {
        try {
            await api.crearEmpleado(data)
            mostrarMsg(true, `Empleado "${data.nombre}" creado`)
            invalidar()
            return true
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al crear el empleado"}`)
            return false
        }
    }

    async function actualizar(id: string, data: DatosActualizarEmpleado): Promise<boolean> {
        try {
            await api.actualizarEmpleado(id, data)
            mostrarMsg(true, "Empleado actualizado")
            invalidar()
            return true
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al actualizar el empleado"}`)
            return false
        }
    }

    async function eliminar(id: string): Promise<boolean> {
        try {
            await api.eliminarEmpleado(id)
            mostrarMsg(true, "Empleado eliminado")
            invalidar()
            return true
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al eliminar el empleado"}`)
            return false
        }
    }

    async function crearInvitacion(id: string): Promise<InvitacionEmpleado | null> {
        try {
            return await api.crearInvitacionEmpleado(id)
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al generar el código QR"}`)
            return null
        }
    }

    async function getDispositivos(id: string): Promise<DispositivoEmpleado[]> {
        try {
            const res = await api.getDispositivosEmpleado(id)
            return res.dispositivos || []
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al cargar los dispositivos"}`)
            return []
        }
    }

    async function revocarDispositivo(empleadoId: string, dispositivoId: string): Promise<boolean> {
        try {
            await api.revocarDispositivoEmpleado(empleadoId, dispositivoId)
            mostrarMsg(true, "Dispositivo revocado — ya no podrá iniciar sesión")
            invalidar()
            return true
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al revocar el dispositivo"}`)
            return false
        }
    }

    return {
        empleados: empleadosQuery.data ?? [],
        cargando: enabled ? empleadosQuery.isLoading : false,
        recargar: invalidar,
        crear,
        actualizar,
        eliminar,
        crearInvitacion,
        getDispositivos,
        revocarDispositivo,
    }
}
