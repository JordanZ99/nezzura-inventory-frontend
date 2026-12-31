"use client"
// ==============================================================================
// src/components/estadisticas/GastosTab.tsx
// Pestaña "Gastos" de Estadísticas: análisis + gestión de gastos.
//  - KPIs del período (pagado, pendiente, movimientos y % sobre ventas)
//    calculados en SQL por GET /stats/gastos. El KPI "Pendiente" es solo
//    informativo: el filtro de estado vive en la fila de filtros de la lista.
//  - Gastos por categoría y evolución de gastos (misma ventana que el resto
//    de pestañas).
//  - Movimientos paginados en servidor (GET /gastos/paginado) con búsqueda y
//    filtro de estado. La vista nace en modo lectura; "Gestionar movimientos"
//    habilita edición inline, confirmar/descartar y eliminar.
//  - "Programados" es un botón de cabecera que abre GestionGastosProgramados
//    (vive en ?sub=programados) y "Categorías" abre GestionCategorias.
// Reemplaza la antigua página /gastos, que ahora redirige aquí.
// ==============================================================================

import { useCallback, useEffect, useMemo, useState } from "react"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts"
import type { RangoFechas } from "@/types"
import { api } from "@/lib/api"
import { useTenant } from "@/contexts/TenantContext"
import { inventarioQueryKeys } from "@/lib/inventarioQueries"
import { fmtMoneda } from "@/lib/formato"
import Icon from "@/components/ui/Icon"
import { Modal } from "@/components/ui/Modal"
import ModalConfirmacion from "@/components/ui/ModalConfirmacion"
import SlidingPills from "@/components/ui/SlidingPills"
import { CargandoBloque } from "@/components/ui/Loader"
import { useGastosForm } from "@/hooks/useGastosForm"
import { useSubTabUrl } from "@/hooks/useSubTabUrl"
import EstadoError from "./EstadoError"
import GestionCategorias from "@/components/gastos/GestionCategorias"
import GestionGastosProgramados from "@/components/GestionGastosProgramados"
import MovimientoGasto from "@/components/gastos/MovimientoGasto"
import {
    TooltipTema,
    formatoEjeMoneda,
    useMovimientoReducido,
} from "./GraficaTema"

const SUBS_GASTOS = ["movimientos", "programados"] as const
type SubGastos = typeof SUBS_GASTOS[number]
type EstadoFiltro = "todos" | "pagado" | "pendiente" | "descartado"

const POR_PAGINA = 20
// Color de gasto: token semántico (--chart-gastos) para que siga el tema.
const COLOR_GASTO = "rgb(var(--chart-gastos))"
const COLOR_PENDIENTE = "rgb(var(--chart-gastos) / 0.42)"
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

function etiquetaPeriodo(iso: string): string {
    if (!iso) return ""
    const [anio, mes, dia] = iso.slice(0, 10).split("-").map(Number)
    if (!anio || !mes || !dia) return iso
    if (dia === 1) return `${MESES_CORTOS[mes - 1]} ${String(anio).slice(2)}`
    return `${dia} ${MESES_CORTOS[mes - 1]}`
}

interface Props {
    rango: RangoFechas
    todo: boolean
    /** Ventas del período (si el rol puede ver Estadísticas) para el % sobre ventas */
    totalVendido?: number
}

const CARD = {
    background: "var(--surface-card)",
    border: "1px solid var(--border-default)",
    borderRadius: 14,
    padding: 16,
    minWidth: 0,
} as const

const TITULO = {
    margin: "0 0 12px",
    fontSize: "0.92rem",
    fontWeight: 800,
    color: "var(--text-primary)",
    display: "flex",
    alignItems: "center",
    gap: 8,
} as const

export default function GastosTab({ rango, todo, totalVendido }: Props) {
    const { tenant } = useTenant()
    const queryClient = useQueryClient()
    const tenantId = tenant?.tenant_id
    const rangoKey = `${rango.desde ?? ""}|${rango.hasta ?? ""}|${todo ? "todo" : ""}`
    const reducido = useMovimientoReducido()

    // Sub-vista (Movimientos / Programados) sincronizada con ?sub=.
    const [sub, setSub] = useSubTabUrl<SubGastos>(SUBS_GASTOS, "movimientos")

    const [pagina, setPagina] = useState(1)
    const [busqueda, setBusqueda] = useState("")
    const [busquedaDebounced, setBusquedaDebounced] = useState("")
    useEffect(() => {
        const t = setTimeout(() => setBusquedaDebounced(busqueda.trim()), 300)
        return () => clearTimeout(t)
    }, [busqueda])
    // El filtro de estado puede venir de un enlace cruzado (?filtro=pendiente,
    // p. ej. "Ver pendientes" desde el Resumen).
    const [estadoFiltro, setEstadoFiltroEstado] = useState<EstadoFiltro>(() => {
        if (typeof window === "undefined") return "todos"
        const f = new URLSearchParams(window.location.search).get("filtro")
        return f === "pagado" || f === "pendiente" || f === "descartado" ? f : "todos"
    })

    /** Cambia el filtro y lo refleja en ?filtro= para que el enlace sea compartible. */
    function cambiarEstadoFiltro(valor: EstadoFiltro) {
        setEstadoFiltroEstado(valor)
        const url = new URL(window.location.href)
        if (valor === "todos") url.searchParams.delete("filtro")
        else url.searchParams.set("filtro", valor)
        window.history.replaceState(null, "", url.toString())
    }
    const [modalRegistrar, setModalRegistrar] = useState(false)
    const [modalCategorias, setModalCategorias] = useState(false)
    const [guardandoGasto, setGuardandoGasto] = useState(false)
    // Modo gestión de la lista: por defecto solo lectura (análisis). Se activa
    // a propósito para editar, confirmar, descartar o eliminar movimientos.
    const [gestionando, setGestionando] = useState(false)

    // Al cambiar filtros o período, volver a la primera página.
    useEffect(() => { setPagina(1) }, [rangoKey, busquedaDebounced, estadoFiltro])

    // Invalidación compartida: cualquier mutación de gastos refresca la lista,
    // los agregados de esta pestaña y los KPIs/serie del Resumen.
    const recargar = useCallback(async () => {
        if (!tenantId) return
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ["gastos-paginado"] }),
            queryClient.invalidateQueries({ queryKey: ["stats-gastos"] }),
            queryClient.invalidateQueries({ queryKey: ["stats-resumen"] }),
            queryClient.invalidateQueries({ queryKey: ["stats-serie"] }),
            queryClient.invalidateQueries({ queryKey: inventarioQueryKeys.gastos(tenantId) }),
        ])
    }, [queryClient, tenantId])

    const form = useGastosForm(recargar)

    const resumenQuery = useQuery({
        queryKey: ["stats-gastos", tenantId, rangoKey],
        queryFn: () => api.getStatsGastos({ ...rango, todo }),
        enabled: Boolean(tenantId),
    })
    const resumen = resumenQuery.data ?? null

    const listaQuery = useQuery({
        queryKey: ["gastos-paginado", tenantId, rangoKey, pagina, busquedaDebounced, estadoFiltro],
        queryFn: () => api.getGastosPaginado({
            ...rango,
            todo,
            pagina,
            por_pagina: POR_PAGINA,
            busqueda: busquedaDebounced || undefined,
            estado: estadoFiltro,
        }),
        enabled: Boolean(tenantId),
        placeholderData: keepPreviousData,
    })
    const lista = listaQuery.data
    const gastosPagina = lista?.gastos ?? []
    const totalPaginas = lista?.total_paginas ?? 1
    const totalMovimientos = lista?.total ?? 0

    // Si una página quedó fuera de rango (p. ej. tras eliminar), retroceder.
    useEffect(() => {
        if (lista && pagina > lista.total_paginas) setPagina(lista.total_paginas)
    }, [lista, pagina])

    async function manejarRegistrar() {
        if (guardandoGasto) return
        setGuardandoGasto(true)
        const ok = await form.agregar()
        setGuardandoGasto(false)
        if (ok) {
            setModalRegistrar(false)
            setPagina(1)
        }
    }

    /** Entra o sale del modo gestión; al salir cancela cualquier edición abierta. */
    function alternarGestion() {
        if (gestionando) form.cancelarEdicion()
        setGestionando(v => !v)
    }

    const categorias = useMemo(() => resumen?.por_categoria ?? [], [resumen])
    const maxCategoria = Math.max(...categorias.map(c => c.pagado + c.pendiente), 1)
    const datosSerie = useMemo(
        () => (resumen?.serie ?? []).map(f => ({ ...f, etiqueta: etiquetaPeriodo(f.periodo) })),
        [resumen]
    )

    const totalPagado = resumen?.total_pagado ?? 0
    const totalPendiente = resumen?.total_pendiente ?? 0
    const numPagados = resumen?.num_pagados ?? 0
    const numPendientes = resumen?.num_pendientes ?? 0
    const numDescartados = resumen?.num_descartados ?? 0
    const pctVentas = totalVendido !== undefined && totalVendido > 0 ? (totalPagado / totalVendido) * 100 : null

    const formValido = Boolean(form.form.descripcion.trim() && form.form.monto && Number.isFinite(parseFloat(form.form.monto.replace(",", "."))) && parseFloat(form.form.monto.replace(",", ".")) > 0 && form.form.fecha)

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* ── Cabecera: título + acciones. Programados es una vista, no una sub-pestaña ── */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                    <Icon name={sub === "programados" ? "CalendarClock" : "Receipt"} size={18} color="var(--text-accent)" />
                    {sub === "programados" ? "Gastos programados" : "Gastos del período"}
                </h2>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => setSub(sub === "programados" ? "movimientos" : "programados")}
                        style={{
                            display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 14px",
                            ...(sub === "programados" ? { background: "var(--primary-soft)", borderColor: "var(--border-accent)" } : {}),
                        }}
                    >
                        <Icon name={sub === "programados" ? "ArrowLeft" : "CalendarClock"} size={15} />
                        {sub === "programados" ? "Volver a movimientos" : "Programados"}
                    </button>
                    {sub === "movimientos" && (
                        <>
                            <button type="button" className="btn-ghost" onClick={() => setModalCategorias(true)} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 14px" }}>
                                <Icon name="Tags" size={15} /> Categorías
                            </button>
                            <button type="button" className="btn-primary" onClick={() => setModalRegistrar(true)} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "9px 16px" }}>
                                <Icon name="Plus" size={16} /> Registrar gasto
                            </button>
                        </>
                    )}
                </div>
            </div>

            {sub === "programados" ? (
                <GestionGastosProgramados onCambio={recargar} />
            ) : (
                <>
                    {/* ── KPIs ── */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
                        <div style={CARD}>
                            <p style={{ margin: "0 0 5px", fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--text-secondary)" }}>Pagado en el período</p>
                            <p style={{ margin: 0, fontSize: "1.3rem", fontWeight: 800, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(totalPagado)}</p>
                            <p style={{ margin: "5px 0 0", fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>{numPagados} movimiento(s)</p>
                        </div>

                        <div style={CARD}>
                            <p style={{ margin: "0 0 5px", fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--text-secondary)" }}>Pendiente de confirmar</p>
                            <p style={{ margin: 0, fontSize: "1.3rem", fontWeight: 800, color: "var(--status-warning-text)", fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(totalPendiente)}</p>
                            <p style={{ margin: "5px 0 0", fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>{numPendientes} por confirmar</p>
                        </div>

                        <div style={CARD}>
                            <p style={{ margin: "0 0 5px", fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--text-secondary)" }}>Movimientos</p>
                            <p style={{ margin: 0, fontSize: "1.3rem", fontWeight: 800, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>{numPagados + numPendientes + numDescartados}</p>
                            <p style={{ margin: "5px 0 0", fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>{numDescartados} descartado(s)</p>
                        </div>

                        {pctVentas !== null && (
                            <div style={CARD}>
                                <p style={{ margin: "0 0 5px", fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--text-secondary)" }}>Gastos sobre ventas</p>
                                <p style={{ margin: 0, fontSize: "1.3rem", fontWeight: 800, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>{pctVentas.toFixed(1)}%</p>
                                <p style={{ margin: "5px 0 0", fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>{fmtMoneda(totalVendido ?? 0)} vendidos</p>
                            </div>
                        )}
                    </div>

                    {/* ── Análisis: categorías + evolución ── */}
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 16 }}>
                        <div style={CARD}>
                            <h3 style={TITULO}>
                                <Icon name="Tags" size={17} color="var(--text-accent)" />
                                Gastos por categoría
                            </h3>
                            {resumenQuery.isError ? (
                                <EstadoError
                                    mensaje="No pudimos cargar el resumen de gastos."
                                    onReintentar={() => resumenQuery.refetch()}
                                />
                            ) : resumenQuery.isPending ? (
                                <CargandoBloque mensaje="Cargando gastos…" tamano="sm" compacto style={{ padding: 12 }} />
                            ) : categorias.length === 0 ? (
                                <p style={{ textAlign: "center", color: "var(--text-secondary)", margin: "32px 0 16px", fontSize: "0.8rem" }}>
                                    Sin gastos registrados en el período.
                                </p>
                            ) : (
                                <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
                                    {categorias.map(c => {
                                        const total = c.pagado + c.pendiente
                                        const anchoPagado = (c.pagado / maxCategoria) * 100
                                        const anchoPendiente = (c.pendiente / maxCategoria) * 100
                                        return (
                                            <div key={c.categoria} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 10, alignItems: "center" }}>
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 3 }}>
                                                        <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                                            {c.categoria}
                                                        </span>
                                                        <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                                                            {c.num} mov.
                                                        </span>
                                                    </div>
                                                    <div style={{ display: "flex", height: 8, borderRadius: 99, background: "var(--surface-sunken)", overflow: "hidden" }}>
                                                        <div style={{ width: `${anchoPagado}%`, background: COLOR_GASTO }} title="Pagado" />
                                                        <div style={{ width: `${anchoPendiente}%`, background: COLOR_PENDIENTE }} title="Pendiente" />
                                                    </div>
                                                </div>
                                                <div style={{ textAlign: "right" }}>
                                                    <span style={{ display: "block", fontSize: "0.8rem", fontWeight: 800, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                                                        {fmtMoneda(total)}
                                                    </span>
                                                    {c.pendiente > 0 && (
                                                        <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--status-warning-text)" }}>
                                                            {fmtMoneda(c.pendiente)} pend.
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    })}
                                    <div style={{ display: "flex", gap: 12, marginTop: 2 }}>
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                                            <span style={{ width: 8, height: 8, borderRadius: 99, background: COLOR_GASTO }} /> Pagado
                                        </span>
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                                            <span style={{ width: 8, height: 8, borderRadius: 99, background: COLOR_PENDIENTE }} /> Pendiente
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div style={CARD}>
                            <h3 style={TITULO}>
                                <Icon name="ChartBar" size={17} color="var(--text-accent)" />
                                Evolución de gastos pagados
                            </h3>
                            {resumenQuery.isError ? (
                                <EstadoError
                                    mensaje="No pudimos cargar la evolución de gastos."
                                    onReintentar={() => resumenQuery.refetch()}
                                />
                            ) : resumenQuery.isPending ? (
                                <CargandoBloque mensaje="Cargando serie…" tamano="sm" compacto style={{ padding: 12 }} />
                            ) : datosSerie.length === 0 ? (
                                <p style={{ textAlign: "center", color: "var(--text-secondary)", margin: "32px 0 16px", fontSize: "0.8rem" }}>
                                    Sin gastos pagados en el período.
                                </p>
                            ) : (
                                <ResponsiveContainer width="100%" height={230}>
                                    <BarChart data={datosSerie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                        <CartesianGrid stroke="var(--border-default)" strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="etiqueta" tick={{ fill: "var(--text-secondary)", fontSize: 11 }} tickLine={false} axisLine={false} tickMargin={6} minTickGap={20} />
                                        <YAxis tick={{ fill: "var(--text-secondary)", fontSize: 11 }} tickLine={false} axisLine={false} width={52} tickFormatter={formatoEjeMoneda} />
                                        <Tooltip
                                            cursor={{ fill: "rgba(127, 127, 127, 0.08)" }}
                                            content={(props: any) => <TooltipTema {...props} formatter={fmtMoneda} />}
                                        />
                                        <Bar
                                            dataKey="gastos"
                                            name="Gastos"
                                            fill={COLOR_GASTO}
                                            radius={[4, 4, 0, 0]}
                                            maxBarSize={28}
                                            isAnimationActive={!reducido}
                                            animationDuration={800}
                                            animationEasing="ease-out"
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </div>

                    {/* ── Movimientos ── */}
                    <div style={CARD}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
                            <h3 style={{ ...TITULO, marginBottom: 0 }}>
                                <Icon name="ListChecks" size={17} color="var(--text-accent)" />
                                Movimientos
                                <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                                    {totalMovimientos} en total
                                </span>
                            </h3>
                            <button
                                type="button"
                                onClick={alternarGestion}
                                aria-pressed={gestionando}
                                style={{
                                    display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 10,
                                    fontSize: "0.78rem", fontWeight: 700, cursor: "pointer",
                                    border: `1px solid ${gestionando ? "var(--border-accent)" : "var(--border-default)"}`,
                                    background: gestionando ? "var(--primary-soft)" : "var(--surface-sunken)",
                                    color: gestionando ? "var(--text-accent)" : "var(--text-primary)",
                                }}
                            >
                                <Icon name={gestionando ? "Check" : "Pencil"} size={14} />
                                {gestionando ? "Listo: solo lectura" : "Gestionar movimientos"}
                            </button>
                        </div>

                        {/* Filtros */}
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 12 }}>
                            <label className="gasto-buscador">
                                <Icon name="Search" size={15} color="var(--text-secondary)" />
                                <input
                                    type="search"
                                    value={busqueda}
                                    onChange={e => setBusqueda(e.target.value)}
                                    placeholder="Buscar por descripción o categoría…"
                                    aria-label="Buscar gastos"
                                />
                            </label>
                            <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>Estado</span>
                            <SlidingPills
                                items={[
                                    { value: "todos", label: "Todos" },
                                    { value: "pendiente", label: "Pendientes" },
                                    { value: "pagado", label: "Pagados" },
                                    { value: "descartado", label: "Descartados" },
                                ]}
                                value={estadoFiltro}
                                onChange={v => cambiarEstadoFiltro(v as EstadoFiltro)}
                                ariaLabel="Filtrar movimientos por estado"
                                activeBackground="var(--accent-fill)"
                                activeColor="var(--text-on-brand)"
                                radius={10}
                                padding="6px 12px"
                                gap={4}
                                fontSize="0.76rem"
                            />
                            {(busqueda || estadoFiltro !== "todos") && (
                                <button
                                    type="button"
                                    className="btn-ghost"
                                    onClick={() => { setBusqueda(""); cambiarEstadoFiltro("todos") }}
                                    style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: "0.76rem", padding: "7px 11px" }}
                                >
                                    <Icon name="X" size={13} /> Limpiar filtros
                                </button>
                            )}
                        </div>

                        {listaQuery.isError ? (
                            <EstadoError
                                mensaje="No pudimos cargar los movimientos. Revisa tu conexión e inténtalo de nuevo."
                                onReintentar={() => listaQuery.refetch()}
                            />
                        ) : listaQuery.isPending ? (
                            <CargandoBloque mensaje="Cargando movimientos…" tamano="sm" compacto style={{ padding: 16 }} />
                        ) : gastosPagina.length === 0 ? (
                            <div style={{ textAlign: "center", padding: "34px 12px", color: "var(--text-secondary)" }}>
                                <Icon name="Receipt" size={26} color="var(--text-secondary)" />
                                <p style={{ margin: "8px 0 0", fontSize: "0.82rem", fontWeight: 700 }}>
                                    {busquedaDebounced || estadoFiltro !== "todos"
                                        ? "No hay gastos que coincidan con los filtros."
                                        : "No hay gastos registrados en este período."}
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="gasto-mov-head" aria-hidden>
                                    <span>Fecha</span>
                                    <span>Descripción y categoría</span>
                                    <span>Monto</span>
                                    <span>Estado</span>
                                    <span />
                                </div>
                                <div className={listaQuery.isFetching ? "gasto-mov-lista is-refrescando" : "gasto-mov-lista"}>
                                    {gastosPagina.map(g => (
                                        <MovimientoGasto
                                            key={g.id}
                                            g={g}
                                            soloLectura={!gestionando}
                                            editandoId={form.editandoId}
                                            editMonto={form.editMonto}
                                            setEditMonto={form.setEditMonto}
                                            editCategoria={form.editCategoria}
                                            setEditCategoria={form.setEditCategoria}
                                            editDescripcion={form.editDescripcion}
                                            setEditDescripcion={form.setEditDescripcion}
                                            categoriasGasto={form.categoriasGasto}
                                            onGuardarEdicion={form.guardarEdicion}
                                            onCancelarEdicion={form.cancelarEdicion}
                                            onConfirmar={form.confirmar}
                                            onIniciarEdicion={form.iniciarEdicion}
                                            onSolicitarDescartar={form.setConfirmDescartarGastoId}
                                            onSolicitarEliminar={form.setConfirmEliminarGastoId}
                                        />
                                    ))}
                                </div>
                            </>
                        )}

                        {/* Paginación */}
                        {!listaQuery.isPending && totalPaginas > 1 && (
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border-subtle)" }}>
                                <span style={{ fontSize: "0.76rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                                    Página {pagina} de {totalPaginas} · {totalMovimientos} movimiento(s)
                                </span>
                                <div style={{ display: "flex", gap: 8 }}>
                                    <button type="button" className="btn-ghost" disabled={pagina <= 1} onClick={() => setPagina(p => Math.max(1, p - 1))} style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "7px 12px" }}>
                                        <Icon name="ChevronLeft" size={15} /> Anterior
                                    </button>
                                    <button type="button" className="btn-ghost" disabled={pagina >= totalPaginas} onClick={() => setPagina(p => Math.min(totalPaginas, p + 1))} style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "7px 12px" }}>
                                        Siguiente <Icon name="ChevronRight" size={15} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* ── Diálogo: Registrar gasto ── */}
            {modalRegistrar && (
                <Modal open onClose={() => setModalRegistrar(false)} labelledBy="gasto-registrar-titulo" maxWidth={440} sheet>
                    <div className="ui-modal-head">
                        <h2 id="gasto-registrar-titulo" style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                            <Icon name="Receipt" size={18} color="var(--text-accent)" /> Registrar gasto
                        </h2>
                        <button type="button" className="ui-modal-close" onClick={() => setModalRegistrar(false)} aria-label="Cerrar">
                            <Icon name="X" size={18} />
                        </button>
                    </div>
                    <form
                        id="form-registrar-gasto"
                        className="ui-modal-body"
                        style={{ display: "flex", flexDirection: "column", gap: 12 }}
                        onSubmit={e => { e.preventDefault(); manejarRegistrar() }}
                    >
                        <div className="gasto-campo">
                            <label htmlFor="gasto-fecha">Fecha</label>
                            <input id="gasto-fecha" type="date" className="input-primary" value={form.form.fecha} onChange={e => form.setForm(f => ({ ...f, fecha: e.target.value }))} required />
                        </div>
                        <div className="gasto-campo">
                            <label htmlFor="gasto-categoria">Categoría</label>
                            <select id="gasto-categoria" className="input-primary" value={form.form.categoria} onChange={e => form.setForm(f => ({ ...f, categoria: e.target.value }))}>
                                {form.categoriasGasto.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>
                        <div className="gasto-campo">
                            <label htmlFor="gasto-descripcion">Descripción</label>
                            <input id="gasto-descripcion" type="text" className="input-primary" placeholder="Ej: Pago de luz, comida…" value={form.form.descripcion} onChange={e => form.setForm(f => ({ ...f, descripcion: e.target.value }))} autoFocus required />
                        </div>
                        <div className="gasto-campo">
                            <label htmlFor="gasto-monto">Monto ($)</label>
                            <input id="gasto-monto" type="number" step="0.01" min="0.01" inputMode="decimal" className="input-primary" placeholder="0.00" value={form.form.monto} onChange={e => form.setForm(f => ({ ...f, monto: e.target.value }))} required />
                        </div>
                        <div className="gasto-campo">
                            <label>Estado</label>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                {(["pagado", "pendiente"] as const).map(op => (
                                    <button
                                        key={op}
                                        type="button"
                                        onClick={() => form.setForm(f => ({ ...f, estado: op }))}
                                        aria-pressed={form.form.estado === op}
                                        style={{
                                            padding: "10px 12px", borderRadius: 10, cursor: "pointer",
                                            border: form.form.estado === op ? "1.5px solid var(--border-accent)" : "1px solid var(--border-default)",
                                            background: form.form.estado === op ? "var(--primary-soft)" : "var(--surface-sunken)",
                                            color: form.form.estado === op ? "var(--text-brand)" : "var(--text-secondary)",
                                            fontWeight: 700, fontSize: "0.8rem",
                                        }}
                                    >
                                        {op === "pagado" ? "Pagado" : "Pendiente"}
                                    </button>
                                ))}
                            </div>
                            <p style={{ margin: 0, fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                                {form.form.estado === "pagado"
                                    ? "Sale de caja ahora y cuenta en la ganancia neta."
                                    : "Queda por confirmar; no descuenta hasta marcarlo como pagado."}
                            </p>
                        </div>
                    </form>
                    <div className="ui-modal-foot">
                        <button type="button" className="btn-ghost" onClick={() => setModalRegistrar(false)}>Cancelar</button>
                        <button type="submit" form="form-registrar-gasto" className="btn-primary" disabled={!formValido || guardandoGasto} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <Icon name="Plus" size={16} /> {guardandoGasto ? "Guardando…" : "Añadir gasto"}
                        </button>
                    </div>
                </Modal>
            )}

            {/* ── Diálogo: Categorías de gasto ── */}
            {modalCategorias && (
                <Modal open onClose={() => setModalCategorias(false)} labelledBy="gasto-categorias-titulo" maxWidth={480} sheet>
                    <div className="ui-modal-head">
                        <h2 id="gasto-categorias-titulo" style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                            <Icon name="Tags" size={18} color="var(--text-accent)" /> Categorías de gasto
                        </h2>
                        <button type="button" className="ui-modal-close" onClick={() => setModalCategorias(false)} aria-label="Cerrar">
                            <Icon name="X" size={18} />
                        </button>
                    </div>
                    <div className="ui-modal-body">
                        <GestionCategorias
                            esMobile={false}
                            categoriasGasto={form.categoriasGasto}
                            cargandoCats={form.cargandoCats}
                            nuevaCatNombre={form.nuevaCatNombre}
                            setNuevaCatNombre={form.setNuevaCatNombre}
                            guardandoCat={form.guardandoCat}
                            onGuardarNueva={form.guardarNuevaCategoriaGasto}
                            catEditandoNombre={form.catEditandoNombre}
                            catEditandoVal={form.catEditandoVal}
                            setCatEditandoVal={form.setCatEditandoVal}
                            onIniciarEditar={form.iniciarEditarCategoriaGasto}
                            onGuardarEditar={form.guardarEditarCategoriaGasto}
                            onCancelarEditar={form.cancelarEditarCategoriaGasto}
                            onSolicitarEliminar={(nombre) => {
                                // ModalConfirmacion es un portal con z-index normal y
                                // quedaría debajo del <dialog> nativo: cerramos el
                                // diálogo para que la confirmación sea visible.
                                setModalCategorias(false)
                                form.setConfirmEliminarCatGasto(nombre)
                            }}
                        />
                    </div>
                </Modal>
            )}

            {/* ── Confirmaciones ── */}
            {form.confirmEliminarGastoId !== null && (
                <ModalConfirmacion
                    icon="Trash2"
                    iconBg="var(--status-error-bg)"
                    iconColor="var(--status-error-text)"
                    titulo="Eliminar gasto"
                    mensaje="¿Estás seguro de eliminar este gasto? Esta acción no se puede deshacer."
                    btnConfirmar="Sí, eliminar"
                    btnColor="var(--status-error-main)"
                    onCancelar={() => form.setConfirmEliminarGastoId(null)}
                    onConfirmar={() => form.eliminar(form.confirmEliminarGastoId as number)}
                />
            )}
            {form.confirmDescartarGastoId !== null && (
                <ModalConfirmacion
                    icon="X"
                    iconBg="var(--surface-sunken)"
                    iconColor="var(--text-secondary)"
                    titulo="Descartar gasto pendiente"
                    mensaje="¿Estás seguro de descartar este gasto pendiente? El gasto se marcará como descartado y no contará en las estadísticas."
                    btnConfirmar="Sí, descartar"
                    btnColor="var(--text-secondary)"
                    onCancelar={() => form.setConfirmDescartarGastoId(null)}
                    onConfirmar={() => form.descartar(form.confirmDescartarGastoId as number)}
                />
            )}
            {form.confirmEliminarCatGasto !== null && (
                <ModalConfirmacion
                    icon="Trash2"
                    iconBg="var(--status-error-bg)"
                    iconColor="var(--status-error-text)"
                    titulo="Eliminar categoría"
                    mensaje={`¿Eliminar la categoría "${form.confirmEliminarCatGasto}"? Los gastos existentes se reasignarán a "Otros".`}
                    btnConfirmar="Sí, eliminar"
                    btnColor="var(--status-error-main)"
                    onCancelar={() => form.setConfirmEliminarCatGasto(null)}
                    onConfirmar={form.confirmarEliminarCategoriaGasto}
                />
            )}
        </div>
    )
}
