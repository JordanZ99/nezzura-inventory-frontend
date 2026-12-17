// ==============================================================================
// src/lib/api/roles.ts
// API de roles configurables por tenant (migración 092). El tenant_id sale del
// JWT en el backend; las mutaciones devuelven {ok, rol|id}.
// ==============================================================================

import { request } from "./client"
import type { ActualizarRol, NuevoRol, RolTenant } from "@/types"

export const rolesApi = {
    getRoles: () => request<RolTenant[]>("/roles/"),

    crearRol: (data: NuevoRol) =>
        request<{ ok: boolean; rol: RolTenant }>("/roles/", {
            method: "POST",
            body: JSON.stringify(data),
        }),

    actualizarRol: (id: string, data: ActualizarRol) =>
        request<{ ok: boolean; rol: RolTenant }>(`/roles/${id}`, {
            method: "PATCH",
            body: JSON.stringify(data),
        }),

    eliminarRol: (id: string) =>
        request<{ ok: boolean; id: string }>(`/roles/${id}`, { method: "DELETE" }),
}
