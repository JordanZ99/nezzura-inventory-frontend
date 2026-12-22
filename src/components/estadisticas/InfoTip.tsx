"use client"
// ==============================================================================
// src/components/estadisticas/InfoTip.tsx
// Ayuda contextual de una métrica (ⓘ). Es un botón real (no un <span>): se
// abre al tocar/activar con teclado y se cierra al pulsar Escape o perder el
// foco; en escritorio además se muestra al pasar el ratón. El área táctil se
// amplía por CSS a ~44 px sin agrandar el icono. El aria-label lleva la
// definición completa para lectores de pantalla.
//
// La burbuja se ancla al icono, así que en un título que queda hacia la mitad
// de la tarjeta (p. ej. "Ventas por categoría") se salía por el borde derecho
// en móvil y el texto se cortaba. Al abrirla medimos su rectángulo real y la
// corremos lo justo (--tip-shift) para que quepa en el viewport.
// ==============================================================================

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

/** Margen mínimo entre la burbuja y los bordes del viewport (px). */
const MARGEN_VIEWPORT = 8

interface Props {
    texto: string
    etiqueta?: string
}

export default function InfoTip({ texto, etiqueta = "Qué significa" }: Props) {
    const [abierto, setAbierto] = useState(false)
    const burbujaRef = useRef<HTMLSpanElement>(null)

    // Mantiene la burbuja dentro del viewport: si el icono está hacia la
    // derecha la corre a la izquierda, y si queda pegado al borde izquierdo la
    // corre a la derecha. Se recalcula en cada apertura para no arrastrar el
    // desfase de una apertura anterior tras un cambio de layout.
    const medir = useCallback(() => {
        const burbuja = burbujaRef.current
        if (!burbuja) return
        burbuja.style.setProperty("--tip-shift", "0px")
        const rect = burbuja.getBoundingClientRect()
        // Oculto (display:none): todavía no hay geometría que corregir.
        if (rect.width === 0 || rect.height === 0) return
        const limiteIzquierdo = MARGEN_VIEWPORT
        const limiteDerecho = window.innerWidth - MARGEN_VIEWPORT
        let dx = 0
        if (rect.right > limiteDerecho) dx = limiteDerecho - rect.right
        else if (rect.left < limiteIzquierdo) dx = limiteIzquierdo - rect.left
        if (dx !== 0) burbuja.style.setProperty("--tip-shift", `${dx}px`)
    }, [])

    // En escritorio la burbuja también aparece con :hover / :focus-visible por
    // CSS sin pasar por `abierto`: esos dos eventos deben medir igual, o el
    // hover seguiría cortándose en los bordes.
    useIsomorphicLayoutEffect(() => {
        if (abierto) medir()
    }, [abierto, medir])

    return (
        <span className="info-tip-wrap">
            <button
                type="button"
                className="info-tip"
                aria-label={`${etiqueta}: ${texto}`}
                aria-expanded={abierto}
                onMouseEnter={medir}
                onFocus={medir}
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
                ref={burbujaRef}
                className="info-tip-burbuja"
                role="tooltip"
                aria-hidden={!abierto}
            >
                {texto}
            </span>
        </span>
    )
}
