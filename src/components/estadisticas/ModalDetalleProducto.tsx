"use client"
// ==============================================================================
// src/components/estadisticas/ModalDetalleProducto.tsx
// Modal de detalle de producto: galería de fotos con flechas/contador/descarga,
// métricas principales, códigos y tabla de ventas del producto. El bloque más
// grande del módulo — extraído a su propio archivo.
// ==============================================================================

import type { Dispatch, SetStateAction } from "react"
import type { Producto, Venta } from "@/lib/api"
import Icon from "@/components/ui/Icon"
import Pill from "@/components/ui/Pill"
import { fmtMoneda, fmtFecha } from "@/lib/formato"
import { resolverUrlImagen } from "@/lib/imagen-url"
import { useTenant } from "@/contexts/TenantContext"

interface Props {
    prod: Producto | null
    fotosModal: { url: string; orden: number }[]
    indiceFoto: number
    setIndiceFoto: Dispatch<SetStateAction<number>>
    ventas: Venta[]
    getVentasProducto: (prod: Producto) => { totalVentas: number; totalVendido: number; totalGanancia: number; totalUnidades: number }
    descargarImagen: (url: string, nombre: string) => void
    onClose: () => void
}

export default function ModalDetalleProducto({ prod, fotosModal, indiceFoto, setIndiceFoto, ventas, getVentasProducto, descargarImagen, onClose }: Props) {
    const { tenant } = useTenant()
    const zona = tenant?.zona_horaria
    const controlarInventario = tenant?.controlar_inventario !== false
    if (!prod) return null
    const stats = getVentasProducto(prod)
    const costoProm = prod.costo_promedio ?? 0
    const precioVenta = prod.precio_venta ?? 0
    const margen = precioVenta > 0 ? ((precioVenta - costoProm) / precioVenta) * 100 : 0
    return (
        <div style={{
            position: "fixed", inset: 0, zIndex: 9999,
            display: "flex", alignItems: "center", justifyContent: "center",
            background: "var(--overlay-bg)",
            backdropFilter: "blur(4px)",
            WebkitBackdropFilter: "blur(4px)",
            padding: 24
        }} onClick={onClose}>
            <div
                className="fade-up"
                onClick={e => e.stopPropagation()}
                style={{
                    background: "var(--surface-card)",
                    borderRadius: 20,
                    maxWidth: 500,
                    width: "100%",
                    maxHeight: "90vh",
                    overflowY: "auto",
                    boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
                    border: "1px solid var(--border-default)",
                }}
            >
                {/* Header con foto */}
                <div style={{
                    position: "relative",
                    height: 200,
                    background: "var(--gradient-bg-login)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    overflow: "hidden",
                    borderRadius: "20px 20px 0 0"
                }}>
                    {fotosModal.length > 0 ? (
                        <>
                            <img
                                src={resolverUrlImagen(fotosModal[indiceFoto].url)}
                                alt={prod.producto}
                                style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", padding: 16 }}
                            />
                            {/* Flecha izquierda */}
                            {indiceFoto > 0 && (
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setIndiceFoto(i => i - 1) }}
                                    aria-label="Foto anterior"
                                    title="Foto anterior"
                                    style={{
                                        position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)",
                                        width: 32, height: 32, borderRadius: "50%",
                                        background: "rgba(0,0,0,0.5)", border: "none",
                                        display: "flex", alignItems: "center", justifyContent: "center",
                                        cursor: "pointer", backdropFilter: "blur(4px)",
                                        transition: "all 0.15s"
                                    }}
                                    onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.7)" }}
                                    onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.5)" }}
                                >
                                    <Icon name="ChevronLeft" size={18} color="#fff" />
                                </button>
                            )}
                            {/* Flecha derecha */}
                            {indiceFoto < fotosModal.length - 1 && (
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); setIndiceFoto(i => i + 1) }}
                                    aria-label="Foto siguiente"
                                    title="Foto siguiente"
                                    style={{
                                        position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                                        width: 32, height: 32, borderRadius: "50%",
                                        background: "rgba(0,0,0,0.5)", border: "none",
                                        display: "flex", alignItems: "center", justifyContent: "center",
                                        cursor: "pointer", backdropFilter: "blur(4px)",
                                        transition: "all 0.15s"
                                    }}
                                    onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.7)" }}
                                    onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.5)" }}
                                >
                                    <Icon name="ChevronRight" size={18} color="#fff" />
                                </button>
                            )}
                            {/* Contador */}
                            {fotosModal.length > 1 && (
                                <div style={{
                                    position: "absolute", bottom: 8, left: "50%", transform: "translateX(-50%)",
                                    background: "rgba(0,0,0,0.5)", borderRadius: 10,
                                    padding: "2px 10px", fontSize: "0.75rem", fontWeight: 700,
                                    color: "#fff", backdropFilter: "blur(4px)"
                                }}>
                                    {indiceFoto + 1} / {fotosModal.length}
                                </div>
                            )}
                        </>
                    ) : (
                        <Icon name="Package" size={64} color="var(--text-secondary)" />
                    )}
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation()
                            if (fotosModal.length > 0) {
                                descargarImagen(fotosModal[indiceFoto].url, prod.producto)
                            } else if (prod.imagen && prod.imagen !== "No hay foto") {
                                descargarImagen(prod.imagen, prod.producto)
                            }
                        }}
                        title="Descargar imagen"
                        aria-label="Descargar imagen del producto"
                        style={{
                            position: "absolute", top: 12, left: 12,
                            width: 32, height: 32,
                            borderRadius: "50%",
                            background: "rgba(0,0,0,0.4)",
                            border: "none",
                            color: "#fff",
                            fontSize: "1.1rem",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            backdropFilter: "blur(4px)"
                        }}
                    >
                        <Icon name="Download" size={15} color="#fff" />
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Cerrar detalle del producto"
                        title="Cerrar"
                        style={{
                            position: "absolute", top: 12, right: 12,
                            width: 32, height: 32,
                            borderRadius: "50%",
                            background: "rgba(0,0,0,0.4)",
                            border: "none",
                            color: "#fff",
                            fontSize: "1.1rem",
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            backdropFilter: "blur(4px)"
                        }}
                    >
                        <Icon name="X" size={16} />
                    </button>
                </div>

                <div style={{ padding: "20px 24px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
                    {/* Nombre y categorías */}
                    <div>
                        <h2 style={{ margin: "0 0 4px", fontSize: "1.2rem", fontWeight: 800, color: "var(--text-primary)" }}>
                            {prod.producto}
                        </h2>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                            {(prod.categoria || ["General"]).map(c => (
                                <span key={c} style={{
                                    fontSize: "0.75rem", fontWeight: 700,
                                    background: "var(--primary-bg)",
                                    color: "var(--primary-main)",
                                    borderRadius: 8, padding: "2px 8px"
                                }}>{c}</span>
                            ))}
                        </div>
                    </div>

                    {prod.descripcion && (
                        <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-brand)", lineHeight: 1.5 }}>
                            {prod.descripcion}
                        </p>
                    )}

                    {/* Métricas principales */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        <div style={{ padding: "12px 16px", background: "var(--surface-sunken)", borderRadius: 12 }}>
                            <p style={{ margin: "0 0 2px", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase" }}>Costo promedio</p>
                            <p style={{ margin: 0, fontWeight: 800, fontSize: "1.2rem", color: "var(--text-primary)" }}>{fmtMoneda(costoProm)}</p>
                        </div>
                        <div style={{ padding: "12px 16px", background: "var(--surface-sunken)", borderRadius: 12 }}>
                            <p style={{ margin: "0 0 2px", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase" }}>Precio venta</p>
                            <p style={{ margin: 0, fontWeight: 800, fontSize: "1.2rem", color: "var(--text-primary)" }}>{fmtMoneda(precioVenta)}</p>
                        </div>
                        {controlarInventario && (
                            <div style={{ padding: "12px 16px", background: "var(--surface-sunken)", borderRadius: 12 }}>
                                <p style={{ margin: "0 0 2px", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase" }}>Stock Actual</p>
                                <p style={{ margin: 0, fontWeight: 800, fontSize: "1.2rem", color: prod.stock_total <= 0 ? "var(--status-error-text)" : "var(--text-primary)" }}>{prod.stock_total}</p>
                            </div>
                        )}
                        <div style={{ padding: "12px 16px", background: "var(--surface-sunken)", borderRadius: 12 }}>
                            <p style={{ margin: "0 0 2px", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase" }}>Margen</p>
                            <p style={{ margin: 0, fontWeight: 800, fontSize: "1.2rem", color: margen > 0 ? "var(--status-success-text)" : "var(--status-error-text)" }}>{margen.toFixed(1)}%</p>
                        </div>
                    </div>

                    {/* Códigos */}
                    {(prod.codigo_interno || prod.codigo_barras || prod.ubicacion) && (
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                            {prod.codigo_interno && (
                                <div>
                                    <p style={{ margin: "0 0 2px", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase" }}>Código interno</p>
                                    <p style={{ margin: 0, fontSize: "0.78rem", fontWeight: 600, color: "var(--text-primary)" }}>{prod.codigo_interno}</p>
                                </div>
                            )}
                            {prod.codigo_barras && (
                                <div>
                                    <p style={{ margin: "0 0 2px", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase" }}>Código barras</p>
                                    <p style={{ margin: 0, fontSize: "0.78rem", fontWeight: 600, color: "var(--text-primary)" }}>{prod.codigo_barras}</p>
                                </div>
                            )}
                            {prod.ubicacion && (
                                <div>
                                    <p style={{ margin: "0 0 2px", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase" }}>Ubicación</p>
                                    <p style={{ margin: 0, fontSize: "0.78rem", fontWeight: 600, color: "var(--text-primary)" }}>{prod.ubicacion}</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Separador */}
                    <div style={{ height: 1, background: "var(--border-subtle)", margin: "4px 0" }} />

                    {/* Estadísticas de ventas */}
                    <div>
                        <h3 style={{ margin: "0 0 12px", fontSize: "0.85rem", fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 6 }}>
                            <Icon name="TrendingUp" size={18} color="var(--text-accent)" />
                            Rendimiento de Ventas
                        </h3>
                        {stats.totalVentas > 0 ? (
                            <>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 16 }}>
                                    <div style={{ padding: "12px 16px", background: "var(--surface-sunken)", borderRadius: 12, border: "1px solid var(--border-subtle)" }}>
                                        <p style={{ margin: "0 0 2px", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase" }}>Unidades vendidas</p>
                                        <p style={{ margin: 0, fontWeight: 800, fontSize: "1.1rem", color: "var(--text-primary)" }}>{stats.totalUnidades}</p>
                                    </div>
                                    <div style={{ padding: "12px 16px", background: "var(--surface-sunken)", borderRadius: 12, border: "1px solid var(--border-subtle)" }}>
                                        <p style={{ margin: "0 0 2px", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase" }}>Total vendido</p>
                                        <p style={{ margin: 0, fontWeight: 800, fontSize: "1.1rem", color: "var(--text-primary)" }}>{fmtMoneda(stats.totalVendido)}</p>
                                    </div>
                                    <div style={{ padding: "12px 16px", background: stats.totalGanancia >= 0 ? "var(--status-success-bg)" : "var(--status-error-bg)", borderRadius: 12, border: `1px solid ${stats.totalGanancia >= 0 ? "var(--status-success-main)" : "var(--status-error-main)"}` }}>
                                        <p style={{ margin: "0 0 2px", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase" }}>Ganancia total</p>
                                        <p style={{ margin: 0, fontWeight: 800, fontSize: "1.1rem", color: stats.totalGanancia >= 0 ? "var(--status-success-text)" : "var(--status-error-text)" }}>{fmtMoneda(stats.totalGanancia)}</p>
                                    </div>
                                </div>
                                {/* Tabla de ventas del producto */}
                                <div style={{ overflowX: "auto" }}>
                                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.78rem" }}>
                                        <thead>
                                            <tr style={{ color: "var(--text-secondary)", borderBottom: "1px solid var(--border-default)" }}>
                                                {["Ticket", "Fecha", "Cant.", "Costo", "Total", "Ganancia"].map(h => (
                                                    <th key={h} style={{ padding: "8px 10px", textAlign: "left", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", whiteSpace: "nowrap" }}>{h}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {ventas
                                                .filter(v => v.producto === prod.producto && v.estado !== "Inactivo")
                                                .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
                                                .map(v => (
                                                    <tr key={v.n_ticket} style={{ borderBottom: "1px solid var(--border-subtle)" }}
                                                        onMouseEnter={e => e.currentTarget.style.background = "var(--surface-sunken)"}
                                                        onMouseLeave={e => e.currentTarget.style.background = ""}>
                                                        <td style={{ padding: "6px 10px", fontWeight: 600 }}>#{v.n_ticket || v.id}</td>
                                                        <td style={{ padding: "6px 10px", color: "var(--text-secondary)" }}>{fmtFecha(v.fecha, zona)}</td>
                                                        <td style={{ padding: "6px 10px" }}>{v.cantidad}</td>
                                                        <td style={{ padding: "6px 10px", fontWeight: 600 }}>{fmtMoneda(v.costo_unitario || 0)}</td>
                                                        <td style={{ padding: "6px 10px", fontWeight: 700, color: "var(--text-brand)" }}>{fmtMoneda(v.total_venta || 0)}</td>
                                                        <td style={{ padding: "6px 10px" }}><Pill color={v.ganancia_bruta >= 0 ? "green" : "red"}>{fmtMoneda(v.ganancia_bruta || 0)}</Pill></td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        ) : (
                            <div style={{ textAlign: "center", padding: "24px 16px", background: "var(--surface-sunken)", borderRadius: 12 }}>
                                <Icon name="ShoppingBag" size={32} color="var(--text-secondary)" />
                                <p style={{ margin: "8px 0 0", fontSize: "0.8rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                                    Este producto no tiene ventas registradas en el período seleccionado.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
