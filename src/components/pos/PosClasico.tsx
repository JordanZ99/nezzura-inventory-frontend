"use client"
// ==============================================================================
// src/components/pos/PosClasico.tsx  —  Punto de Venta clásico (preset tienda)
// ==============================================================================
// "Modo caja": barra superior fina, catálogo con scroll propio y riel de
// ticket a altura completa (≥1024px). En pantallas menores el ticket vive en
// un bottom sheet y una barra fija inferior; el cobro se abre como diálogo
// encima del ticket (CobroDialog) sin ocultar los artículos.
// La lógica de negocio (PEPS, cobro, persistencia) vive en src/hooks/usePos*.ts
// y se pasa a los componentes como un solo objeto `pago` (usePosCarrito).
// ==============================================================================

import { useState } from "react"
import { ToastBanner } from "@/components/ui/Toast"
import Icon from "@/components/ui/Icon"
import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { usePosDatos } from "@/hooks/usePosDatos"
import { usePosUI } from "@/hooks/usePosUI"
import { usePosCarrito } from "@/hooks/usePosCarrito"
import { GridProductos } from "@/components/pos/GridProductos"
import { CarritoDesktop } from "@/components/pos/CarritoDesktop"
import { BarraCarritoMovil } from "@/components/pos/BarraCarritoMovil"
import { DrawerCarritoMovil } from "@/components/pos/DrawerCarritoMovil"
import { CobroDialog } from "@/components/pos/CobroDialog"
import { ModalVariacion } from "@/components/pos/ModalVariacion"
import { ModalVentaLibre } from "@/components/pos/ModalVentaLibre"
import { ModalAdvertenciaStock } from "@/components/pos/ModalAdvertenciaStock"
import { ModalClientePos } from "@/components/pos/ModalClientePos"
import TurnoPos from "@/components/pos/TurnoPos"
import { CAMPOS_CLIENTE_DEFAULT } from "@/contexts/TenantContext"

export default function PosClasico() {
    const { tenant } = useTenant()
    const { empleado, modoEmpleados, salir } = useEmpleado()
    const logoSrc = tenant?.logo || "/logo.png"
    const empresa = tenant?.empresa || "Nezzura Digital"

    // Modal de Venta libre (botón de la barra del catálogo): su lógica de
    // carrito vive en posCarrito.agregarVentaLibre
    const [modalVentaLibre, setModalVentaLibre] = useState(false)

    // ── Hooks de dominio (Fase 1) ──
    const datos = usePosDatos()
    const ui = usePosUI({ productos: datos.productos })
    const posCarrito = usePosCarrito({
        productos: datos.productos,
        lotes: datos.lotes,
        terminales: datos.terminales,
        recargar: datos.recargar,
        setCarritoAbierto: ui.setCarritoAbierto,
        metodoPagoInicial: tenant?.metodo_pago_default,
    })

    const { productos, terminales, cargando, relacionImagen } = datos
    const {
        busqueda, setBusqueda,
        categoriaSeleccionada, setCategoriaSeleccionada,
        ordenamiento, setOrdenamiento,
        carritoAbierto, setCarritoAbierto,
        categorias, productosFiltrados,
    } = ui
    const {
        modalVariacion, setModalVariacion,
        modalAdvertencia,
        modalCliente,
        agregarAlCarrito, agregarConVariacion, agregarVentaLibre,
        confirmarCobroConAdvertencia, cancelarAdvertencia,
        seleccionarClientePos, setOpenModalCliente,
    } = posCarrito

    return (
        <div className="pos-shell">
            {/* ── Barra superior fina (reemplaza el hero decorativo) ── */}
            <header className="pos-topbar">
                <div className="pos-topbar-brand">
                    <img src={logoSrc} alt="" className="pos-topbar-logo" />
                    <div style={{ minWidth: 0 }}>
                        <h1 className="pos-topbar-title">Punto de venta</h1>
                        <p className="pos-topbar-sub">{empresa}</p>
                    </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    {/* Turno de caja visible y accesible desde el POS: evita que el
                        cajero olvide abrirlo al iniciar una venta. */}
                    <TurnoPos />
                    {/* En escritorio Venta libre vive junto al turno; en móvil
                        se conserva en la toolbar del catálogo. */}
                    <button
                        type="button"
                        className="pos-venta-libre-topbar"
                        title="Cobrar algo que no está registrado en inventario"
                        onClick={() => setModalVentaLibre(true)}
                    >
                        <Icon name="Plus" size={15} /> Venta libre
                    </button>
                    {empleado?.nombre && (
                        <span className="pos-topbar-meta" title={`Sesión de ${empleado.nombre}`}>
                            <Icon name="UserRound" size={13} />
                            {empleado.nombre}
                        </span>
                    )}
                    {modoEmpleados && empleado && (
                        <button
                            type="button"
                            onClick={() => void salir().then(() => window.location.assign("/empleado"))}
                            title="Cerrar sesión de empleado y cambiar de turno"
                            aria-label="Cambiar empleado"
                            style={{
                                display: "inline-flex", alignItems: "center", gap: 5, padding: "6px 10px",
                                borderRadius: 10, border: "1px solid var(--border-primary)",
                                background: "var(--bg-card2)", color: "var(--text-main)",
                                fontWeight: 700, fontSize: "0.74rem", cursor: "pointer",
                            }}
                        >
                            <Icon name="LogOut" size={13} />
                            <span className="hidden sm:inline">Cambiar empleado</span>
                        </button>
                    )}
                </div>
            </header>

            {/* Mensaje de resultado (toast global) */}
            <ToastBanner />

            {/* ── Cuerpo: catálogo scrolleable + riel de ticket ── */}
            <div className="pos-content">
                <main className="pos-catalogo">
                    <GridProductos
                        categorias={categorias}
                        categoriaSeleccionada={categoriaSeleccionada}
                        setCategoriaSeleccionada={setCategoriaSeleccionada}
                        busqueda={busqueda}
                        setBusqueda={setBusqueda}
                        ordenamiento={ordenamiento}
                        setOrdenamiento={setOrdenamiento}
                        cargando={cargando}
                        productosFiltrados={productosFiltrados}
                        relacionImagen={relacionImagen}
                        agregarAlCarrito={agregarAlCarrito}
                        onVentaLibre={() => setModalVentaLibre(true)}
                        catalogoVacio={!cargando && productos.length === 0}
                    />
                </main>

                <CarritoDesktop pago={posCarrito} productos={productos} />
            </div>

            {/* ── Barra fija de ticket (móvil / tablet <1024px) ── */}
            {posCarrito.carrito.length > 0 && (
                <BarraCarritoMovil
                    totalItems={posCarrito.totalItems}
                    totalCarrito={posCarrito.totalCarrito}
                    onClick={() => setCarritoAbierto(true)}
                />
            )}

            {/* ── Bottom sheet del ticket ── */}
            {carritoAbierto && (
                <DrawerCarritoMovil
                    pago={posCarrito}
                    productos={productos}
                    setCarritoAbierto={setCarritoAbierto}
                />
            )}

            {/* ── Diálogo de cobro (encima del ticket, sin ocultar artículos) ── */}
            {posCarrito.panelCobro && (
                <CobroDialog pago={posCarrito} terminales={terminales} />
            )}

            {/* ── Modal de selección de variación ── */}
            {modalVariacion.visible && modalVariacion.prod && (
                <ModalVariacion
                    prod={modalVariacion.prod}
                    onSeleccionar={agregarConVariacion}
                    onCancelar={() => setModalVariacion({ visible: false, prod: null })}
                />
            )}

            {/* ── Modal de Venta libre ── */}
            {modalVentaLibre && (
                <ModalVentaLibre
                    categorias={categorias}
                    onAgregar={(descripcion, precio, costo, categoria) => {
                        agregarVentaLibre(descripcion, precio, costo, categoria)
                        setModalVentaLibre(false)
                    }}
                    onCancelar={() => setModalVentaLibre(false)}
                />
            )}

            {/* ── Advertencia de stock insuficiente ── */}
            {modalAdvertencia.visible && (
                <ModalAdvertenciaStock
                    nombres={modalAdvertencia.nombres}
                    onConfirmar={confirmarCobroConAdvertencia}
                    onCancelar={cancelarAdvertencia}
                />
            )}

            {/* ── Cliente (identificar / registrar al vuelo, Fase B) ── */}
            {modalCliente && (
                <ModalClientePos
                    campos={tenant?.cliente_campos ?? CAMPOS_CLIENTE_DEFAULT}
                    valorPunto={posCarrito.valorPunto}
                    onSeleccionar={seleccionarClientePos}
                    onCancelar={() => setOpenModalCliente(false)}
                />
            )}
        </div>
    )
}
