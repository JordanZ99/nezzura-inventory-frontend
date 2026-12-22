"use client"
// ==============================================================================
// src/components/estadisticas/InfoTip.tsx
// Ayuda contextual de una métrica (ⓘ). Es un botón real (no un <span>): se
// abre al tocar/activar con teclado y se cierra al pulsar Escape o perder el
// foco; en escritorio además se muestra al pasar el ratón. El área táctil se
// amplía por CSS a ~44 px sin agrandar el icono. El aria-label lleva la
// definición completa para lectores de pantalla.
// ==============================================================================

import { useState } from "react"
import Icon from "@/components/ui/Icon"

interface Props {
    texto: string
    etiqueta?: string
}

export default function InfoTip({ texto, etiqueta = "Qué significa" }: Props) {
    const [abierto, setAbierto] = useState(false)

    return (
        <span className="info-tip-wrap">
            <button
                type="button"
                className="info-tip"
                aria-label={`${etiqueta}: ${texto}`}
                aria-expanded={abierto}
                onClick={e => {
                    // No debe disparar el clic de una tarjeta/fila que contenga el icono.
                    e.stopPropagation()
                    setAbierto(v => !v)
                }}
                onBlur={() => setAbierto(false)}
                onKeyDown={e => {
                    if (e.key === "Escape") {
                        e.stopPropagation()
                        setAbierto(false)
                    }
                }}
            >
                <Icon name="Info" size={14} />
            </button>
            <span
                className="info-tip-burbuja"
                role="tooltip"
                aria-hidden={!abierto}
            >
                {texto}
            </span>
        </span>
    )
}
