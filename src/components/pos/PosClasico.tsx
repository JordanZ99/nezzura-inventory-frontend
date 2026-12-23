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
import PageHeader from "@/components/ui/PageHeader"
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
    const { empleado } = useEmpleado()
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
            {/* ── Hero compacto: banda Antigravity detrás del título y los
                controles de caja. Mismo lenguaje que Estadísticas pero con
                gradiente-4 y partículas ag-color-2; .pos-content lo remonta
                sobre su borde inferior para no robar altura al catálogo. ── */}
            <PageHeader
                compacto
                gradiente="var(--gradient-4)"
                agColor="var(--ag-color-2)"
                subtitulo={empresa}
                subtituloClase="md:hidden pos-hero-fg"
                subtituloStyle={{
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    letterSpacing: 1.1,
                    margin: 0,
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                }}
                titulo="Punto de venta"
                icono="ShoppingCart"
                iconoColor="currentColor"
                tituloClase="pos-hero-fg"
                tituloStyle={{
                    fontSize: "1.5rem",
                    fontWeight: 800,
                    lineHeight: 1.2,
                    margin: 0,
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                }}
                acciones={(
                    <>
                        {/* Turno de caja visible y accesible desde el POS: evita que el
                            cajero olvide abrirlo al iniciar una venta. */}
                        <TurnoPos carritoActivo={posCarrito.carrito.length > 0 || posCarrito.panelCobro} />
                        {empleado?.nombre && (
                            <span className="pos-hero-meta" title={`Sesión de ${empleado.nombre}`}>
                                <Icon name="UserRound" size={13} />
                                <span className="pos-hero-meta-texto">{empleado.nombre}</span>
                            </span>
                        )}
                    </>
                )}
            />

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
