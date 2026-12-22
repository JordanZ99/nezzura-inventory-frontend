"use client"
// ==============================================================================
// src/components/estadisticas/ResumenReporte.tsx
// Pestaña "Resumen" de Estadísticas: KPIs unificados, flujo financiero
// (Ventas − Costo = Ganancia bruta − Gastos = Ganancia neta), evolución de
// ventas/gastos/ganancia con los campos que ya entrega /stats/serie, top de
// productos, costo vs ganancia, contribución marginal y cobros del período.
// Un solo componente reemplaza la duplicación KpisReporte/KpisMagicBento y las
// 4 gráficas anteriores (dos pasteles poco comparables).
// ==============================================================================

import { useMemo } from "react"
import {
    Area,
    Bar,
    CartesianGrid,
    ComposedChart,
    Line,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts"
import type { FilaSerie, ResumenStats } from "@/types"
import Icon from "@/components/ui/Icon"
import { fmtMoneda } from "@/lib/formato"
import { useCountUp } from "@/hooks/useCountUp"
import {
    TooltipTema,
    formatoEjeMoneda,
    useMovimientoReducido,
} from "./GraficaTema"

export interface FilaCostoGanancia {
    name: string
    "Costo Lotes": number
    "Ganancia": number
    total: number
}

interface Props {
    cargando: boolean
    totalVendido: number
    gananciaBruta: number
    totalGastos: number
    gastosPendientes: number
    gananciaNeta: number
    ticketPromedio: number
    serie: FilaSerie[]
    resumen: ResumenStats | null
    chartDataBar: FilaCostoGanancia[]
    chartColors: string[]
}

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]

/** Etiqueta corta para el eje X a partir del periodo ISO del backend. */
function etiquetaPeriodo(iso: string): string {
    if (!iso) return ""
    const [anio, mes, dia] = iso.slice(0, 10).split("-").map(Number)
    if (!anio || !mes || !dia) return iso
    // Los cubos mensuales (o el día 1) se muestran como "ene 26".
    if (dia === 1) return `${MESES_CORTOS[mes - 1]} ${String(anio).slice(2)}`
    return `${dia} ${MESES_CORTOS[mes - 1]}`
}

const CERO_COBROS = { efectivo: 0, tarjeta_debito: 0, tarjeta_credito: 0, no_registrado: 0 }

const RUBROS_COBRO: { key: keyof typeof CERO_COBROS; label: string; icon: string }[] = [
    { key: "efectivo", label: "Efectivo", icon: "Banknote" },
    { key: "tarjeta_debito", label: "Débito", icon: "CreditCard" },
    { key: "tarjeta_credito", label: "Crédito", icon: "CreditCard" },
    { key: "no_registrado", label: "No registrado", icon: "CircleQuestionMark" },
]

const EJE_X = {
    tick: { fill: "var(--text-muted)", fontSize: 11 },
    tickLine: false,
    axisLine: false,
    tickMargin: 6,
    minTickGap: 20,
} as const

const EJE_Y = {
    tick: { fill: "var(--text-muted)", fontSize: 11 },
    tickLine: false,
    axisLine: false,
    width: 52,
} as const

const CARD = {
    background: "var(--bg-card)",
    border: "1px solid var(--border-primary)",
    borderRadius: 14,
    padding: 16,
    minWidth: 0,
} as const

const TITULO = {
    margin: "0 0 12px",
    fontSize: "0.92rem",
    fontWeight: 800,
    color: "var(--text-main)",
    display: "flex",
    alignItems: "center",
    gap: 8,
} as const

function KpiCard({
    label,
    value,
    icon,
    color,
    delay,
    nota,
    tono = "normal",
}: {
    label: string
    value: number
    icon: string
    color?: string
    delay: number
    nota?: string
    tono?: "normal" | "positivo" | "negativo"
}) {
    const animado = useCountUp(value, { delay })
    const fondo = tono === "positivo" ? "var(--success-bg)" : tono === "negativo" ? "var(--error-bg)" : "var(--bg-card)"
    const borde = tono === "positivo" ? "var(--success-main)" : tono === "negativo" ? "var(--error-main)" : "var(--border-primary)"
    const colorValor = tono === "positivo" ? "var(--success-text)" : tono === "negativo" ? "var(--error-text)" : "var(--text-main)"
    return (
        <div style={{ background: fondo, border: `1px solid ${borde}`, borderRadius: 14, padding: "13px 15px", minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                <span style={{ fontSize: "0.75rem", fontWeight: 800, letterSpacing: 0.4, textTransform: "uppercase", color: "var(--text-muted)" }}>
                    {label}
                </span>
                <span style={{ display: "inline-flex", color: color ?? "var(--primary-mid)" }}>
                    <Icon name={icon as never} size={16} />
                </span>
            </div>
            <p style={{ margin: 0, fontSize: "1.35rem", fontWeight: 800, lineHeight: 1.1, color: colorValor, fontVariantNumeric: "tabular-nums" }}>
                {fmtMoneda(animado)}
            </p>
            {nota && (
                <p style={{ margin: "5px 0 0", fontSize: "0.75rem", fontWeight: 700, color: tono === "negativo" ? "var(--error-text)" : tono === "positivo" ? "var(--success-text)" : "var(--text-muted)" }}>
                    {nota}
                </p>
            )}
        </div>
    )
}

export default function ResumenReporte({
    cargando,
    totalVendido,
    gananciaBruta,
    totalGastos,
    gastosPendientes,
    gananciaNeta,
    ticketPromedio,
    serie,
    resumen,
    chartDataBar,
    chartColors,
}: Props) {
    const reducido = useMovimientoReducido()
    const animar = !reducido
    const colorVenta = chartColors[0] ?? "rgb(58, 125, 191)"
    const colorGanancia = chartColors[1] ?? "rgb(32, 178, 170)"
    const colorGastos = "rgb(var(--chart-gastos))"

    const costoTotal = Math.max(totalVendido - gananciaBruta, 0)
    const margenBruto = totalVendido > 0 ? (gananciaBruta / totalVendido) * 100 : 0
    const margenNeto = totalVendido > 0 ? (gananciaNeta / totalVendido) * 100 : 0

    const datosSerie = useMemo(
        () => serie.map(f => ({ ...f, etiqueta: etiquetaPeriodo(f.periodo) })),
        [serie]
    )

    const topProductos = useMemo(
        () => [...(resumen?.top_productos ?? [])].sort((a, b) => b.total - a.total).slice(0, 6),
        [resumen]
    )
    const maxTop = Math.max(...topProductos.map(p => p.total), 1)

    const marginal = useMemo(() => chartDataBar.slice(0, 8), [chartDataBar])
    const maxMarginal = Math.max(...marginal.map(p => p.total), 1)

    const cobros = resumen?.cobros_por_metodo ?? CERO_COBROS
    const rubrosActivos = RUBROS_COBRO.filter(r => cobros[r.key] > 0)
    const totalCobrado = rubrosActivos.reduce((s, r) => s + cobros[r.key], 0)
    const propinas = resumen?.propinas ?? 0
    const porTerminal = resumen?.por_terminal ?? []

    const pasosFlujo = [
        { label: "Ventas", value: totalVendido, op: "", color: colorVenta },
        { label: "Costo de productos", value: costoTotal, op: "−", color: "var(--text-muted)" },
        { label: "Ganancia bruta", value: gananciaBruta, op: "=", color: colorGanancia },
        { label: "Gastos pagados", value: totalGastos, op: "−", color: colorGastos },
        { label: "Ganancia neta", value: gananciaNeta, op: "=", color: gananciaNeta >= 0 ? "var(--success-text)" : "var(--error-text)" },
    ]

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* ── KPIs ── */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
                <KpiCard label="Ventas" value={totalVendido} icon="ShoppingCart" color={colorVenta} delay={0} nota={`${resumen?.tickets ?? 0} ticket(s)`} />
                <KpiCard label="Ganancia bruta" value={gananciaBruta} icon="TrendingUp" color={colorGanancia} delay={60} nota={`${margenBruto.toFixed(1)}% margen bruto`} />
                <KpiCard label="Gastos" value={totalGastos} icon="Receipt" color={colorGastos} delay={120} nota={gastosPendientes > 0 ? `Pendientes: ${fmtMoneda(gastosPendientes)}` : "Solo gastos pagados"} />
                <KpiCard
                    label="Ganancia neta"
                    value={gananciaNeta}
                    icon="Wallet"
                    delay={180}
                    nota={`${margenNeto.toFixed(1)}% margen neto`}
                    tono={gananciaNeta >= 0 ? "positivo" : "negativo"}
                />
                <KpiCard label="Ticket promedio" value={ticketPromedio} icon="ReceiptText" delay={240} nota={`${resumen?.unidades ?? 0} unidad(es)`} />
            </div>

            {/* ── Flujo financiero ── */}
            <div className="card" style={{ padding: "14px 16px" }}>
                <p style={{ margin: "0 0 10px", fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--text-muted)" }}>
                    Del ingreso a la utilidad
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 8 }}>
                    {pasosFlujo.map((paso, i) => (
                        <div key={paso.label} style={{ display: "flex", alignItems: "stretch", gap: 8, flex: "1 1 140px", minWidth: 0 }}>
                            {paso.op && (
                                <span style={{ alignSelf: "center", fontSize: "1.05rem", fontWeight: 800, color: "var(--text-muted)", width: 14, textAlign: "center", flexShrink: 0 }}>
                                    {paso.op}
                                </span>
                            )}
                            <div style={{ flex: 1, minWidth: 0, borderRadius: 12, background: `color-mix(in srgb, ${paso.color} 8%, var(--bg-card2))`, padding: "9px 12px", border: `1px solid color-mix(in srgb, ${paso.color} 24%, var(--border-light))` }}>
                                <p style={{ margin: 0, fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.3, color: "var(--text-muted)" }}>
                                    {paso.label}
                                </p>
                                <p style={{ margin: "3px 0 0", fontSize: "0.98rem", fontWeight: 800, color: paso.label === "Ganancia neta" ? paso.color : "var(--text-main)", fontVariantNumeric: "tabular-nums" }}>
                                    {fmtMoneda(paso.value)}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
                {gastosPendientes > 0 && (
                    <p style={{ margin: "10px 0 0", fontSize: "0.75rem", fontWeight: 600, color: "var(--text-muted)" }}>
                        <Icon name="Clock" size={13} /> Hay {fmtMoneda(gastosPendientes)} en gastos pendientes que no se descuentan de la ganancia neta hasta confirmarse.
                    </p>
                )}
            </div>

            {/* ── Evolución: ventas vs gastos vs ganancia ── */}
            <div style={CARD}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <h3 style={{ ...TITULO, marginBottom: 6 }}>
                        <Icon name="ChartLine" size={17} color="var(--primary-mid)" />
                        Evolución del período
                    </h3>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", marginBottom: 6 }}>
                        {[
                            { nombre: "Ventas", color: colorVenta },
                            { nombre: "Ganancia bruta", color: colorGanancia },
                            { nombre: "Gastos", color: colorGastos },
                        ].map(item => (
                            <span key={item.nombre} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.75rem", fontWeight: 700, color: "var(--text-muted)" }}>
                                <span style={{ width: 8, height: 8, borderRadius: 99, background: item.color }} />
                                {item.nombre}
                            </span>
                        ))}
                    </div>
                </div>
                {cargando && datosSerie.length === 0 ? (
                    <p style={{ textAlign: "center", color: "var(--text-muted)", padding: "48px 0", fontSize: "0.82rem" }}>Cargando reporte…</p>
                ) : datosSerie.length === 0 ? (
                    <p style={{ textAlign: "center", color: "var(--text-muted)", padding: "48px 0", fontSize: "0.82rem" }}>Sin movimientos en el período.</p>
                ) : (
                    <ResponsiveContainer width="100%" height={280}>
                        <ComposedChart data={datosSerie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="gradVentasResumen" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={colorVenta} stopOpacity={0.32} />
                                    <stop offset="100%" stopColor={colorVenta} stopOpacity={0.02} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid stroke="var(--border-primary)" strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="etiqueta" {...EJE_X} />
                            <YAxis {...EJE_Y} tickFormatter={formatoEjeMoneda} />
                            <Tooltip
                                cursor={{ fill: "rgba(127, 127, 127, 0.08)" }}
                                content={(props: any) => <TooltipTema {...props} formatter={fmtMoneda} />}
                            />
                            <Area
                                type="monotone"
                                dataKey="ventas"
                                name="Ventas"
                                stroke={colorVenta}
                                strokeWidth={2.2}
                                fill="url(#gradVentasResumen)"
                                dot={false}
                                activeDot={{ r: 4, strokeWidth: 0, fill: colorVenta }}
                                isAnimationActive={animar}
                                animationDuration={900}
                                animationEasing="ease-out"
                            />
                            <Bar
                                dataKey="gastos"
                                name="Gastos"
                                fill={colorGastos}
                                radius={[4, 4, 0, 0]}
                                maxBarSize={22}
                                isAnimationActive={animar}
                                animationDuration={900}
                                animationEasing="ease-out"
                            />
                            <Line
                                type="monotone"
                                dataKey="ganancia"
                                name="Ganancia bruta"
                                stroke={colorGanancia}
                                strokeWidth={2}
                                dot={false}
                                activeDot={{ r: 4, strokeWidth: 0, fill: colorGanancia }}
                                isAnimationActive={animar}
                                animationDuration={900}
                                animationEasing="ease-out"
                            />
                        </ComposedChart>
                    </ResponsiveContainer>
                )}
            </div>

            {/* ── Top productos + Costo vs Ganancia ── */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 16 }}>
                <div style={CARD}>
                    <h3 style={TITULO}>
                        <Icon name="Trophy" size={17} color="var(--primary-mid)" />
                        Top productos por ventas
                    </h3>
                    {topProductos.length === 0 ? (
                        <p style={{ textAlign: "center", color: "var(--text-muted)", margin: "32px 0 16px", fontSize: "0.8rem" }}>Sin ventas de productos en el período.</p>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
                            {topProductos.map((p, i) => (
                                <div key={p.producto} style={{ display: "grid", gridTemplateColumns: "22px minmax(0, 1fr) auto", gap: 9, alignItems: "center" }}>
                                    <span style={{
                                        width: 22, height: 22, borderRadius: 7, display: "inline-flex", alignItems: "center", justifyContent: "center",
                                        fontSize: "0.75rem", fontWeight: 800, background: "var(--bg-card2)", color: "var(--text-muted)",
                                    }}>
                                        {i + 1}
                                    </span>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 3 }}>
                                            <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--text-main)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                                {p.producto}
                                            </span>
                                            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600, whiteSpace: "nowrap" }}>
                                                {p.unidades} u. · {p.num_ventas} venta(s)
                                            </span>
                                        </div>
                                        <div style={{ height: 7, borderRadius: 99, background: "var(--bg-card2)", overflow: "hidden" }}>
                                            <div style={{ height: "100%", width: `${Math.max(4, (p.total / maxTop) * 100)}%`, borderRadius: 99, background: colorVenta }} />
                                        </div>
                                    </div>
                                    <span style={{ fontSize: "0.8rem", fontWeight: 800, color: "var(--text-main)", fontVariantNumeric: "tabular-nums" }}>
                                        {fmtMoneda(p.total)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div style={CARD}>
                    <h3 style={TITULO}>
                        <Icon name="ChartPie" size={17} color="var(--primary-mid)" />
                        Costo vs ganancia bruta
                    </h3>
                    {totalVendido <= 0 ? (
                        <p style={{ textAlign: "center", color: "var(--text-muted)", margin: "32px 0 16px", fontSize: "0.8rem" }}>Sin ventas en el período.</p>
                    ) : (
                        <>
                            <div style={{ display: "flex", height: 16, borderRadius: 99, overflow: "hidden", background: "var(--bg-card2)", marginBottom: 14 }}>
                                <div style={{ width: `${Math.max(0, Math.min(100, (costoTotal / totalVendido) * 100))}%`, background: colorVenta }} title="Costo de productos" />
                                <div style={{ flex: 1, background: colorGanancia }} title="Ganancia bruta" />
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: "0.8rem" }}>
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 7, color: "var(--text-muted)", fontWeight: 700 }}>
                                        <span style={{ width: 9, height: 9, borderRadius: 99, background: colorVenta }} /> Costo de productos
                                    </span>
                                    <strong style={{ color: "var(--text-main)", fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(costoTotal)}</strong>
                                </div>
                                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: "0.8rem" }}>
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 7, color: "var(--text-muted)", fontWeight: 700 }}>
                                        <span style={{ width: 9, height: 9, borderRadius: 99, background: colorGanancia }} /> Ganancia bruta
                                    </span>
                                    <strong style={{ color: "var(--text-main)", fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(gananciaBruta)}</strong>
                                </div>
                            </div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--border-light)" }}>
                                <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-muted)" }}>Margen bruto</span>
                                <span style={{ fontSize: "0.95rem", fontWeight: 800, color: gananciaBruta >= 0 ? "var(--success-text)" : "var(--error-text)" }}>
                                    {margenBruto.toFixed(1)}%
                                </span>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* ── Contribución marginal + Cobros ── */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 16 }}>
                <div style={CARD}>
                    <h3 style={TITULO}>
                        <Icon name="ChartBarStacked" size={17} color="var(--primary-mid)" />
                        Contribución marginal por producto
                    </h3>
                    {marginal.length === 0 ? (
                        <p style={{ textAlign: "center", color: "var(--text-muted)", margin: "32px 0 16px", fontSize: "0.8rem" }}>No hay datos suficientes.</p>
                    ) : (
                        <>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", marginBottom: 10 }}>
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.75rem", fontWeight: 700, color: "var(--text-muted)" }}>
                                    <span style={{ width: 8, height: 8, borderRadius: 99, background: colorVenta }} /> Costo de lotes
                                </span>
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.75rem", fontWeight: 700, color: "var(--text-muted)" }}>
                                    <span style={{ width: 8, height: 8, borderRadius: 99, background: colorGanancia }} /> Ganancia
                                </span>
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                                {marginal.map(p => {
                                    const costo = Math.max(p["Costo Lotes"], 0)
                                    const ganancia = Math.max(p["Ganancia"], 0)
                                    const anchoCosto = (costo / maxMarginal) * 100
                                    const anchoGanancia = (ganancia / maxMarginal) * 100
                                    return (
                                        <div key={p.name} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 8, alignItems: "center" }}>
                                            <div style={{ minWidth: 0 }}>
                                                <span style={{ display: "block", fontSize: "0.76rem", fontWeight: 700, color: "var(--text-main)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: 3 }}>
                                                    {p.name}
                                                </span>
                                                <div style={{ display: "flex", height: 7, borderRadius: 99, background: "var(--bg-card2)", overflow: "hidden" }}>
                                                    <div style={{ width: `${anchoCosto}%`, background: colorVenta }} />
                                                    <div style={{ width: `${anchoGanancia}%`, background: colorGanancia }} />
                                                </div>
                                            </div>
                                            <span style={{ fontSize: "0.76rem", fontWeight: 800, color: "var(--text-main)", fontVariantNumeric: "tabular-nums" }}>
                                                {fmtMoneda(p.total)}
                                            </span>
                                        </div>
                                    )
                                })}
                            </div>
                            {chartDataBar.length > marginal.length && (
                                <p style={{ margin: "10px 0 0", fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600 }}>
                                    Mostrando los {marginal.length} productos con más ventas de {chartDataBar.length}.
                                </p>
                            )}
                        </>
                    )}
                </div>

                <div style={CARD}>
                    <h3 style={TITULO}>
                        <Icon name="Landmark" size={17} color="var(--primary-mid)" />
                        Cobros del período
                    </h3>
                    {rubrosActivos.length === 0 && propinas <= 0 && porTerminal.length === 0 ? (
                        <p style={{ textAlign: "center", color: "var(--text-muted)", margin: "32px 0 16px", fontSize: "0.8rem" }}>Sin cobros registrados en el período.</p>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {rubrosActivos.length > 0 && (
                                <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                                    {rubrosActivos.map(r => {
                                        const monto = cobros[r.key]
                                        const pct = totalCobrado > 0 ? (monto / totalCobrado) * 100 : 0
                                        return (
                                            <div key={r.key} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: 8 }}>
                                                <div style={{ minWidth: 0 }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 3 }}>
                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.76rem", fontWeight: 700, color: "var(--text-main)" }}>
                                                            <Icon name={r.icon as never} size={13} color="var(--primary-alter)" />
                                                            {r.label}
                                                        </span>
                                                        <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 700 }}>{pct.toFixed(0)}%</span>
                                                    </div>
                                                    <div style={{ height: 6, borderRadius: 99, background: "var(--bg-card2)", overflow: "hidden" }}>
                                                        <div style={{ height: "100%", width: `${Math.max(3, pct)}%`, background: colorVenta, borderRadius: 99 }} />
                                                    </div>
                                                </div>
                                                <span style={{ fontSize: "0.78rem", fontWeight: 800, color: "var(--text-main)", fontVariantNumeric: "tabular-nums" }}>
                                                    {fmtMoneda(monto)}
                                                </span>
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                            {propinas > 0 && (
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.78rem", paddingTop: 8, borderTop: "1px solid var(--border-light)" }}>
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700, color: "var(--text-muted)" }}>
                                        <Icon name="HandCoins" size={14} color="var(--primary-alter)" /> Propinas
                                    </span>
                                    <strong style={{ color: "var(--text-main)" }}>{fmtMoneda(propinas)}</strong>
                                </div>
                            )}
                            {porTerminal.length > 0 && (
                                <div style={{ paddingTop: 8, borderTop: "1px solid var(--border-light)", display: "flex", flexDirection: "column", gap: 6 }}>
                                    <span style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--text-muted)" }}>
                                        Terminales
                                    </span>
                                    {porTerminal.map(t => (
                                        <div key={t.nombre} style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: "0.75rem" }}>
                                            <span style={{ fontWeight: 700, color: "var(--text-main)" }}>{t.nombre}</span>
                                            <span style={{ color: "var(--text-muted)", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
                                                {fmtMoneda(t.cobrado)} · comisión {fmtMoneda(t.comision)} · depósito <strong style={{ color: "var(--text-main)" }}>{fmtMoneda(t.cobrado - t.comision)}</strong>
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
