"use client"
// ==============================================================================
// src/app/estadisticas/page.tsx — Rediseño Tremor + Antigravity Hero + PDF
// Orquestador: hooks de dominio (datos, cálculos, UI) + componentes de sección.
// ==============================================================================

import { DateRangePicker } from "@tremor/react"
import dynamic from "next/dynamic"
import { useEffect, useState } from "react"
import { normalizarTema } from "@/lib/temas"
import PageHeader from "@/components/ui/PageHeader"
import Icon from "@/components/ui/Icon"
import { ToastBanner } from "@/components/ui/Toast"
import CardTurnos from "@/components/estadisticas/CardTurnos"
import TabCRM from "@/components/estadisticas/TabCRM"
import TabHistorialCambios from "@/components/estadisticas/TabHistorialCambios"
import { useChartColors } from "@/hooks/useChartColors"
import { useTenant } from "@/contexts/TenantContext"
import { useEstadisticasDatos } from "@/hooks/useEstadisticasDatos"
import { rangoDeDates, useEstadisticasRango } from "@/hooks/useEstadisticasRango"
import { useEstadisticasCalculos } from "@/hooks/useEstadisticasCalculos"
import { useEstadisticasUI, type PresetPeriodo } from "@/hooks/useEstadisticasUI"
import { useAnalisisInteligente } from "@/hooks/useAnalisisInteligente"
import PanelAnalisisInteligente from "@/components/estadisticas/PanelAnalisisInteligente"
import { obtenerModo } from "@/lib/local/modo"
import ReporteHeader from "@/components/estadisticas/ReporteHeader"
import KpisReporte from "@/components/estadisticas/KpisReporte"
import ResumenCobros from "@/components/estadisticas/ResumenCobros"
import GraficasReporte from "@/components/estadisticas/GraficasReporte"
import TablaHistorialVentas from "@/components/estadisticas/TablaHistorialVentas"
import CatalogoProductosEstadisticas from "@/components/estadisticas/CatalogoProductosEstadisticas"
import ModalDetalleProducto from "@/components/estadisticas/ModalDetalleProducto"
import ModalConfirmarAnular from "@/components/estadisticas/ModalConfirmarAnular"
import ModalConfirmarAnularOrden from "@/components/estadisticas/ModalConfirmarAnularOrden"

// Prueba visual: Magic Bento solo se descarga si el tema activo es
// Black Grill o Midnight Slate; el resto de temas no paga su chunk.
const KpisMagicBento = dynamic(() => import("@/components/estadisticas/KpisMagicBento"), {
    ssr: false,
    loading: () => <div style={{ height: 170, marginBottom: 24 }} aria-hidden />,
})

// Glow por tema: colores icónicos definidos en globals.css.
// Midnight Slate → teal #4db8a4 (--ag-color-2 / --chart-1)
// Black Grill → ladrillo #b85d51 (--gradient-5 hsl(7, 42%, 52%))
const GLOW_BENTO_POR_TEMA: Record<string, string> = {
    midnightSlate: "77, 184, 164",
    blackGrill: "184, 93, 81",
}

const ETIQUETAS_PRESET: Record<PresetPeriodo, string> = {
    mtd: "Desde este mes",
    "mes-anterior": "Mes anterior",
    "ultimos-30": "Últimos 30 días",
    ytd: "Año hasta la fecha",
    todo: "Desde el principio",
    custom: "Rango personalizado",
}

// Tabs del panel: "Ventas" = el dashboard histórico; "CRM" = cartera + fidelización
// + etiquetas/seguimiento/LTV (migs 054/055); "Historial de cambios" = ledger
// append-only del inventario (migración 040).
type TabPanel = "ventas" | "clientes" | "historial"
const TABS_PANEL: { id: TabPanel; label: string; icon: string }[] = [
    { id: "ventas", label: "Ventas", icon: "ShoppingCart" },
    { id: "clientes", label: "CRM", icon: "Users" },
    { id: "historial", label: "Historial", icon: "History" },
]

export default function Estadisticas() {
    const [tabPanel, setTabPanel] = useState<TabPanel>("ventas")

    // Tema activo en <html data-theme>: se lee al montar (evita mismatch SSR)
    // y se observa para reaccionar si el tema cambia sin recargar la página.
    const [temaActivo, setTemaActivo] = useState("default")
    useEffect(() => {
        const leerTema = () => setTemaActivo(normalizarTema(document.documentElement.getAttribute("data-theme")))
        leerTema()
        const observer = new MutationObserver(leerTema)
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] })
        return () => observer.disconnect()
    }, [])
    const glowBento = GLOW_BENTO_POR_TEMA[temaActivo] ?? null
    const { productos, cargando: cargandoBase, recargar, relacionImagen, isMobile } = useEstadisticasDatos()
    const { dates, setDates, preset, setPreset, paginaActual, setPaginaActual, busquedaVentas, setBusquedaVentas, busquedaVentasDebounced, ordenVentas, setOrdenVentas, busquedaProd, setBusquedaProd, busquedaProdDebounced, catSelecProd, setCatSelecProd, ordenProd, setOrdenProd, prodSeleccionado, setProdSeleccionado, fotosModal, indiceFoto, setIndiceFoto, editando, setEditando, editVal, setEditVal, guardando, confirmAnularVentaId, setConfirmAnularVentaId, confirmAnularOrdenId, setConfirmAnularOrdenId, ordenEditando, setOrdenEditando, ordenFecha, setOrdenFecha, ordenMetodo, setOrdenMetodo, guardarEdicion, anularVenta, iniciarEdicionOrden, guardarEdicionOrden, anularOrden, descargarImagen } = useEstadisticasUI(recargar)

    // Rango contable elegido en el picker → métricas "respuestas de la BDD".
    // El preset "todo" pide el histórico completo vía ?todo=true.
    const rango = rangoDeDates(dates)
    const todo = preset === "todo"
    const { resumen, serie, statsProductos, historial, ventasProducto, cargando: cargandoStats } = useEstadisticasRango({
        rango,
        todo,
        pagina: paginaActual,
        busqueda: busquedaVentasDebounced,
        orden: ordenVentas,
        productoDetalle: prodSeleccionado?.producto ?? null,
    })
    const { ITEMS_POR_PAGINA, ordenesPaginadas, totalTickets, totalPaginas, categoriasCatalogo, productosFiltrados, getVentasProducto, totalVendido, totalGastos, gananciaNeta, ticketPromedio, cobrosPorMetodo, propinasPeriodo, conMetodo, porTerminal, globalCostProfit, top5, chartDataLine, chartDataBar, valFormatter, getPaginationRange } = useEstadisticasCalculos({ resumen, serie, statsProductos, historial, productos, busquedaProdDebounced, catSelecProd, ordenProd })
    const cargando = cargandoBase || cargandoStats
    const chartColors = useChartColors();
    const { tenant } = useTenant()
    const logoSrc = tenant?.logo || "/logo.png"
    const empresa = tenant?.empresa || "..."
    const periodoLabel = preset === "custom" && dates.from
        ? `${ETIQUETAS_PRESET.custom}: ${dates.from.toLocaleDateString()} — ${(dates.to ?? new Date()).toLocaleDateString()}`
        : ETIQUETAS_PRESET[preset]

    // Análisis Inteligente: se genera bajo demanda para el período que está
    // elegido arriba, así que va en la tarjeta de controles. Todas las
    // funciones están disponibles en todos los planes. En offline la
    // entrada se oculta: el análisis exige la serie histórica de la nube.
    const esLocal = obtenerModo() === "local"
    const analisis = useAnalisisInteligente({ desde: rango.desde, hasta: rango.hasta, todo })

    return (
        <div style={{ minHeight: "100vh", background: "var(--bg-app)" }}>


            {/* ── Hero ── */}
            <PageHeader
                gradiente="var(--gradient-3)"
                agColor="var(--ag-color-3)"
                agOpciones={{ count: 800 }}
                subtitulo="RENDIMIENTO EXPERTO"
                subtituloStyle={{ color: "rgba(255,255,255,0.6)", fontSize: "0.75rem", fontWeight: 700, letterSpacing: 1.2, marginBottom: 4, textTransform: "uppercase" }}
                titulo="Panel Estadístico"
                icono="ChartPie"
                iconoColor="var(--primary-soft)"
                tituloClase="hidden md:flex"
                tituloStyle={{ color: "var(--primary-soft)", fontSize: "1.7rem", fontWeight: 800, margin: "0 0 6px", alignItems: "center", gap: 10 }}
            />

            {/* ── Controls: Período (presets en español) + rango personalizado ── */}
            <div style={{ padding: "0 24px", marginTop: -60 }}>
                <div className="card fade-up" style={{ padding: "20px 24px", marginBottom: 20 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                <Icon name="Calendar" size={16} color="var(--text-muted)" />
                                <select
                                    value={preset}
                                    onChange={e => setPreset(e.target.value as PresetPeriodo)}
                                    style={{
                                        padding: "8px 12px",
                                        borderRadius: 10,
                                        border: "1px solid var(--border-primary)",
                                        background: "var(--bg-card2)",
                                        color: "var(--text-main)",
                                        fontSize: "0.82rem",
                                        fontWeight: 600,
                                        outline: "none",
                                        cursor: "pointer"
                                    }}
                                >
                                    <option value="mtd">Desde este mes</option>
                                    <option value="mes-anterior">Mes anterior</option>
                                    <option value="ultimos-30">Últimos 30 días</option>
                                    <option value="ytd">Año hasta la fecha</option>
                                    <option value="todo">Desde el principio</option>
                                    <option value="custom">Rango personalizado…</option>
                                </select>
                            </div>
                            {preset === "custom" && (
                                <div style={{ minWidth: 220, maxWidth: 360 }}>
                                    <DateRangePicker className="w-full" value={dates} onValueChange={setDates} selectPlaceholder="Rango personalizado" />
                                </div>
                            )}
                        </div>
                        {/* Botón del Análisis Inteligente: alineado a la derecha con el
                            período que analiza. Fuera de #report-container a propósito.
                            En Modo Local no se muestra (ver arriba). */}
                        {!esLocal && (
                        <button
                            onClick={analisis.abierto ? analisis.cerrar : analisis.generar}
                            disabled={analisis.cargando}
                            style={{
                                display: "flex", alignItems: "center", gap: 8,
                                padding: "9px 16px", borderRadius: 10, cursor: analisis.cargando ? "wait" : "pointer",
                                border: "1px solid var(--primary-mid)", background: "var(--primary-soft)",
                                color: "var(--primary-dark)", fontWeight: 800, fontSize: "0.82rem",
                                opacity: analisis.cargando ? 0.7 : 1, transition: "all 0.15s",
                            }}
                        >
                            <Icon name="Sparkles" size={16} color="var(--primary-mid)" />
                            {analisis.cargando ? "Analizando…" : analisis.abierto ? "Ocultar análisis" : "Análisis Inteligente"}
                        </button>
                        )}
                    </div>
                </div>

                <ToastBanner />

                {/* ── Análisis Inteligente (bajo demanda) ── */}
                {analisis.abierto && (
                    <PanelAnalisisInteligente
                        datos={analisis.datos}
                        cargando={analisis.cargando}
                        error={analisis.error}
                        onCerrar={analisis.cerrar}
                    />
                )}

                {/* ── Tabs: Ventas | Clientes (mismo período contable) ── */}
                <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                    {TABS_PANEL.map(t => (
                        <button
                            key={t.id}
                            onClick={() => setTabPanel(t.id)}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                padding: "10px 20px",
                                borderRadius: 12,
                                border: "none",
                                fontWeight: 700,
                                fontSize: "0.85rem",
                                cursor: "pointer",
                                background: tabPanel === t.id ? "var(--primary-mid)" : "var(--bg-card)",
                                color: tabPanel === t.id ? "#fff" : "var(--text-muted)",
                                boxShadow: "0 2px 8px rgba(0,0,0,0.05)",
                                transition: "all 0.2s",
                            }}
                        >
                            <Icon name={t.icon as any} size={16} />
                            {t.label}
                        </button>
                    ))}
                </div>

                {tabPanel === "ventas" && (
                    <>
                        {/* ── Corte de caja por turnos (Fase C) ── */}
                        <CardTurnos />

                        {/* ── CONTENEDOR PARA EL PDF ── */}
                        <div id="report-container" style={{ padding: 16, background: "var(--bg-card)", borderRadius: 12, overflow: "hidden", maxWidth: "100%" }}>
                            <ReporteHeader logoSrc={logoSrc} empresa={empresa} dates={dates} periodoLabel={periodoLabel} />
                            {glowBento ? (
                                <KpisMagicBento
                                    totalVendido={totalVendido}
                                    totalGastos={totalGastos}
                                    gananciaNeta={gananciaNeta}
                                    ticketPromedio={ticketPromedio}
                                    chartDataLine={chartDataLine}
                                    glowColor={glowBento}
                                />
                            ) : (
                                <KpisReporte totalVendido={totalVendido} totalGastos={totalGastos} gananciaNeta={gananciaNeta} ticketPromedio={ticketPromedio} />
                            )}
                            <ResumenCobros cobrosPorMetodo={cobrosPorMetodo} propinasPeriodo={propinasPeriodo} conMetodo={conMetodo} porTerminal={porTerminal} />
                            <GraficasReporte cargando={cargando} totalVendido={totalVendido} top5={top5} globalCostProfit={globalCostProfit} chartDataLine={chartDataLine} chartDataBar={chartDataBar} chartColors={chartColors} valFormatter={valFormatter} />
                        </div>

                        {/* ── Tabla del Historial de Ventas ── */}
                        <div style={{ marginTop: 32 }}>
                            <TablaHistorialVentas
                                totalTickets={totalTickets}
                                ordenesPaginadas={ordenesPaginadas}
                                busquedaVentas={busquedaVentas}
                                setBusquedaVentas={setBusquedaVentas}
                                ordenVentas={ordenVentas}
                                setOrdenVentas={setOrdenVentas}
                                paginaActual={paginaActual}
                                setPaginaActual={setPaginaActual}
                                totalPaginas={totalPaginas}
                                isMobile={isMobile}
                                ITEMS_POR_PAGINA={ITEMS_POR_PAGINA}
                                getPaginationRange={getPaginationRange}
                                editando={editando}
                                setEditando={setEditando}
                                editVal={editVal}
                                setEditVal={setEditVal}
                                guardando={guardando}
                                guardarEdicion={guardarEdicion}
                                setConfirmAnularVentaId={setConfirmAnularVentaId}
                                ordenEditando={ordenEditando}
                                setOrdenEditando={setOrdenEditando}
                                ordenFecha={ordenFecha}
                                setOrdenFecha={setOrdenFecha}
                                ordenMetodo={ordenMetodo}
                                setOrdenMetodo={setOrdenMetodo}
                                iniciarEdicionOrden={iniciarEdicionOrden}
                                guardarEdicionOrden={guardarEdicionOrden}
                                setConfirmAnularOrdenId={setConfirmAnularOrdenId}
                            />
                        </div>

                        {/* ── Estadísticas por Producto ── */}
                        <CatalogoProductosEstadisticas
                            categoriasCatalogo={categoriasCatalogo}
                            catSelecProd={catSelecProd}
                            setCatSelecProd={setCatSelecProd}
                            busquedaProd={busquedaProd}
                            setBusquedaProd={setBusquedaProd}
                            ordenProd={ordenProd}
                            setOrdenProd={setOrdenProd}
                            productosFiltrados={productosFiltrados}
                            cargando={cargando}
                            relacionImagen={relacionImagen}
                            onSeleccionar={setProdSeleccionado}
                        />

                        {/* ── Modal de detalle del producto ── */}
                        <ModalDetalleProducto
                            prod={prodSeleccionado}
                            fotosModal={fotosModal}
                            indiceFoto={indiceFoto}
                            setIndiceFoto={setIndiceFoto}
                            ventas={ventasProducto}
                            getVentasProducto={getVentasProducto}
                            descargarImagen={descargarImagen}
                            onClose={() => setProdSeleccionado(null)}
                        />

                        {/* ── Modal: Confirmar anular venta ── */}
                        <ModalConfirmarAnular
                            confirmAnularVentaId={confirmAnularVentaId}
                            onCancel={() => setConfirmAnularVentaId(null)}
                            onConfirm={anularVenta}
                        />

                        {/* ── Modal: Confirmar anular ticket completo ── */}
                        <ModalConfirmarAnularOrden
                            confirmAnularOrdenId={confirmAnularOrdenId}
                            nTicket={ordenesPaginadas.find(o => o.id === confirmAnularOrdenId)?.n_ticket ?? null}
                            onCancel={() => setConfirmAnularOrdenId(null)}
                            onConfirm={anularOrden}
                        />

                        <div />
                    </>
                )}

                {tabPanel === "clientes" && <TabCRM rango={rango} todo={todo} />}

                {tabPanel === "historial" && <TabHistorialCambios />}

                {/* El padding inferior se comparte entre tabs */}
                <div style={{ height: 32 }} />
            </div>
        </div>
    )
}
