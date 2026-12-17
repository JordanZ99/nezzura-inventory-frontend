// ==============================================================================
// src/lib/api/trafico.ts
// Medidor de tráfico del tenant (migración 093): GET /trafico/uso devuelve el
// uso de la ventana de minuto/día UTC por bucket (api, mcp, catalogo).
// ==============================================================================

import { request } from "./client"
import type { UsoTrafico } from "@/types"

export const traficoApi = {
    getUso: () => request<UsoTrafico>("/trafico/uso"),
}
