// ==============================================================================
// src/lib/api/authEmpleado.ts
// Endpoints públicos/dispositivo del acceso de empleados con passkeys
// (migración 107). La sesión viaja en cookie HttpOnly: las peticiones llevan
// `credentials: "include"` desde client.ts.
// ==============================================================================

import { request } from "./client"
import type {
    OpcionesLoginEmpleado,
    OpcionesVinculacion,
    RespuestaSesionEmpleado,
} from "@/types"

export const authEmpleadoApi = {
    /** Valida el token del QR y devuelve las opciones WebAuthn de registro. */
    opcionesVinculacion: (token: string) =>
        request<OpcionesVinculacion>("/auth/empleado/vincular/opciones", {
            method: "POST",
            body: JSON.stringify({ token }),
        }),

    /** Verifica la passkey recién creada; el backend responde con cookie de sesión. */
    verificarVinculacion: (data: {
        token: string
        desafio_id: string
        credential: Record<string, unknown>
    }) =>
        request<RespuestaSesionEmpleado>("/auth/empleado/vincular/verificar", {
            method: "POST",
            body: JSON.stringify(data),
        }),

    /** Opciones WebAuthn para login descubrible (sin usuario ni negocio). */
    opcionesLogin: () =>
        request<OpcionesLoginEmpleado>("/auth/empleado/passkey/opciones", {
            method: "POST",
            body: JSON.stringify({}),
        }),

    /** Verifica la aserción de la passkey; el backend responde con cookie. */
    verificarLogin: (data: {
        desafio_id: string
        credential: Record<string, unknown>
    }) =>
        request<RespuestaSesionEmpleado>("/auth/empleado/passkey/verificar", {
            method: "POST",
            body: JSON.stringify(data),
        }),

    /** Sesión de empleado actual a partir de la cookie HttpOnly. */
    yo: () => request<RespuestaSesionEmpleado>("/auth/empleado/yo"),

    /** Revoca la sesión en servidor y borra la cookie. */
    salir: () =>
        request<{ ok: boolean; revocada: boolean }>("/auth/empleado/salir", {
            method: "POST",
            body: JSON.stringify({}),
        }),
}
