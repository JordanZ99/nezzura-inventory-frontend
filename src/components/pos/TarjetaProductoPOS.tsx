// ==============================================================================
// src/components/pos/TarjetaProductoPOS.tsx
// Tarjeta de producto del Punto de Venta: botón accesible (teclado + lector),
// precio grande con números tabulares, nombre hasta 2 líneas y solo los
// badges que importan en caja (agotado / stock bajo / servicio / compuesto).
// La foto es una miniatura opcional: sin foto muestra un ícono neutro sobre
// bg-card2 en vez de un gradiente decorativo.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import { useTenant } from "@/contexts/TenantContext"
import type { Producto } from "@/lib/api"
import { fmtMoneda } from "@/lib/formato"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import { API_URL } from "@/lib/config"

interface Props {
    prod: Producto
    /** Relación de aspecto configurada de las fotos ("1" o "4 / 5") */
    relacionImagen: string
    onClick: () => void
}

const UMBRAL_STOCK_BAJO = 5

export function TarjetaProductoPOS({ prod, relacionImagen, onClick }: Props) {
    const { tenant } = useTenant()
    // Modo sin inventario (migración 109): el menú no muestra agotados ni
    // existencias; el platillo siempre se ve disponible.
    const controlarInventario = tenant?.controlar_inventario !== false
    const tipo = prod.tipo_producto ?? "stock"
    const esServicio = tipo === "servicio"
    const esCompuesto = tipo === "compuesto"
    const esStock = tipo === "stock"
    const variaciones = prod.variaciones || []

    const precioTexto = variaciones.length > 0
        ? `Desde ${fmtMoneda(Math.min(...variaciones.map(v => v.precio)))}`
        : fmtMoneda(prod.precio_venta ?? 0)

    const tieneFoto = !!prod.imagen && prod.imagen !== "No hay foto"
    const esUrlDirecta = tieneFoto && /^(https?:|data:|blob:)/.test(prod.imagen)
    const imagenSrc = tieneFoto
        ? optimizarImagenCloudinary(
            esUrlDirecta ? prod.imagen : `${API_URL}/${prod.imagen}`,
            400
        )
        : null

    const iconoMedia = esCompuesto ? "Hamburger" : esServicio ? "Scissors" : "Package"
    const stockBajo = controlarInventario && esStock && prod.stock_total > 0 && prod.stock_total <= UMBRAL_STOCK_BAJO

    return (
        <button type="button" className="pos-product" onClick={onClick}>
            {/* La casilla respeta la relación configurada (1:1 o 4:5) y la foto
                la rellena con object-fit: cover (globals.css). */}
            <span
                className="pos-product-media"
                aria-hidden="true"
                style={{ aspectRatio: relacionImagen }}
            >
                <Icon name={iconoMedia} size={28} color="var(--primary-light)" />
                {imagenSrc && (
                    <img
                        src={imagenSrc}
                        alt=""
                        loading="lazy"
                        onError={e => { e.currentTarget.style.display = "none" }}
                    />
                )}
            </span>
            <span className="pos-product-name">{prod.producto}</span>
            <span className="pos-product-price">{precioTexto}</span>
            <span className="pos-product-meta">
                {esServicio && (
                    <span className="pos-badge pos-badge--accent">
                        <Icon name="Scissors" size={11} /> Servicio
                    </span>
                )}
                {esCompuesto && (
                    <>
                        <span className="pos-badge pos-badge--accent">
                            <Icon name="Hamburger" size={11} /> Compuesto
                        </span>
                        {controlarInventario && prod.disponibilidad_estimada !== undefined && prod.disponibilidad_estimada !== null && (
                            <span className={`pos-badge${prod.disponibilidad_estimada <= 0 ? " pos-badge--danger" : ""}`}>
                                Quedan ~{prod.disponibilidad_estimada}
                            </span>
                        )}
                    </>
                )}
                {controlarInventario && esStock && prod.stock_total <= 0 && (
                    <span className="pos-badge pos-badge--danger">Agotado</span>
                )}
                {stockBajo && (
                    <span className="pos-badge">Quedan {prod.stock_total}</span>
                )}
            </span>
        </button>
    )
}
