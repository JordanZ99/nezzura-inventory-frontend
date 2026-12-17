import { request } from "./client"
import type { Empleado, RespuestaVerificarEmpleado } from "@/types"

export const empleadosApi = {
    getEmpleados: () => request<Empleado[]>("/empleados/"),

    crearEmpleado: (data: {
        nombre: string
        pin: string
        rol_id?: string | null
        rol?: string | null
    }) =>
        request<{ ok: boolean; empleado: Empleado }>("/empleados/", {
            method: "POST",
            body: JSON.stringify(data),
        }),

    actualizarEmpleado: (id: string, data: {
        nombre?: string
        pin?: string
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

    /**
     * Login del empleado sobre la tablet ya autenticada como el negocio.
     * Un PIN incorrecto responde 200 con ok=false y `mensaje`: es un flujo
     * normal del POS, no un error de red. Si es correcto trae el snapshot del
     * rol (permisos, interfaz e inicio).
     */
    verificarEmpleado: (data: { empleado_id: string; pin: string }) =>
        request<RespuestaVerificarEmpleado>("/empleados/verificar", {
            method: "POST",
            body: JSON.stringify(data),
        }),
}
