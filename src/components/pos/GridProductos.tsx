// ==============================================================================
// src/components/pos/GridProductos.tsx
// Catálogo del Punto de Venta: barra de búsqueda (nombre, categoría y códigos),
// ordenamiento, Venta libre como acción de la barra, pills de categoría y grid
// de TarjetaProductoPOS. Los filtros llegan desde usePosUI.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import SlidingPills from "@/components/ui/SlidingPills"
import { CargandoBloque } from "@/components/ui/Loader"
import { invertirOrden, OPCIONES_ORDEN_PRODUCTO } from "@/lib/ordenamiento"
import { TarjetaProductoPOS } from "./TarjetaProductoPOS"
import type { Dispatch, SetStateAction } from "react"
import type { Producto } from "@/lib/api"

interface Props {
    categorias: string[]
    categoriaSeleccionada: string
    setCategoriaSeleccionada: (cat: string) => void
    busqueda: string
    setBusqueda: (b: string) => void
    ordenamiento: string
    setOrdenamiento: Dispatch<SetStateAction<string>>
    cargando: boolean
    productosFiltrados: Producto[]
    /** Relación de aspecto configurada de las fotos ("1" o "4 / 5") */
    relacionImagen: string
    agregarAlCarrito: (prod: Producto) => void
    onVentaLibre: () => void
    /**
     * El catálogo ENTERO está vacío (no es un filtro sin resultados): se
     * muestra el estado guiado con salto directo al Inventario en vez del
     * "no hay productos" genérico.
     */
    catalogoVacio?: boolean
}

export function GridProductos({
    categorias,
    categoriaSeleccionada,
    setCategoriaSeleccionada,
    busqueda,
    setBusqueda,
    ordenamiento,
    setOrdenamiento,
    cargando,
    productosFiltrados,
    relacionImagen,
    agregarAlCarrito,
    onVentaLibre,
    catalogoVacio = false,
}: Props) {
    return (
        <>
            {/* ── Toolbar: búsqueda + orden + Venta libre ── */}
            <div className="pos-toolbar" role="search">
                <div className="pos-search-wrap">
                    <Icon name="Search" size={18} color="var(--text-muted)" />
                    <input
                        className="pos-search-input"
                        type="search"
                        inputMode="search"
                        enterKeyHint="search"
                        autoComplete="off"
                        aria-label="Buscar producto por nombre, código o categoría"
                        placeholder="Buscar producto, código o categoría…"
                        value={busqueda}
                        onChange={e => setBusqueda(e.target.value)}
                    />
                </div>
                <select
                    className="pos-select"
                    aria-label="Ordenar productos"
                    value={ordenamiento}
                    onChange={e => setOrdenamiento(e.target.value)}
                >
                    {OPCIONES_ORDEN_PRODUCTO.map(o => (
                        <option key={o.valor} value={o.valor}>{o.etiqueta}</option>
                    ))}
                </select>
                <button
                    type="button"
                    className="pos-btn-soft pos-btn-soft--icon"
                    onClick={() => setOrdenamiento(prev => invertirOrden(prev))}
                    title="Invertir orden"
                    aria-label="Invertir orden"
                >
                    <Icon name="ArrowUpDown" size={18} />
                </button>
                <button
                    type="button"
                    className="pos-btn-soft"
                    title="Cobrar algo que no está registrado en inventario"
                    onClick={onVentaLibre}
                >
                    <Icon name="Plus" size={17} /> Venta libre
                </button>
            </div>

            {/* ── Filtro de categorías con Sliding Pill ── */}
            <div className="pos-cat-pills">
                <SlidingPills
                    items={categorias.map(cat => ({ value: cat, label: cat }))}
                    value={categoriaSeleccionada}
                    onChange={setCategoriaSeleccionada}
                    ariaLabel="Categorías de productos"
                    fontSize="0.82rem"
                    inactiveBackground="var(--bg-card2)"
                    trackStyle={{ padding: "4px 4px 6px" }}
                />
            </div>

            {cargando ? (
                <CargandoBloque mensaje="Cargando productos…" tamano="lg" style={{ padding: 40 }} />
            ) : (
                <div className="pos-grid">
                    {productosFiltrados.map(prod => (
                        <TarjetaProductoPOS
                            key={prod.producto}
                            prod={prod}
                            relacionImagen={relacionImagen}
                            onClick={() => agregarAlCarrito(prod)}
                        />
                    ))}
                    {productosFiltrados.length === 0 && (
                        catalogoVacio ? (
                            <div className="pos-empty">
                                <Icon name="Ghost" size={44} color="var(--primary-light)" />
                                <h2>Todavía no tienes productos aquí</h2>
                                <p>Agrega tu primer producto en <strong>Inventario</strong> y aparecerá aquí listo para cobrar.</p>
                                <a href="/inventario" className="btn-primary" style={{
                                    display: "inline-flex", alignItems: "center", gap: 8,
                                    textDecoration: "none", color: "var(--on-primary)",
                                }}>
                                    <Icon name="PackagePlus" size={17} /> Ir al Inventario
                                </a>
                            </div>
                        ) : (
                            <div className="pos-empty">
                                <Icon name="SearchX" size={44} color="var(--primary-light)" />
                                <h2>Sin resultados</h2>
                                <p>Prueba con otro nombre, código o categoría.</p>
                            </div>
                        )
                    )}
                </div>
            )}
        </>
    )
}
