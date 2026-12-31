"use client"
// ==============================================================================
// src/components/ui/SlidingPills.tsx
// Selector de pills con indicador deslizante ("Sliding Pill"):
//  - Un solo <span> indicador detrás de los botones que se mueve con
//    transform: translate3d + width/height al cambiar la opción activa.
//  - Mide el botón activo con getBoundingClientRect (relativo al track), se
//    recalcula con ResizeObserver, resize y document.fonts.ready; sin
//    dependencias externas ni saltos en el primer render (opacity 0 hasta medir).
//  - Soporta scroll horizontal, wrap multi-fila, botones de ancho variable,
//    badges/iconos dentro de label y estilos por tema (catálogo público).
//  - Respeta prefers-reduced-motion desactivando las transiciones.
// ==============================================================================

import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
} from "react"
import { useMovimientoReducido } from "@/hooks/useMovimientoReducido"

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

export interface SlidingPillItem<T extends string = string> {
    value: T
    label: ReactNode
    title?: string
    disabled?: boolean
}

export interface SlidingPillsProps<T extends string = string> {
    items: SlidingPillItem<T>[]
    value: T
    onChange: (value: T) => void
    ariaLabel?: string
    /** Clase del contenedor externo (scroll horizontal o wrap) */
    className?: string
    /** Estilo del contenedor externo */
    style?: CSSProperties
    /** Estilo del track interno (position: relative) */
    trackStyle?: CSSProperties
    /** Estilo extra del indicador (fondo, sombra, etc.) */
    pillStyle?: CSSProperties
    /** Estilo extra de cada botón (p. ej. fontFamily del catálogo) */
    buttonStyle?: CSSProperties
    /** Fondo del indicador activo (default var(--gradient-1)) */
    activeBackground?: string
    /** Color del texto activo (default #fff) */
    activeColor?: string
    /** Color del texto inactivo (default var(--text-secondary)) */
    inactiveColor?: string
    /** Radio de las pills en px o string CSS (default 20) */
    radius?: number | string
    /** Padding de cada botón (default "6px 14px") */
    padding?: string
    /** Separación entre pills (default 8) */
    gap?: number
    /** Tamaño de fuente (default "0.78rem") */
    fontSize?: string
    fontWeight?: number
    /** Permite varias filas (segmentos CRM); si es true no hay scroll horizontal */
    wrap?: boolean
    /** Fuerza scroll horizontal (default true cuando wrap=false) */
    scrollable?: boolean
    /** Mantener el botón activo visible dentro del scroll horizontal */
    autoScrollActive?: boolean
}

interface IndicatorRect {
    x: number
    y: number
    w: number
    h: number
    ready: boolean
}

export default function SlidingPills<T extends string = string>({
    items,
    value,
    onChange,
    ariaLabel,
    className,
    style,
    trackStyle,
    pillStyle,
    buttonStyle,
    activeBackground = "var(--gradient-1)",
    activeColor = "#fff",
    inactiveColor = "var(--text-secondary)",
    radius = 20,
    padding = "6px 14px",
    gap = 8,
    fontSize = "0.78rem",
    fontWeight = 700,
    wrap = false,
    scrollable,
    autoScrollActive = false,
}: SlidingPillsProps<T>) {
    const reducido = useMovimientoReducido()
    const scrollRef = useRef<HTMLDivElement>(null)
    const trackRef = useRef<HTMLDivElement>(null)
    const buttonRefs = useRef(new Map<string, HTMLButtonElement>())
    const [rect, setRect] = useState<IndicatorRect>({ x: 0, y: 0, w: 0, h: 0, ready: false })

    const usarScroll = scrollable ?? !wrap

    const medir = useCallback(() => {
        const track = trackRef.current
        if (!track) return
        const btn = buttonRefs.current.get(value)
        if (!btn) {
            // Sin botón activo (value vacío o inexistente): ocultar el
            // indicador en vez de conservar la medida anterior, que dejaba una
            // pill "fantasma" con el ancho viejo (p. ej. al cambiar de idioma).
            setRect(prev => (prev.ready || prev.w > 0 || prev.h > 0
                ? { x: 0, y: 0, w: 0, h: 0, ready: false }
                : prev))
            return
        }
        const trackRect = track.getBoundingClientRect()
        const btnRect = btn.getBoundingClientRect()
        const next: IndicatorRect = {
            x: btnRect.left - trackRect.left,
            y: btnRect.top - trackRect.top,
            w: btnRect.width,
            h: btnRect.height,
            ready: btnRect.width > 0 && btnRect.height > 0,
        }
        setRect(prev => {
            if (
                prev.ready === next.ready &&
                Math.abs(prev.x - next.x) < 0.5 &&
                Math.abs(prev.y - next.y) < 0.5 &&
                Math.abs(prev.w - next.w) < 0.5 &&
                Math.abs(prev.h - next.h) < 0.5
            ) {
                return prev
            }
            return next
        })
    }, [value])

    // Medir tras cada render (cambios de value, items, conteos o labels)
    useIsomorphicLayoutEffect(() => {
        medir()
    })

    // Re-medir cuando cambian tamaños (resize, fuentes, contenedor visible)
    useEffect(() => {
        const track = trackRef.current
        const btn = buttonRefs.current.get(value)
        if (typeof ResizeObserver === "undefined") return

        const ro = new ResizeObserver(medir)
        if (track) ro.observe(track)
        if (btn) ro.observe(btn)

        const onResize = () => medir()
        window.addEventListener("resize", onResize)

        let cancelado = false
        document.fonts?.ready?.then(() => { if (!cancelado) medir() })

        return () => {
            cancelado = true
            ro.disconnect()
            window.removeEventListener("resize", onResize)
        }
    }, [medir, value])

    // Mantener visible la pill activa en la barra horizontal (nav de categorías):
    // cuando la sección activa cambia por scrollspy, puede quedar fuera del
    // viewport del teléfono. Solo se mueve la barra si el botón se acerca a un
    // borde, y se centra; no se usa scrollIntoView para no alterar el scroll
    // vertical de la página. No se reacciona al scroll manual del usuario.
    useEffect(() => {
        if (!autoScrollActive || !usarScroll) return
        const scroller = scrollRef.current
        const btn = buttonRefs.current.get(value)
        if (!scroller || !btn) return
        if (scroller.scrollWidth <= scroller.clientWidth + 1) return

        const sRect = scroller.getBoundingClientRect()
        const bRect = btn.getBoundingClientRect()
        const margen = Math.min(48, Math.max(16, scroller.clientWidth * 0.14))
        const fueraIzquierda = bRect.left < sRect.left + margen
        const fueraDerecha = bRect.right > sRect.right - margen
        if (!fueraIzquierda && !fueraDerecha) return

        const botonCentroEnContenido = (bRect.left - sRect.left) + scroller.scrollLeft + bRect.width / 2
        const destino = Math.max(
            0,
            Math.min(
                scroller.scrollWidth - scroller.clientWidth,
                botonCentroEnContenido - scroller.clientWidth / 2,
            ),
        )
        if (Math.abs(destino - scroller.scrollLeft) < 1) return
        scroller.scrollTo({ left: destino, behavior: reducido ? "auto" : "smooth" })
    }, [autoScrollActive, usarScroll, value, rect.w, reducido])

    const radioCss = typeof radius === "number" ? `${radius}px` : radius

    return (
        <div
            ref={scrollRef}
            className={`sliding-pills-scroll ${className ?? ""}`.trim()}
            style={{
                position: "relative",
                overflowX: usarScroll ? "auto" : "visible",
                overflowY: "hidden",
                scrollbarWidth: "none",
                WebkitOverflowScrolling: "touch",
                ...style,
            }}
        >
            <style>{`.sliding-pills-scroll::-webkit-scrollbar{display:none}`}</style>
            <div
                ref={trackRef}
                role="group"
                aria-label={ariaLabel}
                style={{
                    position: "relative",
                    display: "flex",
                    flexWrap: wrap ? "wrap" : "nowrap",
                    alignItems: "center",
                    width: wrap ? "100%" : "max-content",
                    gap,
                    ...trackStyle,
                }}
            >
                <span
                    aria-hidden="true"
                    style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        zIndex: 0,
                        width: rect.w,
                        height: rect.h,
                        transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`,
                        borderRadius: radioCss,
                        background: activeBackground,
                        opacity: rect.ready ? 1 : 0,
                        pointerEvents: "none",
                        transition: reducido
                            ? "none"
                            : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), width 280ms cubic-bezier(0.22, 1, 0.36, 1), height 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease",
                        ...pillStyle,
                    }}
                />
                {items.map(item => {
                    const activo = item.value === value
                    return (
                        <button
                            key={item.value}
                            ref={el => {
                                if (el) buttonRefs.current.set(item.value, el)
                                else buttonRefs.current.delete(item.value)
                            }}
                            type="button"
                            aria-pressed={activo}
                            title={item.title}
                            disabled={item.disabled}
                            onClick={() => {
                                if (!item.disabled && item.value !== value) onChange(item.value)
                            }}
                            style={{
                                position: "relative",
                                zIndex: 1,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 6,
                                padding,
                                border: "none",
                                borderRadius: radioCss,
                                background: "transparent",
                                color: activo ? activeColor : inactiveColor,
                                fontWeight,
                                fontSize,
                                lineHeight: 1.2,
                                whiteSpace: "nowrap",
                                flexShrink: 0,
                                cursor: item.disabled ? "not-allowed" : "pointer",
                                opacity: item.disabled ? 0.5 : 1,
                                transition: reducido ? "none" : "color 180ms ease, opacity 180ms ease",
                                ...buttonStyle,
                            }}
                        >
                            {item.label}
                        </button>
                    )
                })}
            </div>
        </div>
    )
}
