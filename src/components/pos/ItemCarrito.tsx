// ==============================================================================
// src/components/pos/ItemCarrito.tsx
// Renglón del ticket unificado para el riel desktop y el bottom sheet móvil:
// cantidad ± (con paso fraccionable), precio unitario editable y subtotal
// editable en modo descuento. Variación y lote se pliegan en "Opciones" y el
// selector de lote solo aparece cuando hay más de un lote disponible (PEPS
// elige el más antiguo por defecto), para que el ticket no se sature.
// ==============================================================================

import type { PropsItemCarrito } from "./tipos"
import { NOMBRE_VENTA_LIBRE } from "@/lib/ventaLibre"
import Icon from "@/components/ui/Icon"
import { fmtMoneda } from "@/lib/formato"

export function ItemCarrito({ item, prod, variante, pago }: PropsItemCarrito) {
    const key = pago.keyCarrito(item)
    const fracc = !!prod?.fraccionable
    // Renglón de venta libre: su "producto" es el genérico 'Venta libre'; lo
    // que se vendió de verdad vive en item.descripcion. No tiene lote ni variación.
    const esLibre = item.producto === NOMBRE_VENTA_LIBRE
    const nombreMostrar = item.descripcion || item.producto
    const etiquetaVariacion = item.variacion || (esLibre && item.categoria ? item.categoria : "")

    const variaciones = prod?.variaciones || []
    const lotesProd = !esLibre && (prod?.tipo_producto ?? "stock") === "stock"
        ? pago.lotesParaProducto(item.producto)
        : []
    // El selector de lote solo aporta si hay más de un lote con stock: con uno
    // solo, PEPS ya lo elige y mostrarlo es ruido.
    const mostrarVariacion = variaciones.length > 0
    const mostrarLote = lotesProd.length > 1

    return (
        <div className="pos-item" data-variante={variante}>
            {/* ── Encabezado: nombre + variación + quitar ── */}
            <div className="pos-item-head">
                <div className="pos-item-name-wrap">
                    <p className="pos-item-name">{nombreMostrar}</p>
                    {etiquetaVariacion && (
                        <span className="pos-badge" style={{ alignSelf: "flex-start" }}>{etiquetaVariacion}</span>
                    )}
                </div>
                <button
                    type="button"
                    className="pos-item-remove"
                    aria-label={`Quitar ${nombreMostrar} del ticket`}
                    onClick={() => pago.quitarDelCarrito(key)}
                >
                    <Icon name="X" size={18} />
                </button>
            </div>

            {/* ── Cantidad ± + precio unitario ── */}
            <div className="pos-item-row">
                <div className="pos-stepper">
                    <button
                        type="button"
                        className="pos-stepper-btn"
                        aria-label={`Disminuir cantidad de ${nombreMostrar}`}
                        onClick={() => {
                            const next = pago.pasoCantidad(item.cantidad, -1, fracc)
                            if (next <= 0) pago.quitarDelCarrito(key)
                            else pago.cambiarCantidad(key, next)
                        }}
                    >−</button>
                    <input
                        className="pos-qty-input"
                        aria-label={`Cantidad de ${nombreMostrar}`}
                        type="number"
                        inputMode={fracc ? "decimal" : "numeric"}
                        min={fracc ? "0.01" : "1"}
                        step={fracc ? "0.1" : "1"}
                        value={item.cantidad}
                        onChange={e => {
                            if (!fracc) {
                                // Unidades enteras: redondea y nunca baja de 1 (no se fracciona)
                                pago.cambiarCantidad(key, Math.max(1, Math.round(+e.target.value || 0)))
                                return
                            }
                            // Fraccionable: acepta lo que se escribe (0.05, 1.25...); NaN se ignora.
                            // No se clampa en cada tecla para poder digitar "0.0X" de corrido.
                            const v = e.target.value === "" ? 0 : +e.target.value
                            if (isNaN(v)) return
                            pago.cambiarCantidad(key, v)
                        }}
                        onBlur={() => {
                            // Piso al salir del campo: 0 o menor a 0.01 → 0.01
                            if (fracc) {
                                const c = pago.carrito.find(i => pago.keyCarrito(i) === key)?.cantidad ?? 0
                                if (isNaN(c) || c < 0.01) pago.cambiarCantidad(key, 0.01)
                            }
                        }}
                    />
                    <button
                        type="button"
                        className="pos-stepper-btn"
                        aria-label={`Aumentar cantidad de ${nombreMostrar}`}
                        onClick={() => pago.cambiarCantidad(key, pago.pasoCantidad(item.cantidad, 1, fracc))}
                    >+</button>
                </div>
                <input
                    className="pos-price-input"
                    aria-label={`Precio unitario de ${nombreMostrar}`}
                    type="text"
                    inputMode="decimal"
                    value={pago.precios[key] ?? item.precio_real.toString()}
                    onChange={e => pago.cambiarPrecio(key, e.target.value)}
                />
            </div>

            {/* ── Opciones plegadas: variación y lote (solo si aplican) ── */}
            {(mostrarVariacion || mostrarLote) && (
                <details className="pos-item-opts">
                    <summary>
                        <Icon name="SlidersHorizontal" size={13} />
                        Opciones
                    </summary>
                    <div className="pos-item-opts-body">
                        {mostrarVariacion && (
                            <div className="pos-item-opts-row">
                                <span className="pos-item-opts-label">Variación</span>
                                <select
                                    className="pos-input"
                                    aria-label={`Variación de ${nombreMostrar}`}
                                    value={item.variacion || ""}
                                    onChange={e => pago.cambiarVariacionCarrito(key, e.target.value)}
                                >
                                    {!item.variacion && <option value="">Elegir variación</option>}
                                    {variaciones.map(v => (
                                        <option key={v.id} value={v.nombre}>
                                            {v.nombre} — {fmtMoneda(v.precio)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                        {mostrarLote && (
                            <div className="pos-item-opts-row">
                                <span className="pos-item-opts-label">Lote</span>
                                <select
                                    className="pos-input"
                                    aria-label={`Lote de ${nombreMostrar}`}
                                    value={item.id_lote || ""}
                                    onChange={e => pago.cambiarLoteCarrito(key, e.target.value || undefined)}
                                >
                                    <option value="">Más antiguo</option>
                                    {lotesProd.map(l => (
                                        <option key={l.id_lote} value={l.id_lote}>
                                            {pago.nombreLote(l)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                </details>
            )}

            {/* ── Subtotal (editable en modo descuento) ── */}
            <div className="pos-item-subtotal">
                <span className="pos-item-subtotal-label">
                    {modoDescuentoLabel(pago.modoDescuento)}
                </span>
                {pago.modoDescuento ? (
                    <input
                        className="pos-price-input"
                        style={{ width: 112, borderColor: "var(--primary-mid)", color: "var(--primary-dark)", fontWeight: 800 }}
                        aria-label={`Total de ${nombreMostrar}`}
                        type="text"
                        inputMode="decimal"
                        defaultValue={(item.cantidad * item.precio_real).toFixed(2)}
                        onBlur={e => pago.cambiarTotal(key, e.target.value)}
                        onKeyDown={e => e.key === "Enter" && pago.cambiarTotal(key, (e.target as HTMLInputElement).value)}
                    />
                ) : (
                    <span className="pos-item-subtotal-value">
                        {fmtMoneda(item.cantidad * item.precio_real)}
                    </span>
                )}
            </div>
        </div>
    )
}

function modoDescuentoLabel(activo: boolean): string {
    return activo ? "Editar total" : "Subtotal"
}
