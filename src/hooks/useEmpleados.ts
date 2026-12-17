// ==============================================================================
// src/hooks/useEmpleados.ts
// Dominio "Empleados" (migraciones 091/092): nómina del negocio con rol del
// catálogo propio y PIN. Toda mutación invalida empleados Y roles: el conteo
// de asignados por rol y la pantalla de login deben reflejarse al instante.
// ==============================================================================

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { useTenant } from "@/contexts/TenantContext"
import { useToast } from "@/components/ui/Toast"

export interface DatosEmpleado {
    nombre: string
    pin: string
    rol_id?: string | null
    /** Clave legacy: solo fallback si no se envía rol_id. */
    rol?: string | null
}

export interface DatosActualizarEmpleado {
    nombre?: string
    pin?: string
    rol_id?: string | null
    rol?: string | null
    activo?: boolean
}

export function useEmpleados({ enabled = true }: { enabled?: boolean } = {}) {
    const { tenant } = useTenant()
    const { mostrarMsg } = useToast()
    const queryClient = useQueryClient()
    const tenantId = tenant?.tenant_id

    // `enabled` permite no disparar GET /empleados/ cuando el rol activo no
    // tiene el permiso `empleados` (el backend responde 403 y la UI solo
    // muestra la tarjeta de acceso restringido).
    const empleadosQuery = useQuery({
        queryKey: tenantId ? ["empleados", tenantId] : ["empleados", "sin-tenant"],
        queryFn: () => api.getEmpleados(),
        enabled: Boolean(tenantId) && enabled,
        // La lista se usa en el login de la tablet y en la gestión: un refresco
        // suave mantiene altas/bajas visibles sin recargar.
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

    return {
        empleados: empleadosQuery.data ?? [],
        cargando: enabled ? empleadosQuery.isLoading : false,
        recargar: invalidar,
        crear,
        actualizar,
        eliminar,
    }
}
