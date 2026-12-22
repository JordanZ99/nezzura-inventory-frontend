"use client"
// ==============================================================================
// src/components/MobileBottomNav.tsx
// Barra de navegación inferior móvil con efecto "Liquid Bulge" fluido:
//  - Domo SVG estático (mismo relleno que la barra) que se desliza por el borde
//    superior: el abultamiento ES la masa líquida, sin orbe ni círculo aparte.
//  - Movimiento por transición CSS de `transform` (compositor thread): no se
//    re-pinta geometría ni filtros por frame, así que no se laguea aunque la
//    navegación de Next.js esté renderizando la página nueva.
//  - Squash & stretch con `scale`/`skew` en una capa hija (también compositor).
//  - El arrastre táctil (finger scrub) usa un resorte en requestAnimationFrame
//    con paso fijo, que sigue el dedo y se asienta con física.
//  - Íconos inactivos en tono bajo; el activo se ilumina con el acento del tema
//    y un glow sutil, y se eleva dentro del domo.
//  - Soporta safe-area-inset-bottom, los 7 temas de globals.css y
//    prefers-reduced-motion.
// ==============================================================================

import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type PointerEvent as ReactPointerEvent,
} from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import Icon from "@/components/ui/Icon"
import { useMovimientoReducido } from "@/hooks/useMovimientoReducido"

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

export interface MobileBottomNavItem {
    href: string
    icon: string
    label: string
}

interface Props {
    items: MobileBottomNavItem[]
    pathname: string
}

interface NavSize {
    w: number
    h: number
}

interface SpringState {
    x: number
    vx: number
    press: number
    vPress: number
    targetX: number
    pressTarget: number
    initialized: boolean
}

interface DragState {
    active: boolean
    pointerId: number | null
    startX: number
    navLeft: number
    scrubbing: boolean
}

// Geometría de la barra y del domo líquido (en px)
// El fondo de la barra bajó de 64 a 52 px: los íconos/etiquetas están
// alineados al fondo, así que su posición en pantalla no cambia; solo se
// recorta el aire vacío superior y el domo líquido queda 12 px más abajo.
const BAR_HEIGHT = 52
const DOME_H = 18
const DOME_SKIRT = 3
const FIXED_DT = 1 / 120

// Curvas de transición (compositor): desplazamiento con rebote y asentamiento
const TRANSITION_X_MS = 520
const TRANSITION_X = `transform ${TRANSITION_X_MS}ms cubic-bezier(0.34, 1.35, 0.64, 1)`

function clamp(val: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, val))
}

/** Lee el desplazamiento X actual de un elemento con transform CSS. */
function readTranslateX(el: HTMLElement): number {
    const t = getComputedStyle(el).transform
    if (!t || t === "none") return 0
    try {
        return new DOMMatrixReadOnly(t).m41
    } catch {
        return 0
    }
}

export default function MobileBottomNav({ items, pathname }: Props) {
    const router = useRouter()
    const reducido = useMovimientoReducido()

    const navRef = useRef<HTMLElement>(null)
    const linkRefs = useRef(new Map<string, HTMLAnchorElement>())
    const posRef = useRef<HTMLDivElement>(null)
    const shapeRef = useRef<SVGSVGElement>(null)

    const [navSize, setNavSize] = useState<NavSize>({ w: 0, h: BAR_HEIGHT })
    const [tabCenters, setTabCenters] = useState<number[]>([])
    // Índice tocado desde pointerdown (respuesta inmediata sin esperar la ruta)
    const [pendingIndex, setPendingIndex] = useState<number | null>(null)
    const [scrubIndex, setScrubIndex] = useState<number | null>(null)
    // Ícono que ya debe estar elevado/crecido: solo cambia cuando el domo
    // LLEGA a su destino (viaje CSS de TRANSITION_X_MS). Al saltar entre tabs
    // lejanos el ícono no crece antes de tiempo ni sobresale de la barra
    // mientras el blob todavía viaja. Durante el scrub manda scrubIndex.
    const [iconoExpandido, setIconoExpandido] = useState<number | null>(null)
    const iconTimerRef = useRef<number | null>(null)

    const springRef = useRef<SpringState>({
        x: 0,
        vx: 0,
        press: 0,
        vPress: 0,
        targetX: 0,
        pressTarget: 0,
        initialized: false,
    })
    const dragRef = useRef<DragState>({
        active: false,
        pointerId: null,
        startX: 0,
        navLeft: 0,
        scrubbing: false,
    })
    const suppressClickRef = useRef(false)
    const rafRef = useRef<number | null>(null)
    const lastTsRef = useRef<number>(0)
    const shapeTimerRef = useRef<number | null>(null)

    const esActivo = (href: string) => {
        if (href === "/") return pathname === "/"
        return pathname === href || pathname.startsWith(`${href}/`)
    }
    const activeIndex = items.findIndex(item => esActivo(item.href))
    const displayIndex = scrubIndex !== null ? scrubIndex : pendingIndex !== null ? pendingIndex : activeIndex

    const tabCount = Math.max(items.length, 1)
    const tabWidth = navSize.w > 0 ? navSize.w / tabCount : 72
    // Domo ancho (~1.4 tabs) para que el ícono activo quepa dentro de la cresta
    const domeW = Math.round(clamp(tabWidth * 0.7, 44, 60) * 2)

    // Path estático del domo: se construye una vez por ancho, nunca por frame
    const domePaths = useMemo(() => {
        const W = domeW
        const D = DOME_H
        const half = W / 2
        // Constante kappa (0.5523) de un arco circular aproximado con Bézier:
        // da una cresta redonda tipo campana, sin vértice picudo.
        const c1 = half * 0.55
        const c2 = half - half * 0.55
        const c3 = half + half * 0.55
        const c4 = W - half * 0.55
        const top =
            `M 0,${D} ` +
            `C ${c1.toFixed(2)},${D} ${c2.toFixed(2)},0 ${half.toFixed(2)},0 ` +
            `C ${c3.toFixed(2)},0 ${c4.toFixed(2)},${D} ${W},${D}`
        return {
            top,
            // El faldón (skirt) cubre el borde superior estático de la barra
            // para que no se vea una costura entre el domo y el fondo.
            fill: `${top} L ${W},${D + DOME_SKIRT} L 0,${D + DOME_SKIRT} Z`,
        }
    }, [domeW])

    const clearShapeTimer = useCallback(() => {
        if (shapeTimerRef.current !== null) {
            window.clearTimeout(shapeTimerRef.current)
            shapeTimerRef.current = null
        }
    }, [])

    const clearIconTimer = useCallback(() => {
        if (iconTimerRef.current !== null) {
            window.clearTimeout(iconTimerRef.current)
            iconTimerRef.current = null
        }
    }, [])

    /** Pinta el domo desde el resorte (solo durante/después del finger scrub). */
    const paintScrub = useCallback(
        (x: number, vx: number, press: number) => {
            const pos = posRef.current
            const shape = shapeRef.current
            if (!pos || !shape || domeW <= 0) return

            pos.style.transform = `translate3d(${(x - domeW / 2).toFixed(2)}px, 0, 0)`

            const speedNorm = Math.min(Math.abs(vx) / 850, 1)
            const scaleX = 1 + speedNorm * 0.28 + press * 0.06
            const scaleY = 1 + press * 0.09 - speedNorm * 0.12
            const skew = clamp(-vx * 0.005, -5, 5)
            shape.style.transform =
                `skewX(${skew.toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`
        },
        [domeW]
    )
    const paintRef = useRef(paintScrub)
    paintRef.current = paintScrub

    /** Inicia o reanuda el bucle de física del scrub hasta que converge. */
    const startLoop = useCallback(() => {
        if (rafRef.current !== null) return
        lastTsRef.current = performance.now()

        const step = (now: number) => {
            // Paso fijo con acumulador: tras un frame perdido el resorte
            // "recupera" tiempo en vez de avanzar en cámara lenta.
            const elapsed = Math.min(Math.max((now - lastTsRef.current) / 1000, 0), 0.1)
            lastTsRef.current = now
            let acc = elapsed

            const s = springRef.current
            const isScrubbing = dragRef.current.scrubbing
            const stiffnessX = isScrubbing ? 520 : 290
            const dampingX = isScrubbing ? 34 : 22

            let steps = 0
            while (acc >= FIXED_DT && steps < 14) {
                const ax = (s.targetX - s.x) * stiffnessX - s.vx * dampingX
                s.vx += ax * FIXED_DT
                s.x += s.vx * FIXED_DT

                const ap = (s.pressTarget - s.press) * 380 - s.vPress * 20
                s.vPress += ap * FIXED_DT
                s.press += s.vPress * FIXED_DT

                acc -= FIXED_DT
                steps++
            }

            paintRef.current(s.x, s.vx, s.press)

            const settled =
                !isScrubbing &&
                Math.abs(s.targetX - s.x) < 0.15 &&
                Math.abs(s.vx) < 0.5 &&
                Math.abs(s.pressTarget - s.press) < 0.005 &&
                Math.abs(s.vPress) < 0.05

            if (settled) {
                s.x = s.targetX
                s.vx = 0
                s.press = s.pressTarget
                s.vPress = 0
                paintRef.current(s.x, 0, s.press)
                rafRef.current = null
                return
            }

            rafRef.current = window.requestAnimationFrame(step)
        }

        rafRef.current = window.requestAnimationFrame(step)
    }, [])

    /** Desliza el domo con transición CSS (compositor) + squash & stretch.
     *  Si se pasa el índice destino, el ícono viejo se apaga de inmediato y
     *  el nuevo se eleva recién cuando el domo termina el viaje. */
    const moveTo = useCallback(
        (targetX: number, dir: number, indiceDestino?: number) => {
            const pos = posRef.current
            const shape = shapeRef.current
            if (!pos || !shape) return

            pos.style.transition = TRANSITION_X
            pos.style.transform = `translate3d(${(targetX - domeW / 2).toFixed(2)}px, 0, 0)`

            clearIconTimer()
            if (indiceDestino !== undefined && indiceDestino >= 0) {
                setIconoExpandido(null)
                iconTimerRef.current = window.setTimeout(() => {
                    iconTimerRef.current = null
                    setIconoExpandido(indiceDestino)
                }, TRANSITION_X_MS)
            }

            clearShapeTimer()
            if (dir !== 0) {
                // Estirar en la dirección del viaje y luego asentarse con rebote
                shape.style.transition = "transform 150ms cubic-bezier(0.2, 0.8, 0.3, 1)"
                shape.style.transform = `skewX(${(-dir * 3).toFixed(2)}deg) scale(1.12, 0.92)`
            } else {
                shape.style.transition = "transform 110ms ease-out"
                shape.style.transform = "scale(1.05, 1.08)"
            }
            shapeTimerRef.current = window.setTimeout(
                () => {
                    shape.style.transition = "transform 520ms cubic-bezier(0.34, 1.56, 0.64, 1)"
                    shape.style.transform = "skewX(0deg) scale(1, 1)"
                    shapeTimerRef.current = null
                },
                dir !== 0 ? 150 : 110
            )
        },
        [clearShapeTimer, clearIconTimer, domeW]
    )

    /** Pulso de "presión" cuando se toca el tab que ya está activo. */
    const pulsePress = useCallback(() => {
        const shape = shapeRef.current
        if (!shape) return
        clearShapeTimer()
        shape.style.transition = "transform 110ms ease-out"
        shape.style.transform = "scale(1.05, 1.08)"
        shapeTimerRef.current = window.setTimeout(() => {
            shape.style.transition = "transform 440ms cubic-bezier(0.34, 1.56, 0.64, 1)"
            shape.style.transform = "skewX(0deg) scale(1, 1)"
            shapeTimerRef.current = null
        }, 110)
    }, [clearShapeTimer])

    /** Mide ancho/alto de la barra y centros reales de cada tab. */
    const medir = useCallback(() => {
        const nav = navRef.current
        if (!nav) return
        const nr = nav.getBoundingClientRect()
        if (nr.width <= 0 || nr.height <= 0) return

        setNavSize(prev =>
            Math.abs(prev.w - nr.width) < 0.5 && Math.abs(prev.h - nr.height) < 0.5
                ? prev
                : { w: nr.width, h: nr.height }
        )

        const nextCenters = items.map((item, idx) => {
            const el = linkRefs.current.get(item.href)
            if (!el) return (idx + 0.5) * (nr.width / Math.max(items.length, 1))
            const lr = el.getBoundingClientRect()
            return lr.left - nr.left + lr.width / 2
        })

        setTabCenters(prev => {
            if (
                prev.length === nextCenters.length &&
                prev.every((v, i) => Math.abs(v - nextCenters[i]) < 0.5)
            ) {
                return prev
            }
            return nextCenters
        })
    }, [items])

    // Solo en montaje / cambio de items; los cambios de layout los cubre el RO
    useIsomorphicLayoutEffect(() => {
        medir()
    }, [medir])

    useEffect(() => {
        const nav = navRef.current
        if (!nav) return
        if (typeof ResizeObserver !== "undefined") {
            const ro = new ResizeObserver(medir)
            ro.observe(nav)
            window.addEventListener("resize", medir)
            let cancelado = false
            document.fonts?.ready?.then(() => {
                if (!cancelado) medir()
            })
            return () => {
                cancelado = true
                ro.disconnect()
                window.removeEventListener("resize", medir)
            }
        }
        window.addEventListener("resize", medir)
        return () => window.removeEventListener("resize", medir)
    }, [medir])

    // Al cambiar de ruta se limpia el índice pendiente/scrub: manda la ruta real
    useEffect(() => {
        setPendingIndex(null)
        setScrubIndex(null)
    }, [pathname])

    // Coloca o anima el domo hacia el tab visible (ruta, tap pendiente o scrub)
    useIsomorphicLayoutEffect(() => {
        const pos = posRef.current
        if (!pos || navSize.w <= 0 || domeW <= 0) return

        const visible = displayIndex >= 0
        pos.style.opacity = visible ? "1" : "0"
        if (!visible) {
            clearShapeTimer()
            return
        }
        // Durante el scrub el rAF es quien manda sobre la posición
        if (dragRef.current.scrubbing) return

        const center = tabCenters[displayIndex] ?? (displayIndex + 0.5) * tabWidth
        const s = springRef.current

        if (!s.initialized || reducido) {
            s.x = center
            s.targetX = center
            s.vx = 0
            s.press = 0
            s.vPress = 0
            s.pressTarget = 0
            s.initialized = activeIndex >= 0
            pos.style.transition = "none"
            pos.style.transform = `translate3d(${(center - domeW / 2).toFixed(2)}px, 0, 0)`
            if (shapeRef.current) {
                shapeRef.current.style.transition = "none"
                shapeRef.current.style.transform = "none"
            }
            // Sin viaje (montaje inicial o movimiento reducido) el ícono activo
            // se eleva de inmediato.
            clearIconTimer()
            setIconoExpandido(displayIndex >= 0 ? displayIndex : null)
            return
        }

        // Solo anima si el objetivo cambió de verdad (p. ej. back/forward)
        if (Math.abs(center - s.targetX) > 1) {
            // Si un scrub seguía asentándose con rAF, se cede el control a CSS
            if (rafRef.current !== null) {
                window.cancelAnimationFrame(rafRef.current)
                rafRef.current = null
            }
            const dir = Math.sign(center - s.targetX)
            s.targetX = center
            s.x = center
            s.vx = 0
            moveTo(center, dir, displayIndex)
        }
    }, [activeIndex, clearIconTimer, clearShapeTimer, displayIndex, domeW, moveTo, navSize.w, reducido, tabCenters, tabWidth])

    useEffect(() => {
        return () => {
            if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
            if (shapeTimerRef.current !== null) window.clearTimeout(shapeTimerRef.current)
            if (iconTimerRef.current !== null) window.clearTimeout(iconTimerRef.current)
        }
    }, [])

    /** Devuelve el índice del tab más cercano a una coordenada X local de la barra. */
    const nearestTabIndex = useCallback(
        (localX: number): number => {
            if (items.length === 0) return -1
            if (tabCenters.length === items.length) {
                let bestIdx = 0
                let bestDist = Infinity
                for (let i = 0; i < tabCenters.length; i++) {
                    const d = Math.abs(tabCenters[i] - localX)
                    if (d < bestDist) {
                        bestDist = d
                        bestIdx = i
                    }
                }
                return bestIdx
            }
            return clamp(Math.floor(localX / Math.max(tabWidth, 1)), 0, items.length - 1)
        },
        [items.length, tabCenters, tabWidth]
    )

    function handlePointerDown(event: ReactPointerEvent<HTMLElement>) {
        if (reducido || items.length === 0) return
        const nav = navRef.current
        if (!nav) return
        const nr = nav.getBoundingClientRect()

        dragRef.current = {
            active: true,
            pointerId: event.pointerId,
            startX: event.clientX,
            navLeft: nr.left,
            scrubbing: false,
        }
        suppressClickRef.current = false

        // Si venía asentándose un scrub anterior, el control vuelve a CSS:
        // dos motores escribiendo el mismo transform se pelearían por frame.
        if (rafRef.current !== null) {
            window.cancelAnimationFrame(rafRef.current)
            rafRef.current = null
        }
        const s = springRef.current
        s.pressTarget = 0

        // Respuesta inmediata al tap: el ícono se eleva y el domo viaja ya,
        // sin esperar a que Next.js termine de navegar.
        const idx = nearestTabIndex(event.clientX - nr.left)
        if (idx < 0) return
        setPendingIndex(prev => (prev === idx ? prev : idx))

        const targetX = tabCenters[idx] ?? (idx + 0.5) * tabWidth
        const delta = targetX - s.targetX
        if (Math.abs(delta) > 1) {
            s.targetX = targetX
            s.x = targetX
            s.vx = 0
            // El ícono destino crecerá cuando el domo llegue (moveTo agenda
            // la llegada); mientras viaja, ninguno queda elevado.
            moveTo(targetX, Math.sign(delta), idx)
        } else {
            // Mismo destino: si es el tab activo se pulsa el domo sin mover.
            pulsePress()
        }
    }

    function handlePointerMove(event: ReactPointerEvent<HTMLElement>) {
        const drag = dragRef.current
        if (!drag.active || drag.pointerId !== event.pointerId || reducido) return
        const nav = navRef.current
        if (!nav) return

        if (!drag.scrubbing && Math.abs(event.clientX - drag.startX) > 8) {
            drag.scrubbing = true
            suppressClickRef.current = true
            try {
                nav.setPointerCapture(event.pointerId)
            } catch {
                // Algunos navegadores lanzan si el puntero ya no está activo
            }

            // Pasa el control al resorte rAF tomando como punto de partida la
            // posición visual actual (pudo quedar a media transición CSS).
            // El scrub manda sobre el ícono (lo sigue al dedo vía scrubIndex):
            // cualquier llegada programada por un tap previo se cancela.
            clearShapeTimer()
            clearIconTimer()
            setIconoExpandido(null)
            const pos = posRef.current
            const shape = shapeRef.current
            if (pos && shape) {
                const currentCenter = readTranslateX(pos) + domeW / 2
                pos.style.transition = "none"
                shape.style.transition = "none"
                shape.style.transform = "none"
                const s = springRef.current
                s.x = currentCenter
                s.vx = 0
                s.targetX = currentCenter
                s.pressTarget = 1
                s.press = 0
                s.vPress = 0
                startLoop()
            }
        }

        if (!drag.scrubbing) return
        const localX = clamp(
            event.clientX - drag.navLeft,
            tabWidth * 0.35,
            Math.max(tabWidth * 0.35, navSize.w - tabWidth * 0.35)
        )
        springRef.current.targetX = localX
        const idx = nearestTabIndex(localX)
        setScrubIndex(prev => (prev === idx ? prev : idx))
    }

    function finishPointer(event: ReactPointerEvent<HTMLElement>, cancelled: boolean) {
        const drag = dragRef.current
        if (!drag.active || drag.pointerId !== event.pointerId) return

        const wasScrubbing = drag.scrubbing
        drag.active = false
        drag.pointerId = null
        drag.scrubbing = false

        const nav = navRef.current
        if (nav) {
            try {
                if (nav.hasPointerCapture?.(event.pointerId)) {
                    nav.releasePointerCapture(event.pointerId)
                }
            } catch {
                // Ignorar si ya fue liberado
            }
        }

        const s = springRef.current
        s.pressTarget = 0

        if (wasScrubbing) {
            const localX = clamp(event.clientX - drag.navLeft, 0, navSize.w)
            const idx = cancelled ? activeIndex : nearestTabIndex(localX)
            setScrubIndex(null)
            clearIconTimer()

            if (idx >= 0 && idx < items.length) {
                s.targetX = tabCenters[idx] ?? (idx + 0.5) * tabWidth
                setPendingIndex(idx !== activeIndex ? idx : null)
                // El domo ya venía siguiendo el dedo: al soltar, el ícono de
                // esa posición queda expandido mientras el resorte se asienta.
                setIconoExpandido(idx)
                const targetItem = items[idx]
                if (!cancelled && targetItem && !esActivo(targetItem.href)) {
                    router.push(targetItem.href)
                }
            } else if (activeIndex >= 0) {
                s.targetX = tabCenters[activeIndex] ?? (activeIndex + 0.5) * tabWidth
                setPendingIndex(null)
                setIconoExpandido(activeIndex)
            } else {
                setPendingIndex(null)
                setIconoExpandido(null)
            }
            startLoop()
            window.setTimeout(() => {
                suppressClickRef.current = false
            }, 60)
            return
        }

        // Tap sin arrastre: si fue sobre el tab activo (o cancelado) se limpia
        // el pendiente; si fue otro tab, el efecto de pathname lo limpiará.
        if (cancelled) {
            setPendingIndex(null)
            return
        }
        const idx = nearestTabIndex(event.clientX - drag.navLeft)
        if (idx === activeIndex) setPendingIndex(null)
    }

    return (
        <nav
            ref={navRef}
            className="flex md:hidden"
            aria-label="Navegación principal"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={e => finishPointer(e, false)}
            onPointerCancel={e => finishPointer(e, true)}
            style={{
                position: "fixed",
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 200,
                background: "transparent",
                paddingBottom: "env(safe-area-inset-bottom, 0px)",
                alignItems: "flex-start",
                justifyContent: "space-around",
                touchAction: "none",
                userSelect: "none",
                WebkitTapHighlightColor: "transparent",
            }}
        >
            {/* Fondo estático de la barra: la sombra vive aquí, no en la
                geometría animada, para no recalcular filtros por frame.
                Sin border-top: la barra y el domo comparten solo superficie
                (bg-card) y la sombra marca la separación. */}
            <div
                aria-hidden="true"
                style={{
                    position: "absolute",
                    inset: 0,
                    background: "var(--bg-card)",
                    zIndex: 0,
                    pointerEvents: "none",
                    filter: "drop-shadow(0 -5px 16px rgba(15, 23, 42, 0.09))",
                }}
            />

            {/* Domo líquido: capa externa = posición (transición CSS de
                transform); capa interna = squash & stretch (scale/skew).
                Ambas corren en el compositor sin tocar el path. */}
            <div
                ref={posRef}
                aria-hidden="true"
                style={{
                    position: "absolute",
                    left: 0,
                    top: -DOME_H,
                    width: domeW,
                    height: DOME_H,
                    opacity: 0,
                    zIndex: 1,
                    pointerEvents: "none",
                    willChange: "transform",
                    transformOrigin: "50% 100%",
                }}
            >
                <svg
                    ref={shapeRef}
                    width={domeW}
                    height={DOME_H}
                    viewBox={`0 0 ${domeW} ${DOME_H}`}
                    style={{
                        display: "block",
                        overflow: "visible",
                        transformOrigin: "50% 100%",
                        willChange: "transform",
                    }}
                >
                    <path d={domePaths.fill} fill="var(--bg-card)" />
                    {/* Sin contorno en el domo (prueba visual): el relleno tapa
                        el border-top de la barra en su ancho y la curva sube
                        solo con el color de superficie. Si convence, se queda
                        así; si no, el trazo vuelve con un grosor/alineación
                        distinto. */}
                </svg>
            </div>

            {items.map((item, index) => {
                const indiceExpandido = scrubIndex !== null ? scrubIndex : iconoExpandido
            const activo = index === indiceExpandido
                const rutaActiva = esActivo(item.href)
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        ref={el => {
                            if (el) linkRefs.current.set(item.href, el)
                            else linkRefs.current.delete(item.href)
                        }}
                        aria-current={rutaActiva ? "page" : undefined}
                        onClick={e => {
                            if (suppressClickRef.current) {
                                e.preventDefault()
                            }
                        }}
                        style={{
                            position: "relative",
                            zIndex: 2,
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "flex-end",
                            gap: 3,
                            textDecoration: "none",
                            flex: 1,
                            minWidth: 0,
                            height: BAR_HEIGHT,
                            padding: "0 2px 7px",
                        }}
                    >
                        <span
                            style={{
                                display: "grid",
                                placeItems: "center",
                                width: 24,
                                height: 24,
                                transform: activo
                                    ? "translate3d(0, -11px, 0) scale(1.16)"
                                    : "translate3d(0, 0, 0) scale(1)",
                                transition: reducido
                                    ? "none"
                                    : "transform 420ms cubic-bezier(0.34, 1.48, 0.64, 1)",
                                // Glow estático del ícono activo: elemento pequeño
                                // y sin transición de filtro, costo despreciable.
                                filter: activo ? "drop-shadow(0 0 6px var(--primary-icons))" : "none",
                                willChange: "transform",
                            }}
                        >
                            <Icon
                                name={item.icon as never}
                                size={21}
                                color={activo ? "var(--primary-icons)" : "var(--text-muted)"}
                            />
                        </span>
                        <span
                            style={{
                                fontSize: items.length > 5 ? "0.56rem" : "0.61rem",
                                fontWeight: activo ? 800 : 600,
                                lineHeight: 1.15,
                                color: activo ? "var(--primary-icons)" : "var(--text-muted)",
                                letterSpacing: 0.15,
                                maxWidth: "100%",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                transition: reducido ? "none" : "color 180ms ease",
                            }}
                        >
                            {item.label.split(" ")[0]}
                        </span>
                    </Link>
                )
            })}
        </nav>
    )
}
