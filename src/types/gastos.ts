export interface Gasto {
    id: number;
    fecha: string;
    categoria: string;
    descripcion: string;
    monto: number;
    estado?: string;
    gasto_programado_id?: string;
}

// GET /gastos/paginado — movimientos paginados en servidor (pestaña Gastos)
export interface GastosPaginados {
    gastos: Gasto[]
    total: number
    pagina: number
    por_pagina: number
    total_paginas: number
}

// GET /stats/gastos — agregados de gastos del período para Estadísticas.
// Misma regla que /stats/resumen: 'pagado' = estado distinto de
// 'pendiente' y 'descartado' (los descartados solo se cuentan).
export interface CategoriaGastoResumen {
    categoria: string
    pagado: number
    pendiente: number
    num: number
}

export interface ResumenGastos {
    total_pagado: number
    total_pendiente: number
    num_pagados: number
    num_pendientes: number
    num_descartados: number
    por_categoria: CategoriaGastoResumen[]
    granularidad: string
    serie: { periodo: string; gastos: number }[]
}

export interface GastoProgramado {
    id: string;
    tenant_id: string;
    nombre: string;
    tipo: string;          // "fijo" | "porcentaje"
    valor: number;
    frecuencia: string;    // "semanal" | "mensual" | "anual"
    proxima_fecha: string;
    created_at?: string;
    ultimo_monto?: number | null;  // monto del último gasto generado por esta regla
}
