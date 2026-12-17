"use client"
// ==============================================================================
// src/components/MobileBottomNav.tsx
// Barra de navegación inferior móvil con efecto "Liquid Bulge" real:
//  - Contorno SVG continuo con curvas Bézier C1 tangentes que abultan el borde
//    superior de la barra bajo el tab activo, más trazo especular superior.
//  - Motor de resorte en requestAnimationFrame (60/120 fps sin re-renders):
//    deforma el pico y los hombros según la velocidad horizontal (squash &
//    stretch) y añade impulso vertical al tocar o arrastrar el dedo.
//  - Orbe líquido con gradiente especular y sombra que eleva el icono activo
//    por encima de la línea base mientras los labels permanecen nítidos abajo.
//  - Soporta safe-area-inset-bottom, arrastre táctil (finger scrub), los 7
//    temas de globals.css y prefers-reduced-motion.
// ==============================================================================

import {
    useCallback,
    useEffect,
    useLayoutEffect,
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
    scrubbing: boolean
}

// Geometría base de la barra y del espacio superior para la cresta líquida
const BAR_HEIGHT = 64
const TOP_PAD = 22
const ORB_CENTER_Y = 11
const BASE_AMP = 14

function clamp(val: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, val))
}

export default function MobileBottomNav({ items, pathname }: Props) {
    const router = useRouter()
    const reducido = useMovimientoReducido()

    const navRef = useRef<HTMLElement>(null)
    const linkRefs = useRef(new Map<string, HTMLAnchorElement>())
    const fillPathRef = useRef<SVGPathElement>(null)
    const rimPathRef = useRef<SVGPathElement>(null)
    const orbRef = useRef<HTMLDivElement>(null)
    const auraRef = useRef<HTMLDivElement>(null)

    const [navSize, setNavSize] = useState<NavSize>({ w: 0, h: BAR_HEIGHT })
    const [tabCenters, setTabCenters] = useState<number[]>([])
    const [scrubIndex, setScrubIndex] = useState<number | null>(null)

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
        scrubbing: false,
    })
    const suppressClickRef = useRef(false)
    const rafRef = useRef<number | null>(null)
    const lastTsRef = useRef<number>(0)
    const latestPaintRef = useRef<{ paintFrame: (x: number, vx: number, press: number, hasTarget: boolean) => void; activeIndex: number }>({
        paintFrame: () => {},
        activeIndex: -1,
    })

    const esActivo = (href: string) => {
        if (href === "/") return pathname === "/"
        return pathname === href || pathname.startsWith(`${href}/`)
    }
    const activeIndex = items.findIndex(item => esActivo(item.href))
    const displayIndex = scrubIndex !== null ? scrubIndex : activeIndex

    const tabCount = Math.max(items.length, 1)
    const tabWidth = navSize.w > 0 ? navSize.w / tabCount : 72
    const orbSize = Math.min(42, Math.max(32, Math.round(tabWidth - 14)))

    /** Pinta directamente el SVG y el orbe desde la física sin provocar re-renders. */
    const paintFrame = useCallback(
        (x: number, vx: number, press: number, hasTarget: boolean) => {
            const fillPath = fillPathRef.current
            const rimPath = rimPathRef.current
            const orb = orbRef.current
            const aura = auraRef.current
            const { w, h } = navSize

            if (!fillPath || !rimPath || w <= 0 || h <= 0) return

            const y0 = TOP_PAD
            const svgH = TOP_PAD + h

            if (!hasTarget) {
                const flatTop = `M 0,${y0} L ${w.toFixed(2)},${y0}`
                rimPath.setAttribute("d", flatTop)
                fillPath.setAttribute("d", `${flatTop} L ${w.toFixed(2)},${svgH.toFixed(2)} L 0,${svgH.toFixed(2)} Z`)
                if (orb) orb.style.opacity = "0"
                if (aura) aura.style.opacity = "0"
                return
            }

            const speedNorm = Math.min(Math.abs(vx) / 850, 1)
            const dir = vx === 0 ? 0 : Math.sign(vx)

            // Conservación de volumen: al estirarse en velocidad se ensancha la base
            // y la cresta se inclina suavemente en la dirección del movimiento.
            const amp = BASE_AMP + press * 3.5 - speedNorm * 2.2
            const lean = clamp(vx * 0.012, -11, 11)
            const xPeak = clamp(x + lean, 12, Math.max(12, w - 12))
            const yPeak = y0 - amp

            const hwBase = clamp(tabWidth * 0.56, 30, 46)
            const hwLeft = hwBase * (1 + speedNorm * (dir > 0 ? 0.36 : 0.12) + press * 0.08)
            const hwRight = hwBase * (1 + speedNorm * (dir < 0 ? 0.36 : 0.12) + press * 0.08)

            const xL = Math.max(0, xPeak - hwLeft)
            const xR = Math.min(w, xPeak + hwRight)
            const spanL = Math.max(1, xPeak - xL)
            const spanR = Math.max(1, xR - xPeak)

            // Puntos de control con tangente horizontal en hombros y cresta (curva C1)
            const c1x = xL + spanL * 0.48
            const c2x = xPeak - spanL * 0.38
            const c3x = xPeak + spanR * 0.38
            const c4x = xR - spanR * 0.48

            const topCurve =
                `M 0,${y0} L ${xL.toFixed(2)},${y0} ` +
                `C ${c1x.toFixed(2)},${y0} ${c2x.toFixed(2)},${yPeak.toFixed(2)} ${xPeak.toFixed(2)},${yPeak.toFixed(2)} ` +
                `C ${c3x.toFixed(2)},${yPeak.toFixed(2)} ${c4x.toFixed(2)},${y0} ${xR.toFixed(2)},${y0} ` +
                `L ${w.toFixed(2)},${y0}`

            rimPath.setAttribute("d", topCurve)
            fillPath.setAttribute(
                "d",
                `${topCurve} L ${w.toFixed(2)},${svgH.toFixed(2)} L 0,${svgH.toFixed(2)} Z`
            )

            if (orb) {
                const orbCenterY = ORB_CENTER_Y - press * 2 + speedNorm * 1.5
                const orbX = x - orbSize / 2
                const orbY = orbCenterY - orbSize / 2
                const scaleX = 1 + speedNorm * 0.16 + press * 0.06
                const scaleY = 1 - speedNorm * 0.1 + press * 0.06
                orb.style.opacity = "1"
                orb.style.transform = `translate3d(${orbX.toFixed(2)}px, ${orbY.toFixed(2)}px, 0) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`
            }

            if (aura) {
                const auraW = orbSize + 24
                const auraX = x - auraW / 2
                aura.style.opacity = (0.14 + press * 0.08).toFixed(3)
                aura.style.transform = `translate3d(${auraX.toFixed(2)}px, -2px, 0)`
            }
        },
        [navSize, orbSize, tabWidth]
    )

    latestPaintRef.current = { paintFrame, activeIndex }

    /** Inicia o reanuda el bucle de física spring hasta que converja al reposo. */
    const startLoop = useCallback(() => {
        if (rafRef.current !== null) return
        lastTsRef.current = performance.now()

        const step = (now: number) => {
            const dt = Math.min((now - lastTsRef.current) / 1000, 0.032)
            lastTsRef.current = now

            const s = springRef.current
            const isScrubbing = dragRef.current.scrubbing
            const stiffnessX = isScrubbing ? 520 : 290
            const dampingX = isScrubbing ? 34 : 22
            const stiffnessP = 380
            const dampingP = 20

            const ax = (s.targetX - s.x) * stiffnessX - s.vx * dampingX
            s.vx += ax * dt
            s.x += s.vx * dt

            const ap = (s.pressTarget - s.press) * stiffnessP - s.vPress * dampingP
            s.vPress += ap * dt
            s.press += s.vPress * dt

            const { paintFrame: paint, activeIndex: currActive } = latestPaintRef.current
            const hasTarget = currActive >= 0 || isScrubbing
            paint(s.x, s.vx, s.press, hasTarget)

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
                paint(s.x, 0, s.press, hasTarget)
                rafRef.current = null
                return
            }

            rafRef.current = window.requestAnimationFrame(step)
        }

        rafRef.current = window.requestAnimationFrame(step)
    }, [])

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

    useIsomorphicLayoutEffect(() => {
        medir()
    })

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

    // Sincroniza el resorte al cambiar de ruta o al medirse por primera vez
    useIsomorphicLayoutEffect(() => {
        if (navSize.w <= 0) return
        const center =
            activeIndex >= 0
                ? tabCenters[activeIndex] ?? (activeIndex + 0.5) * tabWidth
                : navSize.w / 2
        const s = springRef.current

        if (!s.initialized || reducido) {
            s.x = center
            s.targetX = center
            s.vx = 0
            s.press = 0
            s.vPress = 0
            s.pressTarget = 0
            s.initialized = activeIndex >= 0
            paintFrame(s.x, 0, 0, activeIndex >= 0)
            return
        }

        if (!dragRef.current.scrubbing && activeIndex >= 0) {
            s.targetX = center
            startLoop()
        } else if (activeIndex < 0) {
            paintFrame(s.x, 0, 0, false)
        }
    }, [activeIndex, navSize.w, paintFrame, reducido, startLoop, tabCenters, tabWidth])

    useEffect(() => {
        return () => {
            if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current)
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

        dragRef.current = {
            active: true,
            pointerId: event.pointerId,
            startX: event.clientX,
            scrubbing: false,
        }
        suppressClickRef.current = false

        const s = springRef.current
        s.pressTarget = 1
        s.vPress += 6
        startLoop()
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
        }

        if (!drag.scrubbing) return
        const nr = nav.getBoundingClientRect()
        const localX = clamp(event.clientX - nr.left, tabWidth * 0.35, Math.max(tabWidth * 0.35, nr.width - tabWidth * 0.35))
        springRef.current.targetX = localX
        const idx = nearestTabIndex(localX)
        setScrubIndex(prev => (prev === idx ? prev : idx))
        startLoop()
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

        if (wasScrubbing && nav) {
            const nr = nav.getBoundingClientRect()
            const localX = clamp(event.clientX - nr.left, 0, nr.width)
            const idx = cancelled ? activeIndex : nearestTabIndex(localX)
            setScrubIndex(null)

            if (idx >= 0 && idx < items.length) {
                s.targetX = tabCenters[idx] ?? (idx + 0.5) * tabWidth
                const targetItem = items[idx]
                if (!cancelled && targetItem && !esActivo(targetItem.href)) {
                    router.push(targetItem.href)
                }
            }
            window.setTimeout(() => {
                suppressClickRef.current = false
            }, 60)
        }

        if (!reducido) startLoop()
    }

    const svgTotalH = TOP_PAD + navSize.h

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
            {/* Contorno SVG continuo con cresta líquida superior y borde especular */}
            <svg
                aria-hidden="true"
                width={navSize.w || undefined}
                height={svgTotalH}
                viewBox={navSize.w > 0 ? `0 0 ${navSize.w} ${svgTotalH}` : undefined}
                preserveAspectRatio="none"
                style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: -TOP_PAD,
                    width: "100%",
                    height: svgTotalH,
                    zIndex: 0,
                    pointerEvents: "none",
                    overflow: "visible",
                    filter: "drop-shadow(0 -5px 16px rgba(15, 23, 42, 0.09))",
                }}
            >
                <path ref={fillPathRef} fill="var(--bg-card)" />
                <path
                    ref={rimPathRef}
                    fill="none"
                    stroke="var(--border-light)"
                    strokeWidth={1}
                    strokeLinejoin="round"
                />
            </svg>

            {/* Resplandor ambiental sutil bajo la cresta */}
            <div
                ref={auraRef}
                aria-hidden="true"
                style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: orbSize + 24,
                    height: 22,
                    borderRadius: "50%",
                    background: "radial-gradient(ellipse at center, var(--primary-mid) 0%, transparent 72%)",
                    opacity: 0,
                    zIndex: 1,
                    pointerEvents: "none",
                    willChange: "transform, opacity",
                }}
            />

            {/* Orbe líquido flotante con brillo especular 3D */}
            <div
                ref={orbRef}
                aria-hidden="true"
                style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: orbSize,
                    height: orbSize,
                    borderRadius: "50%",
                    background:
                        "radial-gradient(circle at 30% 24%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0) 56%), var(--primary-mid)",
                    boxShadow:
                        "var(--btn-shadow), inset 0 1.5px 1.5px rgba(255,255,255,0.42), inset 0 -2px 4px rgba(0,0,0,0.12)",
                    opacity: 0,
                    zIndex: 1,
                    pointerEvents: "none",
                    willChange: "transform, opacity",
                }}
            />

            {items.map((item, index) => {
                const activo = index === displayIndex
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
                            color: activo ? "var(--primary-icons)" : "var(--text-muted)",
                            transition: reducido ? "none" : "color 180ms ease",
                        }}
                    >
                        <span
                            style={{
                                display: "grid",
                                placeItems: "center",
                                width: 24,
                                height: 24,
                                transform: activo
                                    ? "translate3d(0, -20px, 0) scale(1.06)"
                                    : "translate3d(0, 0, 0) scale(1)",
                                transition: reducido
                                    ? "none"
                                    : "transform 380ms cubic-bezier(0.34, 1.48, 0.64, 1)",
                                willChange: "transform",
                            }}
                        >
                            <Icon
                                name={item.icon as never}
                                size={21}
                                color={activo ? "var(--on-primary)" : "var(--primary-icons)"}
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
