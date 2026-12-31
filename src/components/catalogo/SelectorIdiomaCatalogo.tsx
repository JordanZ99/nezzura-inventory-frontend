"use client"
// ==============================================================================
// src/components/catalogo/SelectorIdiomaCatalogo.tsx
// Selección de idioma de la PRIMERA visita a un catálogo multi-idioma.
//
// Aparece antes que el menú y antes del loader de progreso (por ejemplo al
// escanear el QR de un restaurante por primera vez). Usa la paleta del tema
// del tenant, que ya quedó aplicada como data-theme en el HTML inicial.
// Al elegir se guarda localmente y no se vuelve a preguntar.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import type { IdiomaCatalogo } from "@/lib/i18n/catalogo"
import type { IdiomaDisponible } from "@/types"

interface Props {
    idiomas: IdiomaDisponible[]
    onSeleccionar: (codigo: IdiomaCatalogo) => void
    empresa?: string
    titulo?: string
    logo?: string
}

export default function SelectorIdiomaCatalogo({
    idiomas,
    onSeleccionar,
    empresa,
    titulo,
    logo,
}: Props) {
    const nombreNegocio = (empresa || "").trim() || (titulo || "").trim()

    return (
        <main className="cat-idioma">
            <div className="cat-idioma-tarjeta">
                {logo ? (
                    <img
                        className="cat-idioma-logo"
                        src={optimizarImagenCloudinary(logo, 160)}
                        alt=""
                    />
                ) : (
                    <div className="cat-idioma-logo cat-idioma-logo-vacio" aria-hidden="true">
                        <Icon name="Languages" size={34} color="var(--text-accent)" />
                    </div>
                )}
                {nombreNegocio && (
                    <h1 className="cat-idioma-negocio">{nombreNegocio}</h1>
                )}
                <p className="cat-idioma-titulo">Elige tu idioma</p>
                <p className="cat-idioma-subtitulo" lang="en">Choose your language</p>
                <div className="cat-idioma-opciones" role="group" aria-label="Elige tu idioma">
                    {idiomas.map(opt => (
                        <button
                            key={opt.codigo}
                            type="button"
                            lang={opt.codigo}
                            className="cat-idioma-opcion"
                            onClick={() => onSeleccionar(opt.codigo as IdiomaCatalogo)}
                        >
                            <span>{opt.nombre}</span>
                            <Icon name="ChevronRight" size={18} color="var(--text-secondary)" />
                        </button>
                    ))}
                </div>
            </div>
        </main>
    )
}
