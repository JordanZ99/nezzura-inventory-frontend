"use client"
// ==============================================================================
// src/components/catalogo/NavCategorias.tsx
// Barra sticky de chips de categoría para las plantillas del catálogo
// (grid-card y menú). El contenedor se pega al viewport (bajo la barra de
// anuncios, `topSticky`) y gana fondo/borde/sombra cuando `pegada` es true.
// Reutiliza SlidingPills para el indicador deslizante.
// ==============================================================================

import type { CSSProperties } from "react"
import SlidingPills from "@/components/ui/SlidingPills"

interface Props {
    categorias: string[]
    activa: string | null
    pegada: boolean
    topSticky: number
    onChange: (cat: string) => void
    ariaLabel: string
    /** Conteo de productos por categoría (Grid Card: "Café 4") */
    conteos?: Record<string, number>
    /** Títulos públicos por categoría (Menú, migración 101): value -> etiqueta visible */
    etiquetas?: Record<string, string>
    /** Estilo extra de las pills (Menú: tipografía display) */
    buttonStyle?: CSSProperties
    tema: { bg: string; border: string; textMuted: string; primary: string }
}

export default function NavCategorias({
    categorias,
    activa,
    pegada,
    topSticky,
    onChange,
    ariaLabel,
    conteos,
    etiquetas,
    buttonStyle,
    tema,
}: Props) {
    return (
        <div style={{
            position: "sticky",
            top: topSticky,
            zIndex: 40,
            width: "100%",
            backgroundColor: pegada ? tema.bg : "transparent",
            borderBottom: `1px solid ${pegada ? tema.border : "transparent"}`,
            boxShadow: pegada ? "0 4px 16px rgba(0,0,0,0.08)" : "none",
            transition: "background-color 1s ease, border-color 1s ease, box-shadow 1s ease",
        }}>
            <SlidingPills
                items={categorias.map(cat => ({
                    value: cat,
                    label: conteos ? (
                        <>
                            {etiquetas?.[cat] ?? cat}
                            <span style={{ opacity: 0.65, marginLeft: 2, fontSize: "0.7rem", fontWeight: 600 }}>
                                {conteos[cat]}
                            </span>
                        </>
                    ) : (etiquetas?.[cat] ?? cat),
                }))}
                value={activa ?? ""}
                onChange={onChange}
                ariaLabel={ariaLabel}
                activeBackground={tema.primary}
                activeColor="var(--text-on-accent)"
                inactiveColor={tema.textMuted}
                radius={20}
                padding="8px 16px"
                fontSize="0.8rem"
                buttonStyle={buttonStyle}
                trackStyle={{ padding: "10px 20px 8px" }}
                autoScrollActive
            />
        </div>
    )
}
