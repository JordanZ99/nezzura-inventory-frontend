import { request } from "./client"
import type { ItemCarrito, PagoTerminal } from "@/types"
import type { ventasApi } from "./ventas"

export interface PagoTerminalPayload {
    items: ItemCarrito[]
    pago: {
        metodo: string
        propina?: number
        terminal_id: string
    }
    mesa_id?: string | null
    cliente_id?: string | null
    puntos_usados?: number
    ajuste_puntos?: number
    ajuste_concepto?: string | null
}

export type RespuestaCobro = Awaited<ReturnType<typeof ventasApi.cobrarCarrito>>

export const pagosTerminalApi = {
    /** Crea la intención de pago y manda el monto a la terminal física. */
    crearPagoTerminal: (payload: PagoTerminalPayload) =>
        request<{ ok: boolean; pago: PagoTerminal }>("/pagos-terminal/", {
            method: "POST",
            body: JSON.stringify(payload),
        }),
    /** Estado actual; el backend lo sincroniza con Mercado Pago si sigue en vuelo. */
    consultarPagoTerminal: (id: string) =>
        request<{ ok: boolean; pago: PagoTerminal }>(`/pagos-terminal/${id}`),
    /** Registra la venta del pago aprobado (idempotente). */
    finalizarPagoTerminal: (id: string) =>
        request<RespuestaCobro>(`/pagos-terminal/${id}/finalizar`, { method: "POST" }),
    cancelarPagoTerminal: (id: string) =>
        request<{ ok: boolean; pago: PagoTerminal }>(`/pagos-terminal/${id}/cancelar`, { method: "POST" }),
}
