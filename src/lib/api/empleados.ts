import { request } from "./client"
import type {
    Empleado, RespuestaLoginEmpleados, RespuestaVerificarEmpleado,
} from "@/types"

export const empleadosApi = {
    /**
     * Nómina mínima para la pantalla de login: solo JWT de Supabase, sin
     * sesión de empleado todavía. No expone permisos ni datos sensibles.
     */
    getEmpleadosLogin: () => request<RespuestaLoginEmpleados>("/empleados/login"),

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
     * El PIN identifica al empleado activo (ya no se envía el nombre desde la
     * pantalla de login). Un PIN incorrecto o un bloqueo responden 200 con
     * ok=false y `mensaje`: es un flujo normal del POS, no un error de red. Si
     * es correcto trae el snapshot del rol (permisos, interfaz e inicio) y la
     * sesión opaca (`sesion_token`, `expira_en`, `sesion_horas`).
     */
    verificarEmpleado: (data: { pin: string; empleado_id?: string }) =>
        request<RespuestaVerificarEmpleado>("/empleados/verificar", {
            method: "POST",
            body: JSON.stringify(data),
        }),

    /**
     * Revoca en el servidor la sesión de empleado del header
     * `X-Empleado-Sesion`. Idempotente; solo requiere el JWT del negocio.
     */
    salirEmpleado: () =>
        request<{ ok: boolean; revocada: boolean }>("/empleados/salir", {
            method: "POST",
        }),
}
