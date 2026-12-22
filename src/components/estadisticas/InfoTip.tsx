"use client"
// ==============================================================================
// src/components/estadisticas/InfoTip.tsx
// Ayuda contextual de una métrica (ⓘ). Muestra la definición en una burbuja al
// pasar el ratón o al enfocar con teclado; el aria-label lleva el texto
// completo para lectores de pantalla. Evita que la explicación viva escondida
// en una nota al pie o que el usuario tenga que adivinar la jerga contable.
// ==============================================================================

import Icon from "@/components/ui/Icon"

interface Props {
    texto: string
    etiqueta?: string
}

export default function InfoTip({ texto, etiqueta = "Qué significa" }: Props) {
    return (
        <span
            className="info-tip"
            tabIndex={0}
            role="note"
            aria-label={`${etiqueta}: ${texto}`}
        >
            <Icon name="Info" size={14} />
            <span className="info-tip-burbuja" aria-hidden="true">{texto}</span>
        </span>
    )
}
