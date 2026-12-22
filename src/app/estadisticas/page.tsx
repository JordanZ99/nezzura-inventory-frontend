"use client"
// ==============================================================================
// src/app/estadisticas/page.tsx — Centro financiero del negocio
// Orquestador de la sección: barra superior fina (patrón POS), selector de
// período compartido, pestañas sincronizadas con la URL (?tab=) y permisos por
// rol. Pestañas:
//   - Resumen: KPIs, flujo financiero, evolución ventas/gastos/ganancia.
//   - Ventas: historial de tickets editable/anulable + catálogo con métricas.
//   - Gastos: análisis y gestión completa (vivía en /gastos, ahora redirige).
//   - CRM: cartera, fidelización y LTV.
//   - Historial: ledger de actividad e inventario (ventana propia de 90 días).
// Los cálculos pesados los hace la BDD (/stats/*); aquí solo se dibuja.
// ==============================================================================

import dynamic from "next/dynamic"
import { useEffect, useMemo, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import SlidingPills from "@/components/ui/SlidingPills"
import { ToastBanner } from "@/components/ui/Toast"
import { CargandoBloque } from "@/components/ui/Loader"
import TabCRM from "@/components/estadisticas/TabCRM"
import TabHistorialCambios from "@/components/estadisticas/TabHistorialCambios"
import PeriodoBar from "@/components/estadisticas/PeriodoBar"
import TablaHistorialVentas from "@/components/estadisticas/TablaHistorialVentas"
import CatalogoProductosEstadisticas from "@/components/estadisticas/CatalogoProductosEstadisticas"
import ModalDetalleProducto from "@/components/estadisticas/ModalDetalleProducto"
import ModalConfirmarAnular from "@/components/estadisticas/ModalConfirmarAnular"
import ModalConfirmarAnularOrden from "@/components/estadisticas/ModalConfirmarAnularOrden"
import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useEstadisticasDatos } from "@/hooks/useEstadisticasDatos"
import { rangoDeDates, useEstadisticasRango } from "@/hooks/useEstadisticasRango"
import { useEstadisticasCalculos } from "@/hooks/useEstadisticasCalculos"
import { useEstadisticasUI } from "@/hooks/useEstadisticasUI"

// Recharts pesa: el Resumen y la pestaña Gastos se cargan bajo demanda.
const ResumenReporte = dynamic(() => import("@/components/estadisticas/ResumenReporte"), {
    ssr: false,
    loading: () => <CargandoBloque mensaje="Cargando resumen…" compacto style={{ padding: 40 }} />,
})
const GastosTab = dynamic(() => import("@/components/estadisticas/GastosTab"), {
    ssr: false,
    loading: () => <CargandoBloque mensaje="Cargando gastos…" compacto style={{ padding: 40 }} />,
})

// Tabs del panel. "historial" queda fusionado aquí (ledger append-only).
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
    const logoSrc = tenant?.logo || "/logo.png"
    const empresa = tenant?.empresa || "..."

    // Solo se muestran las pestañas permitidas por el rol. Un empleado que
    // únicamente registra gastos entra directo a la pestaña Gastos.
    const tabsDisponibles = useMemo(
        () => TABS_PANEL.filter(t => {
            if (t.id === "gastos") return puedeGastos
            return puedeEstadisticas
        }),
        [puedeEstadisticas, puedeGastos]
    )

    const [tabPanel, setTabPanel] = useState<TabPanel>("resumen")
    const [urlLista, setUrlLista] = useState(false)
    const tabsRef = useRef(tabsDisponibles)
    tabsRef.current = tabsDisponibles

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
    }, [puedeEstadisticas, puedeGastos])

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
        dates, setDates, preset, setPreset, paginaActual, setPaginaActual,
        busquedaVentas, setBusquedaVentas, busquedaVentasDebounced, ordenVentas, setOrdenVentas,
        busquedaProd, setBusquedaProd, busquedaProdDebounced, catSelecProd, setCatSelecProd,
        ordenProd, setOrdenProd, prodSeleccionado, setProdSeleccionado, fotosModal, indiceFoto,
        setIndiceFoto, editando, setEditando, editVal, setEditVal, guardando,
        confirmAnularVentaId, setConfirmAnularVentaId, confirmAnularOrdenId, setConfirmAnularOrdenId,
        ordenEditando, setOrdenEditando, ordenFecha, setOrdenFecha, ordenMetodo, setOrdenMetodo,
        guardarEdicion, anularVenta, iniciarEdicionOrden, guardarEdicionOrden, anularOrden, descargarImagen,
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
        gastosPendientes, gananciaNeta, ticketPromedio, cobrosPorMetodo, propinasPeriodo,
        conMetodo, porTerminal, getPaginationRange,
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
            {/* ── Barra superior fina (patrón POS, sin hero decorativo) ── */}
            <header className="pos-topbar">
                <div className="pos-topbar-brand">
                    <img src={logoSrc} alt="" className="pos-topbar-logo" />
                    <div style={{ minWidth: 0 }}>
                        <h1 className="pos-topbar-title">Estadísticas</h1>
                        <p className="pos-topbar-sub">{empresa}</p>
                    </div>
                </div>
            </header>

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

                {/* ── Pestañas ── */}
                {tabsDisponibles.length > 1 && (
                    <SlidingPills
                        items={tabsDisponibles.map(t => ({
                            value: t.id,
                            label: (
                                <>
                                    <Icon name={t.icon as never} size={16} />
                                    {t.label}
                                </>
                            ),
                        }))}
                        value={tabPanel}
                        onChange={cambiarTab}
                        ariaLabel="Secciones de Estadísticas"
                        activeBackground="var(--primary-mid)"
                        radius={12}
                        padding="9px 14px"
                        gap={6}
                        fontSize="0.84rem"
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
                        rango={rango}
                        todo={todo}
                        onVerGastosPendientes={puedeGastos ? verGastosPendientes : undefined}
                    />
                )}

                {/* ── Ventas: historial de tickets + catálogo con métricas ── */}
                {tabPanel === "ventas" && puedeEstadisticas && (
                    <>
                        <div>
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
                        <ModalConfirmarAnular
                            confirmAnularVentaId={confirmAnularVentaId}
                            onCancel={() => setConfirmAnularVentaId(null)}
                            onConfirm={anularVenta}
                        />
                        <ModalConfirmarAnularOrden
                            confirmAnularOrdenId={confirmAnularOrdenId}
                            nTicket={ordenesPaginadas.find(o => o.id === confirmAnularOrdenId)?.n_ticket ?? null}
                            onCancel={() => setConfirmAnularOrdenId(null)}
                            onConfirm={anularOrden}
                        />
                    </>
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

                {/* ── Historial (actividad + inventario, ventana propia) ── */}
                {tabPanel === "historial" && puedeEstadisticas && <TabHistorialCambios />}

                <div style={{ height: 32 }} />
            </div>
        </div>
    )
}
