// ==============================================================================
// src/lib/api/empleados.ts
// API de gestión de empleados y de sus dispositivos vinculados (migración 107).
// El login con passkey/QR vive en ./authEmpleado.ts (endpoints públicos).
// ==============================================================================

import { request } from "./client"
import type { DispositivoEmpleado, Empleado, InvitacionEmpleado } from "@/types"

export const empleadosApi = {
    getEmpleados: () => request<Empleado[]>("/empleados/"),

    crearEmpleado: (data: {
        nombre: string
        rol_id?: string | null
        rol?: string | null
    }) =>
        request<{ ok: boolean; empleado: Empleado }>("/empleados/", {
            method: "POST",
            body: JSON.stringify(data),
        }),

    actualizarEmpleado: (id: string, data: {
        nombre?: string
        rol_id?: string | null
        rol?: string | null
        activo?: boolean
    }) =>
        request<{ ok: boolean; empleado: Empleado }>(`/empleados/${id}`, {
            method: "PATCH",
            body: JSON.stringify(data),
        }),

    eliminarEmpleado: (id: string) =>
        request<{ ok: boolean; id: string }>(`/empleados/${id}`, { method: "DELETE" }),

    /** Genera un QR de un solo uso para vincular un teléfono a este empleado. */
    crearInvitacionEmpleado: (id: string) =>
        request<InvitacionEmpleado>(`/empleados/${id}/invitaciones`, { method: "POST" }),

    getDispositivosEmpleado: (id: string) =>
        request<{ ok: boolean; dispositivos: DispositivoEmpleado[] }>(
            `/empleados/${id}/dispositivos`,
        ),

    revocarDispositivoEmpleado: (empleadoId: string, dispositivoId: string) =>
        request<{ ok: boolean; id: string }>(
            `/empleados/${empleadoId}/dispositivos/${dispositivoId}`,
            { method: "DELETE" },
        ),
}
