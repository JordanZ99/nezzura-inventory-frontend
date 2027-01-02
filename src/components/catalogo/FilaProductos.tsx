"use client"
// ==============================================================================
// src/components/catalogo/FilaProductos.tsx
// Modo "Filas" (migración 121): una sección/grupo de productos como carril
// horizontal con flechas en escritorio y swipe/scroll en móvil. El botón
// "Ver todos (N)" expande la sección a la rejilla completa de la plantilla.
//
// Sigue la guía de carruseles de Modern Web Guidance adaptada a React:
//   - scroll nativo + scroll-snap (sin JS para desplazarse)
//   - overscroll-behavior-x: contain (solo el eje que scrollea)
//   - botones HTML reales con nombre accesible y foco visible
//   - región con aria-roledescription="carousel" y slides "N de M"
//   - aviso educado (role="status") de la posición tras asentarse el scroll,
//     con scrollend y fallback de scroll debounceado
//   - smooth scroll solo si el usuario no pidió menos movimiento
//   - si una flecha se deshabilita conservando el foco, el foco pasa a la otra
// ==============================================================================

import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import Icon from "@/components/ui/Icon"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"

interface Props<T> {
    /** Nombre accesible de la sección (título visible de la categoría) */
    etiqueta: string
    items: T[]
    /** Tarjeta de la plantilla para el carril horizontal */
    renderFila: (item: T, indice: number) => ReactNode
    /** Tarjeta de la plantilla para la rejilla expandida (con su destacada, etc.) */
    renderGrid: (item: T, indice: number) => ReactNode
    /** Clase de la rejilla original de la plantilla (ed-grid, vt-grid, cm-grid) */
    gridClassName: string
}

export default function FilaProductos<T>({ etiqueta, items, renderFila, renderGrid, gridClassName }: Props<T>) {
    const { t } = useCatalogoI18n()
    const [expandida, setExpandida] = useState(false)
    const [desborda, setDesborda] = useState(false)
    const [alInicio, setAlInicio] = useState(true)
    const [alFinal, setAlFinal] = useState(false)
    const [anuncio, setAnuncio] = useState("")
    const trackRef = useRef<HTMLDivElement | null>(null)
    const prevRef = useRef<HTMLButtonElement | null>(null)
    const nextRef = useRef<HTMLButtonElement | null>(null)
    const verTodosRef = useRef<HTMLButtonElement | null>(null)
    const volverFocoRef = useRef(false)
    const rafRef = useRef(0)
    const settleRef = useRef<ReturnType<typeof setTimeout> | null>(null)
    const actualRef = useRef(0)
    const pendienteRef = useRef<number | null>(null)
    const inicioRef = useRef(true)

    const total = items.length

    const slides = useCallback((): HTMLElement[] => {
        const track = trackRef.current
        return track ? Array.from(track.querySelectorAll<HTMLElement>(":scope > .fila-slide")) : []
    }, [])

    // Slide más cercano al borde de inicio según la posición real del scroll.
    const indiceDesdeScroll = useCallback((track: HTMLDivElement, lista: HTMLElement[]) => {
        let mejor = 0
        let menor = Infinity
        lista.forEach((el, i) => {
            const d = Math.abs(el.offsetLeft - track.scrollLeft)
            if (d < menor) { menor = d; mejor = i }
        })
        return mejor
    }, [])

    // Actualiza los bordes (flechas) y redirige el foco si la flecha enfocada
    // acaba de deshabilitarse (WCAG: el foco no debe perderse).
    const aplicarBordes = useCallback((track: HTMLDivElement, ini: boolean, fin: boolean) => {
        if (ini && document.activeElement === prevRef.current) nextRef.current?.focus()
        if (fin && document.activeElement === nextRef.current) prevRef.current?.focus()
        setAlInicio(ini)
        setAlFinal(fin)
    }, [])

    const medir = useCallback(() => {
        const track = trackRef.current
        if (!track || expandida) return
        const hayDesborde = track.scrollWidth > track.clientWidth + 4
        setDesborda(hayDesborde)
        const max = Math.max(0, track.scrollWidth - track.clientWidth)
        aplicarBordes(track, track.scrollLeft <= 2, track.scrollLeft >= max - 2)
    }, [expandida, aplicarBordes])

    // Mide al montar/expandir y cuando cambia el ancho disponible.
    useEffect(() => {
        if (expandida) return
        medir()
        const onResize = () => medir()
        window.addEventListener("resize", onResize)
        let ro: ResizeObserver | undefined
        if (typeof ResizeObserver !== "undefined" && trackRef.current) {
            ro = new ResizeObserver(medir)
            ro.observe(trackRef.current)
        }
        return () => {
            window.removeEventListener("resize", onResize)
            ro?.disconnect()
        }
    }, [expandida, medir, total])

    // Scroll → bordes, con throttle de 1 rAF.
    useEffect(() => {
        if (expandida) return
        const track = trackRef.current
        if (!track) return
        const alScroll = () => {
            if (rafRef.current) return
            rafRef.current = window.requestAnimationFrame(() => {
                rafRef.current = 0
                const max = Math.max(0, track.scrollWidth - track.clientWidth)
                aplicarBordes(track, track.scrollLeft <= 2, track.scrollLeft >= max - 2)
            })
        }
        track.addEventListener("scroll", alScroll, { passive: true })
        return () => {
            track.removeEventListener("scroll", alScroll)
            if (rafRef.current) cancelAnimationFrame(rafRef.current)
        }
    }, [expandida, aplicarBordes])

    // Asentamiento del scroll: scrollend donde exista; si no, debounce de scroll.
    useEffect(() => {
        if (expandida) return
        const track = trackRef.current
        if (!track) return
        const asentar = () => {
            const lista = slides()
            if (!lista.length) return
            const idx = indiceDesdeScroll(track, lista)
            const anterior = actualRef.current
            actualRef.current = idx
            pendienteRef.current = null
            const max = Math.max(0, track.scrollWidth - track.clientWidth)
            aplicarBordes(track, track.scrollLeft <= 2, track.scrollLeft >= max - 2)
            // Solo anuncia cambios posteriores a la carga inicial.
            if (idx !== anterior && !inicioRef.current) {
                setAnuncio(t("fila.slide", { n: idx + 1, m: lista.length }))
            }
            inicioRef.current = false
        }
        const usaScrollEnd = "onscrollend" in window
        const alScrollDebounce = () => {
            if (settleRef.current) clearTimeout(settleRef.current)
            settleRef.current = setTimeout(asentar, 140)
        }
        if (usaScrollEnd) track.addEventListener("scrollend", asentar)
        else track.addEventListener("scroll", alScrollDebounce, { passive: true })
        return () => {
            if (usaScrollEnd) track.removeEventListener("scrollend", asentar)
            else track.removeEventListener("scroll", alScrollDebounce)
            if (settleRef.current) clearTimeout(settleRef.current)
        }
    }, [expandida, slides, indiceDesdeScroll, aplicarBordes, t])

    const mover = (delta: number) => {
        const track = trackRef.current
        if (!track) return
        const lista = slides()
        if (!lista.length) return
        // Clics rápidos construyen sobre el destino pendiente, no sobre el
        // slide más cercano (evita que se pierdan pulsaciones).
        const base = pendienteRef.current ?? indiceDesdeScroll(track, lista)
        const destino = Math.min(lista.length - 1, Math.max(0, base + delta))
        if (destino === base) return
        pendienteRef.current = destino
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        track.scrollTo({ left: lista[destino].offsetLeft, behavior: reduce ? "auto" : "smooth" })
    }

    const contraer = () => {
        inicioRef.current = true
        actualRef.current = 0
        pendienteRef.current = null
        volverFocoRef.current = true
        setAnuncio("")
        setExpandida(false)
    }

    // Al contraer, el botón "Ver menos" desaparece: devolvemos el foco a
    // "Ver todos" para no dejarlo en <body>.
    useEffect(() => {
        if (!expandida && volverFocoRef.current) {
            volverFocoRef.current = false
            verTodosRef.current?.focus()
        }
    }, [expandida])

    const expandir = () => {
        pendienteRef.current = null
        setExpandida(true)
    }

    if (expandida) {
        return (
            <div className="fila-region fila-region--expandida">
                <div className={gridClassName}>
                    {items.map((item, i) => <Fragment key={i}>{renderGrid(item, i)}</Fragment>)}
                </div>
                <div className="fila-pie">
                    <button type="button" className="fila-ver" aria-expanded="true" onClick={contraer}>
                        {t("comun.ver_menos")}
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div
            className="fila-region"
            role="region"
            aria-roledescription="carousel"
            aria-label={etiqueta}
            data-desborda={desborda ? "true" : "false"}
        >
            <div className="fila-wrap">
                <button
                    ref={prevRef}
                    type="button"
                    className="fila-flecha fila-flecha--prev"
                    onClick={() => mover(-1)}
                    disabled={alInicio}
                    aria-label={t("comun.ver_anteriores", { cat: etiqueta })}
                >
                    <Icon name="ArrowLeft" size={18} />
                </button>
                <div
                    ref={trackRef}
                    className="fila-pista"
                    tabIndex={0}
                    role="group"
                    aria-label={etiqueta}
                >
                    {items.map((item, i) => (
                        <div
                            key={i}
                            className="fila-slide"
                            role="group"
                            aria-roledescription="slide"
                            aria-label={t("fila.slide", { n: i + 1, m: total })}
                        >
                            {renderFila(item, i)}
                        </div>
                    ))}
                </div>
                <button
                    ref={nextRef}
                    type="button"
                    className="fila-flecha fila-flecha--next"
                    onClick={() => mover(1)}
                    disabled={alFinal}
                    aria-label={t("comun.ver_siguientes", { cat: etiqueta })}
                >
                    <Icon name="ArrowRight" size={18} />
                </button>
            </div>
            {total > 1 && (
                <div className="fila-pie">
                    <button ref={verTodosRef} type="button" className="fila-ver" aria-expanded="false" onClick={expandir}>
                        {t("comun.ver_todos", { n: total })}
                    </button>
                </div>
            )}
            <p className="fila-status" role="status" aria-live="polite">{anuncio}</p>
        </div>
    )
}
