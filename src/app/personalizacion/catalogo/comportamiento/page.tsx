"use client"
// ==============================================================================
// src/app/personalizacion/catalogo/comportamiento/page.tsx
// Ajustes → Catálogo → Comportamiento y canasta: agrupación/paginación,
// relación de imágenes, productos por fila y canasta de pedidos por chat.
// ==============================================================================

import CatalogoAjustesPagina, { propsSeccion } from "@/components/personalizacion/CatalogoAjustesPagina"
import { SeccionComportamiento } from "@/components/personalizacion/SeccionComportamiento"
import { SeccionCanasta } from "@/components/personalizacion/SeccionCanasta"

export default function ComportamientoCatalogoAjustesPage() {
    return (
        <CatalogoAjustesPagina
            titulo="Comportamiento y canasta"
            descripcion="Cómo se agrupan y muestran los productos, y cómo te llegan los pedidos desde el catálogo público."
            render={config => (
                <>
                    <div className="ajustes-seccion">
                        <SeccionComportamiento {...propsSeccion(config)} />
                    </div>
                    <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
                        <SeccionCanasta {...propsSeccion(config)} />
                    </div>
                </>
            )}
        />
    )
}
