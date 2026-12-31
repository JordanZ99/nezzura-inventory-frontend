// ==============================================================================
// src/components/estadisticas/CatalogoProductosEstadisticas.tsx
// Sección "Estadísticas por Producto": heading + pills de categorías +
// buscador/orden + grid de TarjetaProducto (compartida) + estado vacío.
// ==============================================================================

import type { Dispatch, SetStateAction } from "react"
import type { Producto } from "@/lib/api"
import Icon from "@/components/ui/Icon"
import SlidingPills from "@/components/ui/SlidingPills"
import { CargandoBloque } from "@/components/ui/Loader"
import { TarjetaProducto } from "@/components/productos/TarjetaProducto"
import { invertirOrden } from "@/lib/ordenamiento"

// "Ordenar por" (5 campos) + botón de dirección: en vez de un select con 10
// opciones que mezclaba criterio y sentido (más/menos ventas, más/menos
// ganancia, asc/desc…).
const CAMPOS_ORDEN: { id: string; label: string }[] = [
    { id: "ventas", label: "Ventas" },
    { id: "ganancia", label: "Ganancia" },
    { id: "stock", label: "Stock" },
    { id: "precio", label: "Precio" },
    { id: "alfabetico", label: "Nombre (A-Z)" },
]

/** "ventas-desc" → { campo: "ventas", ascendente: false } */
function leerOrden(orden: string): { campo: string; ascendente: boolean } {
    if (orden === "alfabetico") return { campo: "alfabetico", ascendente: true }
    if (orden === "alfabetico-desc") return { campo: "alfabetico", ascendente: false }
    const [campo, dir] = orden.split("-")
    return { campo: campo || "ventas", ascendente: dir === "asc" }
}

/** Inverso de leerOrden; produce los valores que entiende useEstadisticasCalculos. */
function armarOrden(campo: string, ascendente: boolean): string {
    if (campo === "alfabetico") return ascendente ? "alfabetico" : "alfabetico-desc"
    return `${campo}-${ascendente ? "asc" : "desc"}`
}

interface Props {
    categoriasCatalogo: string[]
    catSelecProd: string
    setCatSelecProd: Dispatch<SetStateAction<string>>
    busquedaProd: string
    setBusquedaProd: Dispatch<SetStateAction<string>>
    ordenProd: string
    setOrdenProd: Dispatch<SetStateAction<string>>
    productosFiltrados: Producto[]
    cargando: boolean
    relacionImagen: string
    onSeleccionar: (prod: Producto) => void
}

export default function CatalogoProductosEstadisticas({
    categoriasCatalogo,
    catSelecProd,
    setCatSelecProd,
    busquedaProd,
    setBusquedaProd,
    ordenProd,
    setOrdenProd,
    productosFiltrados,
    cargando,
    relacionImagen,
    onSeleccionar,
}: Props) {
    const { campo, ascendente } = leerOrden(ordenProd)
    const sentido = ascendente ? "ascendente" : "descendente"

    return (
        <div style={{ marginTop: 0 }}>
            {/* Heading */}
            <div className="card fade-up" style={{ padding: "12px 16px", marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                    <Icon name="ChartBar" size={20} color="var(--text-accent)" />
                    Estadísticas por Producto
                </h2>
                <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)", fontWeight: 600 }}>{productosFiltrados.length} producto(s)</span>
            </div>

            {/* Pills de categorías con Sliding Pill */}
            <SlidingPills
                items={categoriasCatalogo.map(cat => ({ value: cat, label: cat }))}
                value={catSelecProd}
                onChange={setCatSelecProd}
                ariaLabel="Categorías del catálogo"
                style={{ paddingBottom: 8, marginBottom: 8 }}
            />

            {/* Buscador + Orden — réplica del diseño de Restock */}
            <div className="card fade-up" style={{ padding: "12px 16px", marginBottom: 16, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ display: "flex", gap: 10, alignItems: "center", flex: 1, minWidth: 200 }}>
                    <Icon name="Search" size={20} color="var(--text-secondary)" />
                    <input
                        className="input-primary"
                        style={{ border: "none", padding: 0, boxShadow: "none", fontSize: "0.9rem" }}
                        placeholder="Buscar por nombre, código o categoría..."
                        aria-label="Buscar productos por nombre, código o categoría"
                        value={busquedaProd}
                        onChange={e => setBusquedaProd(e.target.value)}
                    />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, borderLeft: "1px solid var(--border-default)", paddingLeft: 12 }}>
                    <button
                        type="button"
                        onClick={() => setOrdenProd(prev => invertirOrden(prev))}
                        title={`Orden ${sentido} · clic para invertir`}
                        aria-label={`Invertir dirección del orden (ahora ${sentido})`}
                        style={{
                            background: "none", border: "none",
                            cursor: "pointer", padding: 4,
                            borderRadius: 6, display: "flex", alignItems: "center",
                            transition: "all 0.15s"
                        }}
                        onMouseEnter={e => { e.currentTarget.style.background = "var(--surface-sunken)" }}
                        onMouseLeave={e => { e.currentTarget.style.background = "none" }}
                    >
                        <Icon name="ArrowUpDown" size={20} color="var(--text-secondary)" />
                    </button>
                    <select
                        className="input-primary"
                        aria-label="Ordenar productos por"
                        title="Ordenar productos por"
                        style={{ border: "none", padding: "4px 8px", fontSize: "0.85rem", background: "transparent", cursor: "pointer", fontWeight: 700, color: "var(--text-brand)" }}
                        value={campo}
                        onChange={e => setOrdenProd(armarOrden(e.target.value, ascendente))}
                    >
                        {CAMPOS_ORDEN.map(o => (
                            <option key={o.id} value={o.id}>{o.label}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Grid de productos */}
            {cargando ? (
                <div className="card" style={{ borderRadius: 16, border: "2px dashed var(--border-subtle)" }}>
                    <CargandoBloque mensaje="Cargando productos…" tamano="lg" style={{ padding: "56px 20px" }} />
                </div>
            ) : productosFiltrados.length === 0 ? (
                <div style={{ textAlign: "center", padding: "60px 20px", background: "var(--surface-card)", borderRadius: 16, border: "2px dashed var(--border-subtle)" }}>
                    <span style={{ fontSize: "4rem", display: "block", marginBottom: 16, opacity: 0.3 }}>—</span>
                    <h2 style={{ fontSize: "1.5rem", color: "var(--text-brand)", fontWeight: 800, margin: "0 0 8px" }}>Sin resultados</h2>
                    <p style={{ fontSize: "1rem", color: "var(--text-primary)", fontWeight: 600, margin: 0 }}>
                        Intenta con otra búsqueda o categoría
                    </p>
                </div>
            ) : (
                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
                    gap: 12,
                }}>
                    {productosFiltrados.map(prod => (
                        <TarjetaProducto
                            key={prod.producto}
                            prod={prod}
                            relacionImagen={relacionImagen}
                            onClick={() => onSeleccionar(prod)}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}
