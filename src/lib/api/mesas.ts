import { request } from "./client"
import type { Mesa, ItemMesa } from "@/types"

export const mesasApi = {
    getMesas: () => request<Mesa[]>("/mesas/"),

    crearMesa: (data: { nombre: string; capacidad?: number | null }) =>
        request<{ ok: boolean; id: string; nombre: string }>("/mesas/", {
            method: "POST",
            body: JSON.stringify(data),
        }),

    actualizarMesa: (id: string, data: { nombre?: string; capacidad?: number | null }) =>
        request<{ ok: boolean }>(`/mesas/${id}`, { method: "PATCH", body: JSON.stringify(data) }),

    eliminarMesa: (id: string) => request<{ ok: boolean }>(`/mesas/${id}`, { method: "DELETE" }),

    reordenarMesas: (mesas: { id: string; orden: number }[]) =>
        request<{ ok: boolean }>("/mesas/reordenar", {
            method: "PATCH",
            body: JSON.stringify({ mesas }),
        }),

    agregarItems: (mesaId: string, items: {
        producto: string
        cantidad: number
        precio_unitario: number
        descripcion?: string
        variacion?: string
        costo?: number
        categoria?: string
        notas?: string
    }[], meseroNombre?: string | null) =>
        request<{ ok: boolean; agregados: number }>(`/mesas/${mesaId}/items`, {
            method: "POST",
            body: JSON.stringify({
                items,
                // Snapshot de quién comanda (migración 091); el backend lo
                // guarda solo si la mesa aún no tiene mesero asignado.
                ...(meseroNombre ? { mesero_nombre: meseroNombre } : {}),
            }),
        }),

    editarItem: (mesaId: string, itemId: string, data: { cantidad?: number; precio_unitario?: number; notas?: string }) =>
        request<{ ok: boolean }>(`/mesas/${mesaId}/items/${itemId}`, { method: "PATCH", body: JSON.stringify(data) }),

    quitarItem: (mesaId: string, itemId: string) =>
        request<{ ok: boolean }>(`/mesas/${mesaId}/items/${itemId}`, { method: "DELETE" }),

    pedirCuenta: (mesaId: string) =>
        request<{ ok: boolean; estado: string }>(`/mesas/${mesaId}/cuenta`, { method: "POST" }),

    regresarAOcupada: (mesaId: string) =>
        request<{ ok: boolean; estado: string }>(`/mesas/${mesaId}/regresar`, { method: "POST" }),

    cancelarOrden: (mesaId: string) =>
        request<{ ok: boolean; cancelados: number }>(`/mesas/${mesaId}/cancelar`, { method: "POST" }),

    /**
     * Marca los renglones pendientes de la mesa como enviados a cocina y los
     * devuelve para imprimir la comanda. Solo manda lo nuevo de cada round
     * (enviado_en IS NULL) para no cocinar dos veces el mismo platillo.
     */
    enviarCocina: (mesaId: string) =>
        request<{ ok: boolean; mesa_id: string; enviados: ItemMesa[] }>(`/mesas/${mesaId}/enviar-cocina`, {
            method: "POST",
        }),
}
