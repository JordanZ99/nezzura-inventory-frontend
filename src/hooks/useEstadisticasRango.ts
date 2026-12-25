// ==============================================================================
// src/hooks/useEstadisticasRango.ts
// Métricas de Estadísticas POR PERÍODO — todo "respuestas de la BDD":
//   - resumen: KPIs agregados en SQL (totales, cobros, top productos)
//   - serie: cubos temporales día/semana/mes (granularidad adaptativa)
//   - statsProductos: un renglón por producto vendido
//   - historial: tickets PAGINADOS en servidor (búsqueda/orden incluidas)
//   - ventasProducto: renglones de UN producto (modal de detalle)
// Las claves incluyen el rango: cada período se cachea por separado.
// ==============================================================================

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import type { DateRangePickerValue } from "@tremor/react"
import { api, type RangoFechas } from "@/lib/api"
import { useTenant } from "@/contexts/TenantContext"

const POR_PAGINA_HISTORIAL = 10

/** Convierte el DateRangePicker de Tremor al rango contable del backend. */
export function rangoDeDates(dates: DateRangePickerValue): RangoFechas {
    return {
        desde: dates.from ? fechaISO(dates.from) : undefined,
        hasta: dates.to ? fechaISO(dates.to) : undefined,
    }
}

function fechaISO(d: Date): string {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, "0")
    const dd = String(d.getDate()).padStart(2, "0")
    return `${y}-${m}-${dd}`
}

interface Opciones {
    rango: RangoFechas
    /** Histórico completo (preset "Desde el principio") → ?todo=true en la BDD. */
    todo?: boolean
    pagina: number
    busqueda: string
    orden: string
    productoDetalle: string | null
    /**
     * Permite apagar las consultas de ventas cuando la vista no necesita datos
     * de resumen/serie (p. ej. una pestaña que solo consume gastos): sin esto
     * dispararía peticiones adicionales contra /stats/resumen y /stats/serie.
     */
    habilitado?: boolean
}

export function useEstadisticasRango({ rango, todo = false, pagina, busqueda, orden, productoDetalle, habilitado = true }: Opciones) {
    const { tenant } = useTenant()
    const tenantId = tenant?.tenant_id
    // "todo" comparte rango vacío con "mtd": debe distinguirse en la key de caché.
    const rangoKey = `${rango.desde ?? ""}|${rango.hasta ?? ""}|${todo ? "todo" : ""}`

    // Mientras cambia el período se conservan las cifras anteriores (atenuadas
    // por `cargando`) en vez de saltar a 0: evita el parpadeo de KPIs.
    const resumenQuery = useQuery({
        queryKey: ["stats-resumen", tenantId, rangoKey],
        queryFn: () => api.getStatsResumen({ ...rango, todo }),
        enabled: Boolean(tenantId) && habilitado,
        placeholderData: keepPreviousData,
    })
    const serieQuery = useQuery({
        queryKey: ["stats-serie", tenantId, rangoKey],
        queryFn: () => api.getStatsSerie({ desde: rango.desde, hasta: rango.hasta, granularidad: "auto", todo }),
        enabled: Boolean(tenantId) && habilitado,
        placeholderData: keepPreviousData,
    })
    const productosStatsQuery = useQuery({
        queryKey: ["stats-productos", tenantId, rangoKey],
        queryFn: () => api.getStatsProductos({ ...rango, todo }),
        enabled: Boolean(tenantId) && habilitado,
    })
    // Historial paginado en servidor: keepPreviousData evita el parpadeo al
    // cambiar de página o mientras llega la búsqueda con debounce.
    const historialQuery = useQuery({
        queryKey: ["ordenes-pag", tenantId, rangoKey, pagina, busqueda, orden],
        queryFn: () =>
            api.getOrdenesPaginadas({
                desde: rango.desde,
                hasta: rango.hasta,
                todo,
                pagina,
                por_pagina: POR_PAGINA_HISTORIAL,
                busqueda: busqueda || undefined,
                orden,
            }),
        enabled: Boolean(tenantId) && habilitado,
        placeholderData: keepPreviousData,
    })
    // Renglones del producto abierto en el modal (una sola petición chica)
    const ventasProductoQuery = useQuery({
        queryKey: ["stats-venta-producto", tenantId, rangoKey, productoDetalle],
        queryFn: () => api.getVentasProductoStats(productoDetalle as string, { ...rango, todo }),
        enabled: Boolean(tenantId && productoDetalle) && habilitado,
    })

    return {
        resumen: resumenQuery.data ?? null,
        serie: serieQuery.data ?? [],
        statsProductos: productosStatsQuery.data ?? [],
        historial: historialQuery.data ?? null,
        ventasProducto: ventasProductoQuery.data ?? [],
        // isFetching (no solo isPending) para que el aviso "Actualizando…" dure
        // también mientras llegan las cifras nuevas con los datos previos en pantalla.
        cargando: habilitado && (resumenQuery.isFetching || serieQuery.isFetching || productosStatsQuery.isFetching),
    }
}
