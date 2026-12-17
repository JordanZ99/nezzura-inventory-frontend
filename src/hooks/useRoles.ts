// ==============================================================================
// src/hooks/useRoles.ts
// Dominio "Roles configurables" (migración 092): catálogo propio del tenant
// con permisos, interfaz ordenada y pantalla de inicio. Las mutaciones
// invalidan roles y empleados (así se actualizan los conteos de asignados y
// el rol visible en la tarjeta de cada empleado).
// ==============================================================================

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { useTenant } from "@/contexts/TenantContext"
import { useToast } from "@/components/ui/Toast"
import type { ActualizarRol, NuevoRol } from "@/types"

export function useRoles({ enabled = true }: { enabled?: boolean } = {}) {
    const { tenant } = useTenant()
    const { mostrarMsg } = useToast()
    const queryClient = useQueryClient()
    const tenantId = tenant?.tenant_id

    // `enabled` evita GET /roles/ si el rol activo no tiene permiso `empleados`.
    const rolesQuery = useQuery({
        queryKey: tenantId ? ["roles", tenantId] : ["roles", "sin-tenant"],
        queryFn: () => api.getRoles(),
        enabled: Boolean(tenantId) && enabled,
        refetchInterval: 60_000,
    })

    function invalidar() {
        if (!tenantId) return
        queryClient.invalidateQueries({ queryKey: ["roles", tenantId] })
        queryClient.invalidateQueries({ queryKey: ["empleados", tenantId] })
    }

    async function crear(data: NuevoRol): Promise<boolean> {
        try {
            await api.crearRol(data)
            mostrarMsg(true, `Rol "${data.nombre}" creado`)
            invalidar()
            return true
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al crear el rol"}`)
            return false
        }
    }

    async function actualizar(id: string, data: ActualizarRol): Promise<boolean> {
        try {
            await api.actualizarRol(id, data)
            mostrarMsg(true, "Rol actualizado")
            invalidar()
            return true
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al actualizar el rol"}`)
            return false
        }
    }

    async function eliminar(id: string): Promise<boolean> {
        try {
            await api.eliminarRol(id)
            mostrarMsg(true, "Rol eliminado")
            invalidar()
            return true
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error al eliminar el rol"}`)
            return false
        }
    }

    return {
        roles: rolesQuery.data ?? [],
        cargando: enabled ? rolesQuery.isLoading : false,
        recargar: invalidar,
        crear,
        actualizar,
        eliminar,
    }
}
