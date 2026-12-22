"use client"
// ==============================================================================
// src/app/estadisticas/page.tsx — Centro financiero del negocio
// Orquestador de la sección: hero compacto con Antigravity (los controles de
// período y pestañas se superponen a su borde), selector de período compartido,
// pestañas con un único componente accesible (Tabs) y permisos por rol. Pestañas:
//   - Resumen: 4 KPIs, ecuación del resultado, evolución y análisis bajo demanda.
//   - Ventas: sub-vistas Productos (analítica) y Tickets (historial editable).
//   - Gastos: análisis + gestión (vivía en /gastos, ahora redirige).
//   - CRM: cartera + fidelización plegable (Clientes / puntos / LTV).
//   - Registro: actividad e inventario (ventana propia de 90 días).
// Los cálculos pesados los hace la BDD (/stats/*); aquí solo se dibuja.
// ==============================================================================

import dynamic from "next/dynamic"
import { useEffect, useMemo, useRef, useState } from "react"
import Tabs from "@/components/ui/Tabs"
import PageHeader from "@/components/ui/PageHeader"
import { ToastBanner } from "@/components/ui/Toast"
import { CargandoBloque } from "@/components/ui/Loader"
import PeriodoBar from "@/components/estadisticas/PeriodoBar"
import VentasTab from "@/components/estadisticas/VentasTab"
import TabCRM from "@/components/estadisticas/TabCRM"
import TabHistorialCambios from "@/components/estadisticas/TabHistorialCambios"
import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useEstadisticasDatos } from "@/hooks/useEstadisticasDatos"
import { rangoDeDates, useEstadisticasRango } from "@/hooks/useEstadisticasRango"
import { useEstadisticasCalculos } from "@/hooks/useEstadisticasCalculos"
import { useEstadisticasUI } from "@/hooks/useEstadisticasUI"
import { obtenerModo } from "@/lib/local/modo"

// Recharts pesa: el Resumen y la pestaña Gastos se cargan bajo demanda.
const ResumenReporte = dynamic(() => import("@/components/estadisticas/ResumenReporte"), {
    ssr: false,
    loading: () => <CargandoBloque mensaje="Cargando resumen…" compacto style={{ padding: 40 }} />,
})
const GastosTab = dynamic(() => import("@/components/estadisticas/GastosTab"), {
    ssr: false,
    loading: () => <CargandoBloque mensaje="Cargando gastos…" compacto style={{ padding: 40 }} />,
})

// Tabs del panel. "historial" (Registro) queda fusionado aquí (ledger append-only).
type TabPanel = "resumen" | "ventas" | "gastos" | "crm" | "historial"
const TABS_PANEL: { id: TabPanel; label: string; icon: string }[] = [
    { id: "resumen", label: "Resumen", icon: "ChartPie" },
    { id: "ventas", label: "Ventas", icon: "ShoppingCart" },
    { id: "gastos", label: "Gastos", icon: "Receipt" },
    { id: "crm", label: "CRM", icon: "Users" },
    { id: "historial", label: "Registro", icon: "History" },
]

export default function Estadisticas() {
    const { tenant } = useTenant()
    const { puede } = useEmpleado()
    const puedeEstadisticas = puede("estadisticas")
    const puedeGastos = puede("gastos")
    const empresa = tenant?.empresa || "..."

    // El Registro de actividad es del backend (solo-nube): se oculta en modo
    // demo y en Modo Local para no pedir al servidor un endpoint que no existe.
    const [esNube, setEsNube] = useState(false)
    useEffect(() => { setEsNube(obtenerModo() === "nube") }, [])

    // Solo se muestran las pestañas permitidas por el rol. Un empleado que
    // únicamente registra gastos entra directo a la pestaña Gastos.
    const tabsDisponibles = useMemo(
        () => TABS_PANEL.filter(t => {
            if (t.id === "historial") return esNube
            if (t.id === "gastos") return puedeGastos
            return puedeEstadisticas
        }),
        [puedeEstadisticas, puedeGastos, esNube]
    )

    const [tabPanel, setTabPanel] = useState<TabPanel>("resumen")
    const [urlLista, setUrlLista] = useState(false)
    const tabsRef = useRef(tabsDisponibles)
    tabsRef.current = tabsDisponibles

    // Si la pestaña activa deja de estar disponible (p. ej. Registro al
    // detectarse un modo sin backend), caer a la primera permitida.
    useEffect(() => {
        if (tabsDisponibles.length > 0 && !tabsDisponibles.some(t => t.id === tabPanel)) {
            setTabPanel(tabsDisponibles[0].id)
        }
    }, [tabsDisponibles, tabPanel])

    // Lee ?tab= al montar y en navegación atrás/adelante; si no es válida o el
    // rol no la permite, cae a la primera pestaña disponible.
    useEffect(() => {
        const leer = () => {
            const permitidos = tabsRef.current.map(t => t.id)
            if (permitidos.length === 0) return
            const pedida = new URLSearchParams(window.location.search).get("tab") as TabPanel | null
            const destino = pedida && permitidos.includes(pedida) ? pedida : permitidos[0]
            setTabPanel(destino)
        }
        leer()
        setUrlLista(true)
        window.addEventListener("popstate", leer)
        return () => window.removeEventListener("popstate", leer)
    }, [puedeEstadisticas, puedeGastos, esNube])

    // Refleja la pestaña activa en la URL sin recargar (replaceState). El
    // parámetro ?sub= lo conserva la pestaña activa: cada hija lo lee/escribe
    // con useSubTabUrl y el cambio de pestaña lo limpia en cambiarTab.
    useEffect(() => {
        if (!urlLista) return
        const url = new URL(window.location.href)
        url.searchParams.set("tab", tabPanel)
        window.history.replaceState(null, "", url.toString())
    }, [tabPanel, urlLista])

    /** Cambio de pestaña hecho por el usuario: la sub-vista anterior no aplica. */
    function cambiarTab(nuevo: string) {
        if (nuevo === tabPanel) return
        setTabPanel(nuevo as TabPanel)
        const url = new URL(window.location.href)
        url.searchParams.delete("sub")
        url.searchParams.delete("filtro")
        window.history.replaceState(null, "", url.toString())
    }

    const {
        productos, cargando: cargandoBase, recargar, relacionImagen, isMobile,
    } = useEstadisticasDatos(puedeEstadisticas)
    const ui = useEstadisticasUI(recargar)
    const {
        dates, setDates, preset, setPreset,
        paginaActual, busquedaVentasDebounced, ordenVentas,
        busquedaProdDebounced, catSelecProd, ordenProd,
        prodSeleccionado,
    } = ui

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
        habilitado: puedeEstadisticas,
    })
    const {
        ITEMS_POR_PAGINA, ordenesPaginadas, totalTickets, totalPaginas, categoriasCatalogo,
        productosFiltrados, getVentasProducto, totalVendido, gananciaBruta, totalGastos,
        gastosPendientes, gananciaNeta, ticketPromedio, getPaginationRange,
    } = useEstadisticasCalculos({
        resumen, statsProductos, historial, productos,
        busquedaProdDebounced, catSelecProd, ordenProd,
    })
    const cargando = cargandoBase || cargandoStats

    /** Salto real a Gastos con el filtro "Pendientes" ya activo. */
    function verGastosPendientes() {
        const url = new URL(window.location.href)
        url.searchParams.set("tab", "gastos")
        url.searchParams.set("sub", "movimientos")
        url.searchParams.set("filtro", "pendiente")
        window.history.replaceState(null, "", url.toString())
        setTabPanel("gastos")
    }

    return (
        <div className="est-shell">
            {/* ── Hero compacto: banda Antigravity detrás de los controles ──
                Mismo lenguaje que Ajustes (gradiente-5 + partículas) pero más
                bajo; .est-content lo remonta para que período y pestañas
                floten sobre su borde sin robar espacio a los datos. */}
            <PageHeader
                compacto
                gradiente="var(--gradient-5)"
                agColor="var(--ag-color-5)"
                subtitulo={empresa}
                subtituloClase="md:hidden"
                subtituloStyle={{
                    color: "var(--on-primary)",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    letterSpacing: 1.1,
                    margin: 0,
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                }}
                titulo="Estadísticas"
                icono="ChartPie"
                iconoColor="var(--on-primary)"
                tituloClase=""
                tituloStyle={{
                    color: "var(--on-primary)",
                    fontSize: "1.5rem",
                    fontWeight: 800,
                    lineHeight: 1.2,
                    margin: 0,
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                }}
            />

            <div className="est-content">
                <ToastBanner />

                {/* ── Período compartido (Resumen, Ventas, Gastos, CRM) ── */}
                {tabPanel !== "historial" && (
                    <PeriodoBar
                        preset={preset}
                        setPreset={setPreset}
                        dates={dates}
                        setDates={setDates}
                        cargando={cargando}
                    />
                )}

                {/* ── Navegación principal: un único componente de pestañas ── */}
                {tabsDisponibles.length > 1 && (
                    <Tabs
                        items={tabsDisponibles.map(t => ({ id: t.id, label: t.label, icon: t.icon }))}
                        value={tabPanel}
                        onChange={cambiarTab}
                        ariaLabel="Secciones de Estadísticas"
                        style={{ marginBottom: 16 }}
                    />
                )}

                {/* ── Resumen ── */}
                {tabPanel === "resumen" && puedeEstadisticas && (
                    <ResumenReporte
                        cargando={cargando}
                        totalVendido={totalVendido}
                        gananciaBruta={gananciaBruta}
                        totalGastos={totalGastos}
                        gastosPendientes={gastosPendientes}
                        gananciaNeta={gananciaNeta}
                        ticketPromedio={ticketPromedio}
                        serie={serie}
                        resumen={resumen}
                        onVerGastosPendientes={puedeGastos ? verGastosPendientes : undefined}
                    />
                )}

                {/* ── Ventas: Productos (analítica) y Tickets (historial) ── */}
                {tabPanel === "ventas" && puedeEstadisticas && (
                    <VentasTab
                        ui={ui}
                        totalTickets={totalTickets}
                        ordenesPaginadas={ordenesPaginadas}
                        totalPaginas={totalPaginas}
                        isMobile={isMobile}
                        ITEMS_POR_PAGINA={ITEMS_POR_PAGINA}
                        getPaginationRange={getPaginationRange}
                        categoriasCatalogo={categoriasCatalogo}
                        productosFiltrados={productosFiltrados}
                        cargando={cargando}
                        relacionImagen={relacionImagen}
                        ventasProducto={ventasProducto}
                        getVentasProducto={getVentasProducto}
                    />
                )}

                {/* ── Gastos: análisis + gestión completa ── */}
                {tabPanel === "gastos" && puedeGastos && (
                    <GastosTab
                        rango={rango}
                        todo={todo}
                        totalVendido={puedeEstadisticas ? totalVendido : undefined}
                    />
                )}

                {/* ── CRM ── */}
                {tabPanel === "crm" && puedeEstadisticas && <TabCRM rango={rango} todo={todo} />}

                {/* ── Registro (actividad + inventario, ventana propia) ── */}
                {tabPanel === "historial" && puedeEstadisticas && <TabHistorialCambios />}

                <div style={{ height: 32 }} />
            </div>
        </div>
    )
}
