"use client"
// ==============================================================================
// src/app/personalizacion/catalogo/contenido/page.tsx
// Ajustes → Catálogo → Contenido: título, subtítulo, barra de anuncios y
// mensaje de cierre. Autoguardado con debounce (lógica en useConfigCatalogo).
// ==============================================================================

import CatalogoAjustesPagina, { propsSeccion } from "@/components/personalizacion/CatalogoAjustesPagina"
import { SeccionContenido } from "@/components/personalizacion/SeccionContenido"

export default function ContenidoCatalogoAjustesPage() {
    return (
        <CatalogoAjustesPagina
            titulo="Contenido"
            descripcion="Los textos que acompañan a tu catálogo público: título, subtítulo, barra de anuncios y mensaje de cierre."
            render={config => (
                <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
                    <SeccionContenido {...propsSeccion(config)} />
                </div>
            )}
        />
    )
}
