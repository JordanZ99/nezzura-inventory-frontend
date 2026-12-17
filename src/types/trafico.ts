// ==============================================================================
// src/types/trafico.ts
// Límites de tráfico uniformes por negocio (migración 093): API autenticada,
// MCP y catálogo público tienen buckets independientes de minuto y día UTC.
// ==============================================================================

export type BucketTrafico = "api" | "mcp" | "catalogo"

export interface BloqueTrafico {
    nombre: string
    minuto_actual: number
    minuto_limite: number
    minuto_restante: number
    minuto_porcentaje: number
    minuto_excedido: boolean
    dia_actual: number
    dia_limite: number
    dia_restante: number
    dia_porcentaje: number
    dia_excedido: boolean
}

export interface TotalesTrafico {
    minuto_actual: number
    minuto_limite: number
    minuto_restante: number
    minuto_porcentaje: number
    minuto_excedido: boolean
    dia_actual: number
    dia_limite: number
    dia_restante: number
    dia_porcentaje: number
    dia_excedido: boolean
}

export interface UsoTrafico {
    disponible: boolean
    generado_en: string
    ventana_minuto: string
    dia: string
    unidad: string
    buckets: Record<BucketTrafico, BloqueTrafico>
    totales: TotalesTrafico
}
