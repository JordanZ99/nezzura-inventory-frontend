// ==============================================================================
// src/components/personalizacion/SeccionVisibilidad.tsx
// Sección "Visibilidad": ocultar stock, ocultar productos agotados y la lista
// de categorías visibles (ListaCategoriasVisibles).
// ==============================================================================

import SeccionHeader from "@/components/ui/SeccionHeader"
import Switch from "@/components/ui/Switch"
import { ListaCategoriasVisibles } from "./ListaCategoriasVisibles"
import { ListaProductosOrden } from "./ListaProductosOrden"
import { useNombreCatalogo } from "@/hooks/useNombreCatalogo"
import type { Categoria } from "@/lib/api"
import type { Producto } from "@/types"
import type { PropsSeccionConfig } from "./tipos"

interface Props extends PropsSeccionConfig {
    categoriasCatalogo: Categoria[]
    categoriaToggling: string | null
    toggleCategoria: (categoria: string) => void
    reordenarCategorias: (nuevaLista: Categoria[]) => void
    crearSubcategoria: (padre: Categoria, nombre: string) => Promise<boolean>
    actualizarMetaCategoria: (categoria: string, meta: { titulo_publico: string; nota: string }) => Promise<boolean>
    productosCatalogo: Producto[]
    reordenarProductos: (categoria: string, nuevaLista: Producto[]) => Promise<boolean>
    restablecerOrdenProductos: (categoria: string) => Promise<boolean>
    reordenandoProductos: boolean
}

export function SeccionVisibilidad({
    catalogoConfig,
    setCatalogoConfig,
    autoguardar,
    campoGuardando,
    renderGuardado,
    categoriasCatalogo,
    categoriaToggling,
    toggleCategoria,
    reordenarCategorias,
    crearSubcategoria,
    actualizarMetaCategoria,
    productosCatalogo,
    reordenarProductos,
    restablecerOrdenProductos,
    reordenandoProductos,
}: Props) {
    const { nombreMin } = useNombreCatalogo()
    return (
        <>
            <SeccionHeader icono="Eye" titulo="Visibilidad" />

            {/* Ocultar stock (guardado como el inverso de mostrar_stock: null/true = visible) */}
            <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "14px 16px", background: "var(--surface-sunken)", borderRadius: 12,
            }}>
                <div>
                    <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)" }}>Ocultar stock</span>
                    <p style={{ margin: "2px 0 0", fontSize: "0.72rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                        Los clientes no verán cuántas unidades quedan de cada producto.
                    </p>
                    {renderGuardado("mostrar_stock")}
                </div>
                <Switch
                    checked={(catalogoConfig?.mostrar_stock ?? true) === false}
                    onChange={() => {
                        const ocultando = (catalogoConfig?.mostrar_stock ?? true) === false
                        setCatalogoConfig(prev => prev ? { ...prev, mostrar_stock: ocultando } : prev)
                        autoguardar("mostrar_stock", { mostrar_stock: ocultando })
                    }}
                    disabled={campoGuardando === "mostrar_stock"}
                />
            </div>

            {/* Ocultar productos agotados */}
            <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "14px 16px", background: "var(--surface-sunken)", borderRadius: 12,
            }}>
                <div>
                    <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)" }}>Ocultar productos agotados</span>
                    <p style={{ margin: "2px 0 0", fontSize: "0.72rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                        Los productos sin stock desaparecerán del {nombreMin}.
                    </p>
                    {renderGuardado("ocultar_agotados")}
                </div>
                <Switch
                    checked={!!catalogoConfig?.ocultar_agotados}
                    onChange={() => {
                        const nuevo = !catalogoConfig?.ocultar_agotados
                        setCatalogoConfig(prev => prev ? { ...prev, ocultar_agotados: nuevo } : prev)
                        autoguardar("ocultar_agotados", { ocultar_agotados: nuevo })
                    }}
                    disabled={campoGuardando === "ocultar_agotados"}
                />
            </div>

            {/* ── Visibilidad de categorías ── */}
            {categoriasCatalogo.length > 0 && (
                <div>
                    <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", display: "block", marginBottom: 10 }}>
                        Categorías visibles
                    </span>
                    <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)", margin: "0 0 12px", fontWeight: 500 }}>
                        Las categorías que ocultes no se mostrarán en el {nombreMin} público. Arrástralas para definir el orden del menú.
                    </p>
                    <ListaCategoriasVisibles
                        categoriasCatalogo={categoriasCatalogo}
                        categoriaToggling={categoriaToggling}
                        toggleCategoria={toggleCategoria}
                        onReordenar={reordenarCategorias}
                        onActualizarMeta={actualizarMetaCategoria}
                        onCrearSubcategoria={crearSubcategoria}
                    />
                </div>
            )}

            {/* ── Orden manual de platillos por categoría (migración 105) ── */}
            {categoriasCatalogo.length > 0 && productosCatalogo.length > 0 && (
                <div style={{ marginTop: 22 }}>
                    <ListaProductosOrden
                        productos={productosCatalogo}
                        categorias={categoriasCatalogo}
                        guardando={reordenandoProductos}
                        onReordenar={reordenarProductos}
                        onRestablecer={restablecerOrdenProductos}
                    />
                </div>
            )}
        </>
    )
}
