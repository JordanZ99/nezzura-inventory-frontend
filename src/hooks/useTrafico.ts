// ==============================================================================
// src/hooks/useTrafico.ts
// Hook del medidor de tráfico del tenant (migración 093): GET /trafico/uso
// devuelve el consumo de la ventana de minuto y del día UTC por bucket
// (api, mcp, catalogo). Los contadores viven en el servidor (Postgres).
//
// En Modo Local no hay medidor: la query se deshabilita y la UI lo oculta.
// retry: 0 evita martillar el backend si el endpoint no responde; el medidor
// es informativo y nunca debe estorbar al POS.
// ==============================================================================

import { useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { obtenerModo } from "@/lib/local/modo"
import type { UsoTrafico } from "@/types"

export function useTrafico() {
    const esLocal = obtenerModo() === "local"
    return useQuery<UsoTrafico>({
        queryKey: ["trafico-uso"],
        queryFn: () => api.getUso(),
        enabled: !esLocal,
        staleTime: 25_000,
        retry: 0,
        refetchInterval: 30_000,
    })
}
