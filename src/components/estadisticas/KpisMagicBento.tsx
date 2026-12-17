"use client"
// ==============================================================================
// src/components/estadisticas/KpisMagicBento.tsx
// Versión Magic Bento de las 4 KPIs del reporte (mismos datos que KpisReporte).
// Solo se renderiza en los temas dark Black Grill y Midnight Slate; el glow
// llega por prop desde la página según el color icónico del tema activo.
//
// Cada card conserva su valor real, pero incluye un visual animado propio que
// usa las clases de animación internas de MagicBento (.magic-bento__chart-line,
// .magic-bento__bar, .magic-bento__selection) para que el efecto se note desde
// que entran las cards y se reproduzca de nuevo al hacer clic.
// ==============================================================================

import { useMemo, type CSSProperties, type ReactNode } from "react"
import Pill from "@/components/ui/Pill"
import Icon from "@/components/ui/Icon"
import { fmtMoneda } from "@/lib/formato"
import { useCountUp } from "@/hooks/useCountUp"
import MagicBento, { type MagicBentoItem } from "./MagicBento"

interface Props {
    totalVendido: number
    totalGastos: number
    gananciaNeta: number
    ticketPromedio: number
    /** Serie de ventas del período (chartDataLine del hook de cálculos) */
    chartDataLine?: { date: string; Ventas: number }[]
    /** "r, g, b" del color icónico del tema activo */
    glowColor: string
}

// Tokens del gestor aplicados sobre las variables internas de MagicBento para
// que las cards usen las superficies reales de Black Grill / Midnight Slate
// en vez del gris violeta por defecto del tema dark de React Bits.
const SUPERFICIES_GESTOR = {
    "--mb-surface": "linear-gradient(180deg, var(--bg-card2) 0%, var(--bg-card) 100%)",
    "--mb-edge": "var(--border-primary)",
    "--mb-highlight": "rgba(255, 255, 255, 0.05)",
    "--mb-shadow": "var(--card-shadow)",
    "--mb-tile": "linear-gradient(180deg, var(--bg-card2) 0%, var(--bg-card) 100%)",
    "--mb-tile-edge": "var(--border-primary)",
    "--mb-tile-highlight": "rgba(255, 255, 255, 0.08)",
    "--mb-well": "rgba(255, 255, 255, 0.03)",
    "--mb-well-edge": "var(--border-primary)",
    "--mb-ink": "var(--text-main)",
    "--mb-muted": "var(--text-muted)",
    "--mb-faint": "var(--text-muted)",
    "--mb-line": "var(--border-primary)",
    "--mb-focus": "var(--primary-mid)",
    "--mb-spot-alpha": 0.1,
} as CSSProperties

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

// ── Visuales animados (usan las animaciones CSS de MagicBento) ──

/** Línea + área animada con la serie real de ventas. */
function VisualVendido({ serie }: { serie: number[] }) {
    const datos = serie.length >= 2 ? serie : [0, 0, 0, 0, 0, 0]
    const width = 100
    const height = 40
    const pad = 4
    const low = Math.min(...datos)
    const high = Math.max(...datos)
    const rango = high - low || 1
    const puntos = datos.map((valor, i) => {
        const x = (i / (datos.length - 1)) * width
        const y = high === low
            ? height / 2
            : pad + (1 - (valor - low) / rango) * (height - pad * 2)
        return `${x.toFixed(2)},${y.toFixed(2)}`
    })
    const linea = `M${puntos.join(" L")}`
    const area = `${linea} L${width},${height} L0,${height} Z`
    // La firma cambia cuando llega la serie real: al remontar los <path>,
    // MagicBento vuelve a ejecutar su animación de trazado (magic-bento-draw).
    const firma = datos.join(",")
    return (
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" style={{ width: "100%", height: "100%", display: "block" }} aria-hidden="true">
            <path
                key={`area-${firma}`}
                className="magic-bento__chart-area"
                d={area}
                style={{ fill: "rgba(var(--mb-accent-rgb), 0.16)" }}
            />
            <path
                key={`linea-${firma}`}
                className="magic-bento__chart-line"
                d={linea}
                pathLength={1}
                style={{
                    fill: "none",
                    stroke: "rgb(var(--mb-accent-rgb))",
                    strokeWidth: 1.8,
                    strokeLinecap: "round",
                    strokeLinejoin: "round",
                    vectorEffect: "non-scaling-stroke",
                }}
            />
        </svg>
    )
}

/** Barras verticales animadas (ritmo de ventas reciente). */
function VisualBarras({ serie }: { serie: number[] }) {
    const base = serie.length > 0 ? serie.slice(-7) : [0, 0, 0, 0, 0, 0, 0]
    const max = Math.max(...base, 0)
    const min = Math.min(...base, 0)
    const rango = max - min || 1
    const alturas = base.map(v => (max === min ? 45 : 22 + ((v - min) / rango) * 78))
    const pico = Math.max(...alturas)
    return (
        <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: "100%", minHeight: 0 }}>
            {alturas.map((altura, i) => (
                <span
                    // key con la altura: al llegar datos reales las barras se
                    // remontan y repiten la animación de crecimiento.
                    key={`${i}-${altura.toFixed(1)}`}
                    className="magic-bento__bar"
                    style={{
                        flex: 1,
                        height: `${altura}%`,
                        minHeight: 4,
                        borderRadius: "3px 3px 2px 2px",
                        transformOrigin: "bottom",
                        background: altura === pico
                            ? "rgb(var(--mb-accent-rgb))"
                            : "rgba(var(--mb-accent-rgb), 0.24)",
                        // --i alimenta el retraso escalonado de la animación CSS
                        ["--i" as string]: i,
                    } as CSSProperties}
                />
            ))}
        </div>
    )
}

/** Barra horizontal animada: proporción Gastos / Ventas. */
function VisualProporcion({ porcentaje }: { porcentaje: number }) {
    const pct = clamp(porcentaje, 0, 100)
    const pctAnim = useCountUp(pct, { delay: 140, duration: 900 })
    return (
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 6, height: "100%" }}>
            <div style={{
                position: "relative", height: 10, borderRadius: 999,
                background: "rgba(var(--mb-accent-rgb), 0.14)", overflow: "hidden",
            }}>
                <div
                    className="magic-bento__selection"
                    style={{
                        width: `${pctAnim}%`,
                        height: "100%",
                        borderRadius: 999,
                        background: pct > 0 ? "rgb(var(--mb-accent-rgb))" : "transparent",
                    }}
                />
            </div>
            <span style={{ fontSize: "0.66rem", fontWeight: 700, color: "var(--mb-muted)", fontVariantNumeric: "tabular-nums" }}>
                {pctAnim.toFixed(0)}% de las ventas
            </span>
        </div>
    )
}

/** Barra horizontal animada: magnitud del margen neto sobre ventas. */
function VisualMargen({ margenPct }: { margenPct: number }) {
    const positivo = margenPct >= 0
    const pct = clamp(Math.abs(margenPct), 0, 100)
    const pctAnim = useCountUp(pct, { delay: 210, duration: 900 })
    return (
        <div style={{ display: "flex", alignItems: "center", height: "100%" }}>
            <div style={{
                position: "relative", height: 10, width: "100%", borderRadius: 999,
                background: positivo ? "rgba(var(--mb-accent-rgb), 0.14)" : "rgba(239, 68, 68, 0.16)",
                overflow: "hidden",
            }}>
                <div
                    className="magic-bento__selection"
                    style={{
                        width: `${pctAnim}%`,
                        height: "100%",
                        borderRadius: 999,
                        background: positivo ? "rgb(var(--mb-accent-rgb))" : "var(--error-main)",
                    }}
                />
            </div>
        </div>
    )
}

function ContenidoKpi({
    icono,
    etiqueta,
    valor,
    visual,
    colorValor,
    delay = 0,
    margenPct,
}: {
    icono: string
    etiqueta: string
    valor: number
    visual: ReactNode
    colorValor?: string
    delay?: number
    margenPct?: number
}) {
    // El count-up vive dentro de la card para que las actualizaciones por
    // frame no cambien el array `items` de MagicBento ni resincronicen su motor.
    const valorAnimado = useCountUp(valor, { delay })
    const margenAnimado = useCountUp(margenPct ?? 0, { delay: delay + 80 })
    return (
        <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0, gap: 6 }}>
            <div style={{
                display: "flex", alignItems: "center", gap: 8,
                fontSize: "0.7rem", fontWeight: 700, letterSpacing: "0.08em",
                textTransform: "uppercase", color: "var(--mb-muted)",
                whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
            }}>
                <Icon name={icono as any} size={15} color="var(--mb-muted)" />
                {etiqueta}
            </div>
            <div style={{ flex: 1, minHeight: 0, overflow: "hidden" }} aria-hidden="true">
                {visual}
            </div>
            <div style={{
                fontSize: "clamp(1.25rem, 2vw, 1.65rem)",
                fontWeight: 800,
                letterSpacing: "-0.02em",
                lineHeight: 1.05,
                fontVariantNumeric: "tabular-nums",
                color: colorValor ?? "var(--mb-ink)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
            }}>
                {fmtMoneda(valorAnimado)}
            </div>
            {margenPct !== undefined && (
                <Pill color={margenPct >= 0 ? "green" : "red"}>
                    {margenAnimado.toFixed(1)}% margen neto
                </Pill>
            )}
        </div>
    )
}

export default function KpisMagicBento({
    totalVendido,
    totalGastos,
    gananciaNeta,
    ticketPromedio,
    chartDataLine = [],
    glowColor,
}: Props) {
    const serie = useMemo(() => chartDataLine.map(p => p.Ventas), [chartDataLine])
    const pctGastos = totalVendido > 0 ? (totalGastos / totalVendido) * 100 : 0
    const margenPct = totalVendido > 0 ? (gananciaNeta / totalVendido) * 100 : 0

    // useMemo evita que MagicBento reciba un array nuevo en cada render y
    // dispare su sincronización interna innecesariamente.
    const items = useMemo<MagicBentoItem[]>(() => [
        {
            id: "total-vendido",
            content: (
                <ContenidoKpi
                    icono="DollarSign"
                    etiqueta="Total Vendido"
                    valor={totalVendido}
                    delay={0}
                    visual={<VisualVendido serie={serie} />}
                />
            ),
        },
        {
            id: "ticket-promedio",
            content: (
                <ContenidoKpi
                    icono="Receipt"
                    etiqueta="Ticket Promedio"
                    valor={ticketPromedio}
                    delay={70}
                    visual={<VisualBarras serie={serie} />}
                />
            ),
        },
        {
            id: "gastos-periodo",
            content: (
                <ContenidoKpi
                    icono="Wallet"
                    etiqueta="Gastos del Periodo"
                    valor={totalGastos}
                    delay={140}
                    visual={<VisualProporcion porcentaje={pctGastos} />}
                />
            ),
        },
        {
            id: "ganancia-neta",
            content: (
                <ContenidoKpi
                    icono="TrendingUp"
                    etiqueta="Ganancia Neta"
                    valor={gananciaNeta}
                    delay={210}
                    margenPct={totalVendido > 0 ? margenPct : undefined}
                    visual={<VisualMargen margenPct={margenPct} />}
                    colorValor={gananciaNeta >= 0 ? "var(--success-text)" : "var(--error-text)"}
                />
            ),
        },
    ], [totalVendido, totalGastos, gananciaNeta, ticketPromedio, serie, pctGastos, margenPct])

    return (
        <div className="kpis-bento" style={{ marginBottom: 24 }}>
            <MagicBento
                items={items}
                columns={4}
                rowHeight={200}
                gap={12}
                radius={16}
                theme="dark"
                glowColor={glowColor}
                textAutoHide={false}
                enableBorderGlow
                enableSpotlight
                spotlightRadius={300}
                clickEffect
                intro
                style={SUPERFICIES_GESTOR}
            />
        </div>
    )
}
