"use client"
// ==============================================================================
// src/app/personalizacion/catalogo/secciones/page.tsx
// Ajustes → Catálogo → Secciones y productos: visibilidad y orden de
// categorías, textos públicos de cada categoría y orden manual de productos.
// ==============================================================================

import CatalogoAjustesPagina, { propsSeccion } from "@/components/personalizacion/CatalogoAjustesPagina"
import { SeccionVisibilidad } from "@/components/personalizacion/SeccionVisibilidad"

export default function SeccionesCatalogoAjustesPage() {
    return (
        <CatalogoAjustesPagina
            titulo="Secciones y productos"
            descripcion="Elige qué categorías se ven en tu catálogo público, su orden y los textos que las acompañan."
            render={config => (
                <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
                    <SeccionVisibilidad
                        {...propsSeccion(config)}
                        categoriasCatalogo={config.categoriasCatalogo}
                        categoriaToggling={config.categoriaToggling}
                        toggleCategoria={config.toggleCategoria}
                        reordenarCategorias={config.reordenarCategorias}
                        crearSubcategoria={config.crearSubcategoria}
                        actualizarMetaCategoria={config.actualizarMetaCategoria}
                        productosCatalogo={config.productosCatalogo}
                        reordenarProductos={config.reordenarProductos}
                        restablecerOrdenProductos={config.restablecerOrdenProductos}
                        reordenandoProductos={config.reordenandoProductos}
                    />
                </div>
            )}
        />
    )
}
