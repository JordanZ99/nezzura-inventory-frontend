import { request } from "./client"
import type { Terminal, TerminalMercadoPago } from "@/types"

export interface RespuestaTerminalesMercadoPago {
    ok: boolean
    terminales: TerminalMercadoPago[]
    webhook_url?: string
}

export const terminalesApi = {
    getTerminales: () => request<Terminal[]>("/terminales/"),
    crearTerminal: (data: {
        nombre: string
        banco?: string
        comision_debito_pct: number
        comision_credito_pct: number
        comision_fija: number
    }) => request<{ ok: boolean }>("/terminales/", { method: "POST", body: JSON.stringify(data) }),
    actualizarTerminal: (
        id: string,
        data: Partial<{
            nombre: string
            banco: string
            comision_debito_pct: number
            comision_credito_pct: number
            comision_fija: number
            activo: boolean
            predeterminada: boolean
        }>
    ) => request<{ ok: boolean }>(`/terminales/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    eliminarTerminal: (id: string) => request<{ ok: boolean }>(`/terminales/${id}`, { method: "DELETE" }),

    // ── Mercado Pago Point (migración 111) ──
    /** Valida el token, lo guarda cifrado en el backend y lista las terminales de la cuenta. */
    conectarMercadoPago: (access_token: string) =>
        request<RespuestaTerminalesMercadoPago>("/terminales/mercadopago/conectar", {
            method: "POST",
            body: JSON.stringify({ access_token }),
        }),
    /** Lista las terminales con el token ya guardado (sin reenviarlo). */
    getTerminalesMercadoPago: () =>
        request<RespuestaTerminalesMercadoPago>("/terminales/mercadopago/terminales"),
    vincularTerminal: (
        id: string,
        data: { proveedor?: string; proveedor_terminal_id: string; predeterminada?: boolean }
    ) => request<{ ok: boolean }>(`/terminales/${id}/vincular`, {
        method: "POST",
        body: JSON.stringify({ proveedor: "mercadopago", ...data }),
    }),
    desvincularTerminal: (id: string) =>
        request<{ ok: boolean }>(`/terminales/${id}/vincular`, { method: "DELETE" }),
}
