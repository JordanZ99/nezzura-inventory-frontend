// ==============================================================================
// src/hooks/useEmpleados.ts
// Dominio "Empleados" del modo restaurante (migración 091): nómina del negocio
// con rol y PIN. Toda mutación invalida la query del tenant para que la
// pantalla de login y la lista reflejen el alta/edición al instante.
// ==============================================================================

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { useTenant } from "@/contexts/TenantContext"
import { useToast } from "@/components/ui/Toast"
import type { RolEmpleado } from "@/types"

export function useEmpleados() {
    const { tenant } = useTenant()
    const { mostrarMsg } = useToast()
    const queryClient = useQueryClient()
    const tenantId = tenant?.tenant_id

    const empleadosQuery = useQuery({
        queryKey: tenantId ? ["empleados", tenantId] : ["empleados", "sin-tenant"],
        queryFn: () => api.getEmpleados(),
        enabled: Boolean(tenantId),
        // La lista se usa en el login de la tablet y en la gestión: un refresco
        // suave mantiene altas/bajas visibles sin recargar.
        refetchInterval: 60_000,
    })

    function invalidar() {
        if (tenantId) queryClient.invalidateQueries({ queryKey: ["empleados", tenantId] })
    }

    async function crear(data: { nombre: string; pin: string; rol: RolEmpleado }): Promise<boolean> {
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

    async function actualizar(
        id: string,
        data: { nombre?: string; pin?: string; rol?: RolEmpleado; activo?: boolean }
    ): Promise<boolean> {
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

    return {
        empleados: empleadosQuery.data ?? [],
        cargando: empleadosQuery.isPending,
        recargar: invalidar,
        crear,
        actualizar,
        eliminar,
    }
}
