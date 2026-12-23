"use client"
// ==============================================================================
// src/components/catalogo/BotonCanasta.tsx
// Botón de canasta para las cards de los templates del catálogo (migración 083).
// Solo se dibuja si el tenant activó la canasta (habilitada del contexto).
// Comportamiento:
//   - Producto SIN variaciones: agrega directo con el precio mostrado en la card.
//   - Producto CON variaciones: no hay un precio único que agregar — llama a
//     onElegirVariacion (abre el modal, donde el cliente elige y ahí se agrega
//     la variación exacta).
// El click hace stopPropagation: la card entera abre el modal, el botón NO.
// ==============================================================================

import { useState } from "react"
import Icon from "@/components/ui/Icon"
import { useCanasta } from "@/hooks/useCanastaCatalogo"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"

interface Props {
    producto: string
    precio: number
    variacion?: string
    imagen?: string
    sufijo_precio?: string
    /** Presente SOLO cuando el producto tiene variaciones: abre el modal */
    onElegirVariacion?: () => void
    tema: { primary: string; text: string; border: string; bgCard: string }
    tamano?: number
}

export default function BotonCanasta({ producto, precio, variacion, imagen, sufijo_precio, onElegirVariacion, tema, tamano = 40 }: Props) {
    const { habilitada, agregar } = useCanasta()
    const { t } = useCatalogoI18n()
    // Feedback efímero: el ícono cambia a palomita un instante al agregar
    const [agregado, setAgregado] = useState(false)

    if (!habilitada) return null

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation()
        if (!variacion && onElegirVariacion) {
            onElegirVariacion()
            return
        }
        agregar({ producto, precio, variacion, imagen, sufijo_precio })
        setAgregado(true)
        setTimeout(() => setAgregado(false), 900)
    }

    return (
        <button
            onClick={handleClick}
            aria-label={t("comun.agregar_producto_canasta", { producto })}
            title={t("comun.agregar_canasta")}
            style={{
                width: tamano, height: tamano, borderRadius: "50%",
                /* Relleno de marca (antes: bg-card + borde casi igual al
                   fondo = aro invisible sobre crema). Un icono claro sobre
                   verde pasa el 3:1 de contraste no-textual WCAG y el
                   botón se lee como acción, no como decoración. */
                border: "none",
                background: tema.primary,
                color: "#fff",
                cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
                flexShrink: 0,
                transition: "transform 0.15s, filter 0.15s",
            }}
            onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.08)"; e.currentTarget.style.filter = "brightness(1.08)" }}
            onMouseLeave={e => { e.currentTarget.style.transform = "scale(1)"; e.currentTarget.style.filter = "none" }}
        >
            <Icon name={agregado ? "Check" : "ShoppingBasket"} size={tamano * 0.5} color="#fff" />
        </button>
    )
}
