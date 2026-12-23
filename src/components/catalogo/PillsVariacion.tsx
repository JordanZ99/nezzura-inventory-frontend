"use client"
// ==============================================================================
// src/components/catalogo/PillsVariacion.tsx
// Variaciones presionables en las cards del catálogo (migración 083): cada
// píldora agrega ESA variación exacta a la canasta con un solo toque — el
// cliente elige en la card sin abrir el modal.
// - La píldora muestra su precio (el precio de venta vive en la variación).
// - Agotadas: deshabilitadas con etiqueta "Agotado" (mismo criterio del modal).
// - Feedback efímero: palomita ~1s, igual que BotonCanasta.
// - stopPropagation: la card entera abre el modal; la píldora NO.
// - Solo se dibuja si el tenant activó la canasta y el producto tiene
//   variaciones; con la canasta apagada las cards quedan como siempre.
// ==============================================================================

import { useState } from "react"
import Icon from "@/components/ui/Icon"
import { fmtMoneda } from "@/lib/formato"
import { useCanasta } from "@/hooks/useCanastaCatalogo"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"

import type { VariacionPublica } from "@/types"

type VariacionCard = Pick<VariacionPublica, "id" | "nombre" | "precio" | "stock">

interface Props {
    producto: string
    variaciones: VariacionCard[]
    imagen?: string
    tema: { primary: string; primaryDark: string; text: string; textMuted: string; border: string; bgCard: string }
}

export default function PillsVariacion({ producto, variaciones, imagen, tema }: Props) {
    const { habilitada, agregar } = useCanasta()
    const { t } = useCatalogoI18n()
    // id de la variación recién agregada (feedback de palomita)
    const [agregada, setAgregada] = useState<number | null>(null)

    if (!habilitada || variaciones.length === 0) return null

    // Stock por variación: si las variaciones traen stock definido, las
    // agotadas no se pueden agregar (las que no lo traen siempre pasan).
    const stockPorVar = variaciones.some(v => v.stock !== undefined)
    const agregarVar = (v: VariacionCard) => {
        if (stockPorVar && (v.stock ?? 0) <= 0) return
        agregar({ producto, precio: v.precio, variacion: v.nombre, imagen })
        setAgregada(v.id)
        setTimeout(() => setAgregada(null), 900)
    }

    return (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {variaciones.map(v => {
                const agotada = stockPorVar && (v.stock ?? 0) <= 0
                const recien = agregada === v.id
                return (
                    <button
                        key={v.id}
                        onClick={e => { e.stopPropagation(); agregarVar(v) }}
                        disabled={agotada}
                        style={{
                            display: "inline-flex", alignItems: "center", gap: 5,
                            padding: "5px 11px", borderRadius: 999,
                            border: `1.5px solid ${recien ? tema.primary : tema.border}`,
                            background: recien
                                ? `color-mix(in srgb, ${tema.primary} 10%, transparent)`
                                : tema.bgCard,
                            color: agotada ? tema.textMuted : tema.text,
                            fontWeight: 700, fontSize: "0.72rem",
                            cursor: agotada ? "not-allowed" : "pointer",
                            opacity: agotada ? 0.55 : 1,
                            transition: "all 0.15s",
                        }}
                    >
                        {recien && <Icon name="Check" size={12} color={tema.primary} />}
                        {v.nombre}
                        <span style={{ color: tema.primaryDark, fontWeight: 800 }}>
                            {fmtMoneda(v.precio)}
                        </span>
                        {agotada && (
                            <span style={{ color: "#ef4444", fontWeight: 800, fontSize: "0.66rem" }}>
                                {t("comun.agotado")}
                            </span>
                        )}
                    </button>
                )
            })}
        </div>
    )
}
