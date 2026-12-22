"use client"
// ==============================================================================
// src/components/estadisticas/VentasTab.tsx
// Pestaña "Ventas" dividida en dos vistas para no apilar dos herramientas:
//   - Productos (por defecto): analítica del catálogo con métricas del período.
//   - Tickets: historial paginado con edición/anulación de tickets y renglones.
// La sub-vista vive en ?sub=productos|tickets (useSubTabUrl).
// ==============================================================================

import Tabs from "@/components/ui/Tabs"
import { useSubTabUrl } from "@/hooks/useSubTabUrl"
import type { UIEstadisticas } from "@/hooks/useEstadisticasUI"
import type { Orden, Producto, Venta } from "@/lib/api"
import CatalogoProductosEstadisticas from "./CatalogoProductosEstadisticas"
import TablaHistorialVentas from "./TablaHistorialVentas"
import ModalDetalleProducto from "./ModalDetalleProducto"
import ModalConfirmarAnular from "./ModalConfirmarAnular"
import ModalConfirmarAnularOrden from "./ModalConfirmarAnularOrden"

const SUBS_VENTAS = ["productos", "tickets"] as const
type SubVentas = typeof SUBS_VENTAS[number]

interface Props {
    ui: UIEstadisticas
    totalTickets: number
    ordenesPaginadas: Orden[]
    totalPaginas: number
    isMobile: boolean
    ITEMS_POR_PAGINA: number
    getPaginationRange: (current: number, total: number, mobile: boolean) => (number | "ellipsis")[]
    categoriasCatalogo: string[]
    productosFiltrados: Producto[]
    cargando: boolean
    relacionImagen: string
    ventasProducto: Venta[]
    getVentasProducto: (prod: Producto) => { totalVentas: number; totalVendido: number; totalGanancia: number; totalUnidades: number }
}

export default function VentasTab({
    ui,
    totalTickets,
    ordenesPaginadas,
    totalPaginas,
    isMobile,
    ITEMS_POR_PAGINA,
    getPaginationRange,
    categoriasCatalogo,
    productosFiltrados,
    cargando,
    relacionImagen,
    ventasProducto,
    getVentasProducto,
}: Props) {
    // La analítica de productos es la vista principal de una sección de
    // estadísticas; el historial operativo de tickets queda a un clic.
    const [sub, setSub] = useSubTabUrl<SubVentas>(SUBS_VENTAS, "productos")

    return (
        <>
            <Tabs
                small
                items={[
                    { id: "productos", label: "Productos", icon: "ChartBar" },
                    { id: "tickets", label: "Tickets", icon: "ReceiptText" },
                ]}
                value={sub}
                onChange={setSub}
                ariaLabel="Vistas de Ventas"
                style={{ marginBottom: 16 }}
            />

            {sub === "productos" && (
                <CatalogoProductosEstadisticas
                    categoriasCatalogo={categoriasCatalogo}
                    catSelecProd={ui.catSelecProd}
                    setCatSelecProd={ui.setCatSelecProd}
                    busquedaProd={ui.busquedaProd}
                    setBusquedaProd={ui.setBusquedaProd}
                    ordenProd={ui.ordenProd}
                    setOrdenProd={ui.setOrdenProd}
                    productosFiltrados={productosFiltrados}
                    cargando={cargando}
                    relacionImagen={relacionImagen}
                    onSeleccionar={ui.setProdSeleccionado}
                />
            )}

            {sub === "tickets" && (
                <TablaHistorialVentas
                    totalTickets={totalTickets}
                    ordenesPaginadas={ordenesPaginadas}
                    busquedaVentas={ui.busquedaVentas}
                    setBusquedaVentas={ui.setBusquedaVentas}
                    ordenVentas={ui.ordenVentas}
                    setOrdenVentas={ui.setOrdenVentas}
                    paginaActual={ui.paginaActual}
                    setPaginaActual={ui.setPaginaActual}
                    totalPaginas={totalPaginas}
                    isMobile={isMobile}
                    ITEMS_POR_PAGINA={ITEMS_POR_PAGINA}
                    getPaginationRange={getPaginationRange}
                    editando={ui.editando}
                    setEditando={ui.setEditando}
                    editVal={ui.editVal}
                    setEditVal={ui.setEditVal}
                    guardando={ui.guardando}
                    guardarEdicion={ui.guardarEdicion}
                    setConfirmAnularVentaId={ui.setConfirmAnularVentaId}
                    ordenEditando={ui.ordenEditando}
                    setOrdenEditando={ui.setOrdenEditando}
                    ordenFecha={ui.ordenFecha}
                    setOrdenFecha={ui.setOrdenFecha}
                    ordenMetodo={ui.ordenMetodo}
                    setOrdenMetodo={ui.setOrdenMetodo}
                    iniciarEdicionOrden={ui.iniciarEdicionOrden}
                    guardarEdicionOrden={ui.guardarEdicionOrden}
                    setConfirmAnularOrdenId={ui.setConfirmAnularOrdenId}
                />
            )}

            <ModalDetalleProducto
                prod={ui.prodSeleccionado}
                fotosModal={ui.fotosModal}
                indiceFoto={ui.indiceFoto}
                setIndiceFoto={ui.setIndiceFoto}
                ventas={ventasProducto}
                getVentasProducto={getVentasProducto}
                descargarImagen={ui.descargarImagen}
                onClose={() => ui.setProdSeleccionado(null)}
            />
            <ModalConfirmarAnular
                confirmAnularVentaId={ui.confirmAnularVentaId}
                onCancel={() => ui.setConfirmAnularVentaId(null)}
                onConfirm={ui.anularVenta}
            />
            <ModalConfirmarAnularOrden
                confirmAnularOrdenId={ui.confirmAnularOrdenId}
                nTicket={ordenesPaginadas.find(o => o.id === ui.confirmAnularOrdenId)?.n_ticket ?? null}
                onCancel={() => ui.setConfirmAnularOrdenId(null)}
                onConfirm={ui.anularOrden}
            />
        </>
    )
}
