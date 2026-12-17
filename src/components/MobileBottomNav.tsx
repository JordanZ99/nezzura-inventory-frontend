"use client"
// ==============================================================================
// src/components/MobileBottomNav.tsx
// Barra de navegación inferior móvil con efecto "Liquid Bulge":
//  - Capa con filtro SVG gooey (feGaussianBlur + feColorMatrix + feComposite)
//    que contiene un blob principal detrás del tab activo, una gota satélite
//    que lo persigue con retraso (forma el cuello líquido al viajar) y una
//    gota de presión que se infla al pulsar cualquier botón.
//  - El blob activo viaja con transform + curva de resorte; los iconos/textos
//    quedan fuera de la capa filtrada para mantenerse nítidos.
//  - Mide el tab activo con getBoundingClientRect + ResizeObserver + resize +
//    document.fonts.ready. Respeta prefers-reduced-motion (sin animación).
// ==============================================================================

import {
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type PointerEvent as ReactPointerEvent,
} from "react"
import Link from "next/link"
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

interface RectEstado {
    x: number
    y: number
    w: number
    h: number
    ready: boolean
}

interface PresionEstado {
    index: number
    seq: number
    x: number
    y: number
    w: number
    h: number
}

const BLOB_ALTO = 52
const BLOB_RADIO = 18
const GOTA_LADO = 20

export default function MobileBottomNav({ items, pathname }: Props) {
    const uid = useId().replace(/[^a-zA-Z0-9]/g, "")
    const gooId = `mobile-nav-goo-${uid}`
    const reducido = useMovimientoReducido()

    const navRef = useRef<HTMLElement>(null)
    const linkRefs = useRef(new Map<string, HTMLAnchorElement>())
    const [rectActivo, setRectActivo] = useState<RectEstado>({ x: 0, y: 0, w: 0, h: 0, ready: false })
    const [presion, setPresion] = useState<PresionEstado | null>(null)
    const pressTimer = useRef<number | null>(null)

    const esActivo = (href: string) => {
        if (href === "/") return pathname === "/"
        return pathname === href || pathname.startsWith(`${href}/`)
    }
    const activeIndex = items.findIndex(item => esActivo(item.href))
    const activeHref = activeIndex >= 0 ? items[activeIndex].href : null

    const medir = useCallback(() => {
        const nav = navRef.current
        const link = activeHref ? linkRefs.current.get(activeHref) : null
        if (!nav || !link) {
            setRectActivo(prev => (prev.ready ? { ...prev, ready: false } : prev))
            return
        }
        const nr = nav.getBoundingClientRect()
        const lr = link.getBoundingClientRect()
        const next: RectEstado = {
            x: lr.left - nr.left,
            y: lr.top - nr.top,
            w: lr.width,
            h: lr.height,
            ready: lr.width > 0 && lr.height > 0,
        }
        setRectActivo(prev => {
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
    }, [activeHref])

    // Medir tras cada render (cambia la ruta o los items del rol)
    useIsomorphicLayoutEffect(() => {
        medir()
    })

    useEffect(() => {
        const nav = navRef.current
        const link = activeHref ? linkRefs.current.get(activeHref) : null
        if (typeof ResizeObserver !== "undefined") {
            const ro = new ResizeObserver(medir)
            if (nav) ro.observe(nav)
            if (link) ro.observe(link)
            const onResize = () => medir()
            window.addEventListener("resize", onResize)
            let cancelado = false
            document.fonts?.ready?.then(() => { if (!cancelado) medir() })
            return () => {
                cancelado = true
                ro.disconnect()
                window.removeEventListener("resize", onResize)
            }
        }
        window.addEventListener("resize", medir)
        return () => window.removeEventListener("resize", medir)
    }, [medir, activeHref])

    useEffect(() => {
        return () => {
            if (pressTimer.current !== null) window.clearTimeout(pressTimer.current)
        }
    }, [])

    function alPresionar(index: number, event: ReactPointerEvent<HTMLAnchorElement>) {
        if (reducido) return
        const nav = navRef.current
        if (!nav) return
        const nr = nav.getBoundingClientRect()
        const lr = event.currentTarget.getBoundingClientRect()
        setPresion(prev => ({
            index,
            seq: (prev?.seq ?? 0) + 1,
            x: lr.left - nr.left,
            y: lr.top - nr.top,
            w: lr.width,
            h: lr.height,
        }))
        if (pressTimer.current !== null) window.clearTimeout(pressTimer.current)
        pressTimer.current = window.setTimeout(() => setPresion(null), 340)
    }

    // Geometría del blob principal: cápsula centrada en el tab activo
    const blobAncho = Math.max(rectActivo.w - 10, 44)
    const blobX = rectActivo.x + (rectActivo.w - blobAncho) / 2
    const blobY = rectActivo.y + (rectActivo.h - BLOB_ALTO) / 2
    const centroX = blobX + blobAncho / 2
    const centroY = blobY + BLOB_ALTO / 2

    // La gota satélite se esconde dentro del blob cuando está quieta; al
    // viajar con retraso queda detrás y el filtro gooey dibuja el cuello.
    const gotaX = centroX - GOTA_LADO / 2
    const gotaY = centroY - GOTA_LADO / 2

    const transicionBlob = reducido
        ? "none"
        : "transform 460ms cubic-bezier(0.34, 1.56, 0.64, 1), width 460ms cubic-bezier(0.34, 1.56, 0.64, 1), height 460ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 180ms ease"
    const transicionGota = reducido
        ? "none"
        : "transform 520ms cubic-bezier(0.34, 1.56, 0.64, 1) 90ms, opacity 180ms ease"

    const pressStyle: CSSProperties | undefined = presion
        ? {
              position: "absolute",
              left: presion.x + 2,
              top: presion.y - 3,
              width: Math.max(presion.w - 4, 48),
              height: presion.h + 6,
              borderRadius: BLOB_RADIO + 2,
              background: "var(--primary-mid)",
              transformOrigin: "center",
              animation: `mobile-nav-bulge-${uid} 340ms cubic-bezier(0.34, 1.56, 0.64, 1) both`,
          }
        : undefined

    return (
        <nav
            ref={navRef}
            className="flex md:hidden"
            aria-label="Navegación principal"
            style={{
                position: "fixed",
                bottom: 0,
                left: 0,
                right: 0,
                background: "var(--bg-card)",
                justifyContent: "space-around",
                alignItems: "center",
                height: 64,
                zIndex: 200,
                boxShadow: "0 -4px 20px rgba(47, 24, 194, 0.08)",
            }}
        >
            <style>{`
@keyframes mobile-nav-bulge-${uid} {
  0% { transform: scale(0.78, 0.78); opacity: 0; }
  35% { transform: scale(1.04, 1.12) translateY(-3px); opacity: 1; }
  65% { transform: scale(1.01, 0.98) translateY(1px); opacity: 1; }
  100% { transform: scale(1, 1) translateY(0); opacity: 0; }
}`}</style>

            <svg width="0" height="0" style={{ position: "absolute", pointerEvents: "none" }} aria-hidden="true">
                <defs>
                    <filter id={gooId} x="-10%" y="-60%" width="120%" height="220%" colorInterpolationFilters="sRGB">
                        <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
                        <feColorMatrix
                            in="blur"
                            mode="matrix"
                            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8"
                            result="goo"
                        />
                        <feComposite in="SourceGraphic" in2="goo" operator="atop" />
                    </filter>
                </defs>
            </svg>

            {/* Capa filtrada con los blobs líquidos (detrás de iconos y textos) */}
            <div
                aria-hidden="true"
                style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 0,
                    pointerEvents: "none",
                    overflow: "visible",
                    filter: `url(#${gooId})`,
                }}
            >
                {/* Blob principal */}
                <span
                    style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        width: blobAncho,
                        height: BLOB_ALTO,
                        borderRadius: BLOB_RADIO,
                        background: "var(--primary-mid)",
                        opacity: rectActivo.ready && activeIndex >= 0 ? 1 : 0,
                        transform: `translate3d(${blobX.toFixed(2)}px, ${blobY.toFixed(2)}px, 0)`,
                        transition: transicionBlob,
                        willChange: "transform, width",
                    }}
                />
                {/* Gota satélite que sigue al blob con retraso */}
                <span
                    style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        width: GOTA_LADO,
                        height: GOTA_LADO,
                        borderRadius: "50%",
                        background: "var(--primary-mid)",
                        opacity: rectActivo.ready && activeIndex >= 0 ? 1 : 0,
                        transform: `translate3d(${gotaX.toFixed(2)}px, ${gotaY.toFixed(2)}px, 0)`,
                        transition: transicionGota,
                        willChange: "transform",
                    }}
                />
                {/* Gota de presión: se infla al pulsar cualquier botón */}
                {presion && pressStyle && <span key={presion.seq} style={pressStyle} />}
            </div>

            {items.map((item, index) => {
                const activo = esActivo(item.href)
                const presionado = presion?.index === index
                const resaltado = activo || presionado
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        ref={el => {
                            if (el) linkRefs.current.set(item.href, el)
                            else linkRefs.current.delete(item.href)
                        }}
                        aria-current={activo ? "page" : undefined}
                        onPointerDown={e => alPresionar(index, e)}
                        style={{
                            position: "relative",
                            zIndex: 1,
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: 3,
                            textDecoration: "none",
                            flex: 1,
                            height: "100%",
                            padding: "8px 0",
                            color: resaltado ? "var(--on-primary)" : "var(--primary-icons)",
                            transition: reducido ? "none" : "color 200ms ease",
                        }}
                    >
                        <span
                            style={{
                                display: "grid",
                                placeItems: "center",
                                transform: resaltado ? "translateY(-1px) scale(1.08)" : "translateY(0) scale(1)",
                                transition: reducido ? "none" : "transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)",
                            }}
                        >
                            <Icon
                                name={item.icon as never}
                                size={22}
                                color={resaltado ? "var(--on-primary)" : "var(--primary-icons)"}
                            />
                        </span>
                        <span
                            style={{
                                fontSize: "0.6rem",
                                fontWeight: 700,
                                color: resaltado ? "var(--on-primary)" : "var(--primary-icons)",
                                letterSpacing: 0.3,
                                transition: reducido ? "none" : "color 200ms ease",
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
