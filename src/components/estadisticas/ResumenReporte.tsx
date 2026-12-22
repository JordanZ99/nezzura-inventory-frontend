"use client"
// ==============================================================================
// src/components/estadisticas/ResumenReporte.tsx
// Pestaña "Resumen": un vistazo para responder 4 preguntas —¿cuánto vendí?,
// ¿cuánto gané?, ¿en qué se fue el dinero?, ¿qué hago ahora?—.
//
// Arriba del pliegue: 4 KPIs (Ventas, Ganancia bruta, Gastos, Ganancia neta),
// la ecuación del resultado en una línea y la gráfica de evolución. El
// Análisis Inteligente se asoma como una cinta de un hallazgo clave.
// Lo operativo (Top productos y Cobros) vive en "Más detalle del período" y
// se eliminó "Costo vs ganancia" (repetía KPI + flujo y su barra siempre
// sumaba 100 %). Un número, un lugar.
// ==============================================================================

import { useMemo, useState, type ReactNode } from "react"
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
import type { RangoFechas } from "@/lib/api"
import Icon from "@/components/ui/Icon"
import SlidingPills from "@/components/ui/SlidingPills"
import { fmtMoneda } from "@/lib/formato"
import { useCountUp } from "@/hooks/useCountUp"
import { useChartColors } from "@/hooks/useChartColors"
import { useAnalisisInteligente } from "@/hooks/useAnalisisInteligente"
import { obtenerModo } from "@/lib/local/modo"
import {
    TooltipTema,
    formatoEjeMoneda,
    useMovimientoReducido,
} from "./GraficaTema"
import InfoTip from "./InfoTip"
import PanelAnalisisInteligente from "./PanelAnalisisInteligente"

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
    /** Período elegido: el análisis inteligente se calcula sobre el mismo. */
    rango: RangoFechas
    todo: boolean
    /** Enlace real para revisar los gastos pendientes en su pestaña. */
    onVerGastosPendientes?: () => void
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
    border: "1px solid var(--border-light)",
    borderRadius: 14,
    padding: 16,
    minWidth: 0,
} as const

function KpiCard({
    label,
    value,
    icon,
    color,
    delay,
    nota,
    tono = "normal",
    ayuda,
    hero = false,
}: {
    label: string
    value: number
    icon: string
    color?: string
    delay: number
    nota?: ReactNode
    tono?: "normal" | "positivo" | "negativo"
    ayuda?: string
    /** Métrica protagonista en móvil (va primero y a ancho completo). */
    hero?: boolean
}) {
    const animado = useCountUp(value, { delay })
    const claseTono = tono === "positivo" ? " est-kpi--positivo" : tono === "negativo" ? " est-kpi--negativo" : ""
    const claseValor = tono === "positivo" ? " est-kpi-valor--positivo" : tono === "negativo" ? " est-kpi-valor--negativo" : ""
    return (
        <div className={`est-kpi${claseTono}${hero ? " est-kpi--hero" : ""}`}>
            <div className="est-kpi-cab">
                <span className="est-kpi-label">
                    {label}
                    {ayuda && <InfoTip texto={ayuda} etiqueta={label} />}
                </span>
                <span className="est-kpi-icono" style={{ color: color ?? "var(--primary-mid)" }}>
                    <Icon name={icon as never} size={16} />
                </span>
            </div>
            <p className={`est-kpi-valor${claseValor}`}>
                {fmtMoneda(animado)}
            </p>
            {nota && (
                <p className={`est-kpi-nota${tono !== "normal" ? " est-kpi-nota--" + tono : ""}`}>
                    {nota}
                </p>
            )}
        </div>
    )
}

/** Icono y color para la cinta del hallazgo clave según su severidad. */
const TONO_CINTA: Record<string, { icono: string; color: string }> = {
    rojo: { icono: "TriangleAlert", color: "var(--error-main)" },
    amarillo: { icono: "CircleAlert", color: "var(--warning-main)" },
    verde: { icono: "CircleCheck", color: "var(--success-main)" },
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
    rango,
    todo,
    onVerGastosPendientes,
}: Props) {
    const reducido = useMovimientoReducido()
    const animar = !reducido
    const chartColors = useChartColors()
    const colorVenta = chartColors[0] ?? "rgb(58, 125, 191)"
    const colorGanancia = chartColors[1] ?? "rgb(32, 178, 170)"
    const colorGastos = "rgb(var(--chart-gastos))"
    const [ranking, setRanking] = useState<"ventas" | "ganancia">("ventas")

    const costoTotal = Math.max(totalVendido - gananciaBruta, 0)
    const margenBruto = totalVendido > 0 ? (gananciaBruta / totalVendido) * 100 : 0
    const margenNeto = totalVendido > 0 ? (gananciaNeta / totalVendido) * 100 : 0
    const tickets = resumen?.tickets ?? 0

    // Análisis Inteligente: bajo demanda y dentro del Resumen (no empuja las
    // pestañas). En modo local se oculta: exige la serie histórica de la nube.
    const esLocal = obtenerModo() === "local"
    const analisis = useAnalisisInteligente({ desde: rango.desde, hasta: rango.hasta, todo })
    const clave = useMemo(() => {
        if (!analisis.datos || analisis.datos.hallazgos.length === 0) return null
        const orden: Record<string, number> = { rojo: 0, amarillo: 1, verde: 2 }
        return [...analisis.datos.hallazgos].sort((a, b) => (orden[a.severidad] ?? 3) - (orden[b.severidad] ?? 3))[0]
    }, [analisis.datos])

    const datosSerie = useMemo(
        () => serie.map(f => ({ ...f, etiqueta: etiquetaPeriodo(f.periodo) })),
        [serie]
    )

    // Top productos: un solo ranking con dos métricas conmutables (ventas o
    // ganancia aportada). Antes eran dos bloques casi iguales.
    const topProductos = useMemo(() => {
        const lista = [...(resumen?.top_productos ?? [])]
        lista.sort((a, b) => (ranking === "ganancia" ? b.ganancia - a.ganancia : b.total - a.total))
        return lista.slice(0, 6)
    }, [resumen, ranking])
    const valorRanking = (p: { total: number; ganancia: number }) => (ranking === "ganancia" ? p.ganancia : p.total)
    const maxTop = Math.max(...topProductos.map(valorRanking), 1)

    const cobros = resumen?.cobros_por_metodo ?? CERO_COBROS
    const rubrosActivos = RUBROS_COBRO.filter(r => cobros[r.key] > 0)
    const totalCobrado = rubrosActivos.reduce((s, r) => s + cobros[r.key], 0)
    const propinas = resumen?.propinas ?? 0
    const porTerminal = resumen?.por_terminal ?? []

    // La ecuación se muestra arriba en escritorio; en móvil vive plegada en
    // "Más detalle" para no repetir los mismos números en el primer vistazo.
    const contenidoEcuacion = (
        <>
            <p style={{ margin: 0, fontSize: "0.82rem", lineHeight: 1.6, color: "var(--text-muted)", fontWeight: 600 }}>
                <strong style={{ color: "var(--text-main)" }}>{fmtMoneda(totalVendido)}</strong> en ventas −{" "}
                <strong style={{ color: "var(--text-main)" }}>{fmtMoneda(costoTotal)}</strong> de costo de lotes ={" "}
                <strong style={{ color: "var(--text-main)" }}>{fmtMoneda(gananciaBruta)}</strong> de ganancia bruta −{" "}
                <strong style={{ color: "var(--text-main)" }}>{fmtMoneda(totalGastos)}</strong> de gastos ={" "}
                <strong style={{ color: gananciaNeta >= 0 ? "var(--success-text)" : "var(--error-text)" }}>{fmtMoneda(gananciaNeta)}</strong> de ganancia neta.
            </p>
            <InfoTip
                etiqueta="Cómo leer la ecuación"
                texto="Costo de lotes es lo que pagaste por los productos vendidos (PEPS), no incluye gastos del negocio. Ganancia neta es lo que queda después de los gastos pagados."
            />
        </>
    )

    return (
        <div
            className="est-resumen"
            aria-busy={cargando}
            style={{ display: "flex", flexDirection: "column", gap: 16, opacity: cargando ? 0.6 : 1, transition: "opacity 0.15s" }}
        >
            {/* ── 4 KPIs: las preguntas del dueño ── */}
            <div className="est-kpis">
                <KpiCard
                    label="Ventas"
                    value={totalVendido}
                    icon="ShoppingCart"
                    color={colorVenta}
                    delay={0}
                    nota={`${tickets} ticket(s) · ticket promedio ${fmtMoneda(ticketPromedio)}`}
                    ayuda="Total cobrado en el período, sin contar tickets anulados."
                />
                <KpiCard
                    label="Ganancia bruta"
                    value={gananciaBruta}
                    icon="TrendingUp"
                    color={colorGanancia}
                    delay={70}
                    nota={`${margenBruto.toFixed(1)}% de margen bruto`}
                    ayuda="Ventas menos el costo de los lotes vendidos (PEPS). Todavía no descuenta los gastos del negocio."
                />
                <KpiCard
                    label="Gastos"
                    value={totalGastos}
                    icon="Receipt"
                    color={colorGastos}
                    delay={140}
                    nota={gastosPendientes > 0 ? (
                        <>
                            Pendientes: {fmtMoneda(gastosPendientes)}
                            {onVerGastosPendientes && (
                                <>
                                    {" · "}
                                    <button type="button" className="est-link-btn" onClick={onVerGastosPendientes}>
                                        Ver pendientes
                                    </button>
                                </>
                            )}
                        </>
                    ) : "Solo gastos pagados"}
                    ayuda="Gastos ya pagados en el período. Los pendientes no se descuentan de la ganancia hasta confirmarse."
                />
                <KpiCard
                    label="Ganancia neta"
                    value={gananciaNeta}
                    icon="Wallet"
                    delay={210}
                    nota={`${margenNeto.toFixed(1)}% de margen neto`}
                    tono={gananciaNeta >= 0 ? "positivo" : "negativo"}
                    ayuda="Ganancia bruta menos los gastos pagados. Es lo que realmente te queda del período."
                    hero
                />
            </div>

            {/* ── La cadena financiera en una línea (en móvil, dentro de "Más detalle") ── */}
            <div className="est-ecuacion est-ecuacion--escritorio">
                {contenidoEcuacion}
            </div>

            {/* ── Análisis Inteligente: cinta de 1 hallazgo o panel bajo demanda ── */}
            {!esLocal && (
                <div className="est-analisis-bloque">
                    {!analisis.abierto && (
                        <div className="est-analisis-cinta">
                            {analisis.error ? (
                                <>
                                    <Icon name="TriangleAlert" size={16} color="var(--error-main)" />
                                    <p>No pudimos generar el análisis de este período.</p>
                                    <button type="button" className="est-link-btn" onClick={analisis.generar}>
                                        Reintentar
                                    </button>
                                </>
                            ) : analisis.datos ? (
                                <>
                                    {clave ? (
                                        <>
                                            <Icon
                                                name={(TONO_CINTA[clave.severidad]?.icono ?? "CircleAlert") as never}
                                                size={16}
                                                color={TONO_CINTA[clave.severidad]?.color ?? "var(--warning-main)"}
                                            />
                                            <p><strong>{clave.titulo}</strong> — {clave.detalle}</p>
                                        </>
                                    ) : (
                                        <>
                                            <Icon name="CircleCheck" size={16} color="var(--success-main)" />
                                            <p>
                                                {analisis.datos.cold_start
                                                    ? "Aún hay pocos datos para analizar este período."
                                                    : "Todo en orden: no hay alertas para este período."}
                                            </p>
                                        </>
                                    )}
                                    <button type="button" className="est-link-btn" onClick={analisis.mostrar}>
                                        Ver análisis completo
                                    </button>
                                </>
                            ) : (
                                <>
                                    <Icon name="Sparkles" size={16} color="var(--primary-mid)" />
                                    <p>¿Qué conviene revisar? Analiza ventas, stock y gastos de este período.</p>
                                    <button type="button" className="est-link-btn" onClick={analisis.generar}>
                                        Analizar período
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                    {analisis.abierto && (
                        <PanelAnalisisInteligente
                            datos={analisis.datos}
                            cargando={analisis.cargando}
                            error={analisis.error}
                            onCerrar={analisis.ocultar}
                            onReintentar={analisis.generar}
                        />
                    )}
                </div>
            )}

            {/* ── Evolución: gráfica protagonista ── */}
            <div className="est-resumen-evolucion" style={CARD}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
                    <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 800, color: "var(--text-main)", display: "flex", alignItems: "center", gap: 8 }}>
                        <Icon name="ChartLine" size={17} color="var(--primary-mid)" />
                        Evolución del período
                        <InfoTip
                            etiqueta="Evolución del período"
                            texto="Ventas: lo cobrado en cada día/semana/mes. Ganancia bruta: ventas menos el costo de los lotes vendidos. Gastos: solo los pagados."
                        />
                    </h3>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px" }}>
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
                {datosSerie.length === 0 ? (
                    <p style={{ textAlign: "center", color: "var(--text-muted)", padding: "48px 0", fontSize: "0.85rem", margin: 0 }}>
                        {cargando ? "Cargando reporte…" : "Sin movimientos en el período."}
                    </p>
                ) : (
                    <ResponsiveContainer width="100%" height={300}>
                        <ComposedChart data={datosSerie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} accessibilityLayer>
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

            {/* ── Detalle secundario: plegado por defecto ── */}
            <details className="est-detalle">
                <summary>
                    <span>Más detalle del período</span>
                    <span className="est-detalle-sub">Top productos, cobros y cómo se arma el resultado</span>
                </summary>
                <div>
                    {/* Solo visible en móvil: la ecuación no repite cifras en el primer vistazo */}
                    <div className="est-ecuacion est-ecuacion--movil">
                        {contenidoEcuacion}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 16 }}>
                    {/* Top productos: absorbe "Contribución marginal" como ranking alterno */}
                    <div style={CARD}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                            <h3 style={{ margin: 0, fontSize: "0.92rem", fontWeight: 800, color: "var(--text-main)", display: "flex", alignItems: "center", gap: 8 }}>
                                <Icon name="Trophy" size={17} color="var(--primary-mid)" />
                                Top productos
                            </h3>
                            <SlidingPills
                                items={[
                                    { value: "ventas", label: "Más vendidos" },
                                    { value: "ganancia", label: "Mayor ganancia" },
                                ]}
                                value={ranking}
                                onChange={v => setRanking(v as "ventas" | "ganancia")}
                                ariaLabel="Métrica del ranking de productos"
                                activeBackground="var(--primary-mid)"
                                radius={9}
                                padding="5px 10px"
                                gap={4}
                                fontSize="0.75rem"
                            />
                        </div>
                        {topProductos.length === 0 ? (
                            <p style={{ textAlign: "center", color: "var(--text-muted)", margin: "28px 0 12px", fontSize: "0.82rem" }}>
                                Sin ventas de productos en el período.
                            </p>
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
                                                <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--text-main)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                                    {p.producto}
                                                </span>
                                                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600, whiteSpace: "nowrap" }}>
                                                    {p.unidades} u. · {ranking === "ganancia" ? "ganancia" : `${p.num_ventas} venta(s)`}
                                                </span>
                                            </div>
                                            <div style={{ height: 7, borderRadius: 99, background: "var(--bg-card2)", overflow: "hidden" }}>
                                                <div style={{ height: "100%", width: `${Math.max(4, (valorRanking(p) / maxTop) * 100)}%`, borderRadius: 99, background: ranking === "ganancia" ? colorGanancia : colorVenta }} />
                                            </div>
                                        </div>
                                        <span style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--text-main)", fontVariantNumeric: "tabular-nums" }}>
                                            {fmtMoneda(valorRanking(p))}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Cobros: métodos, propinas y terminales en tabla legible */}
                    <div style={CARD}>
                        <h3 style={{ margin: "0 0 12px", fontSize: "0.92rem", fontWeight: 800, color: "var(--text-main)", display: "flex", alignItems: "center", gap: 8 }}>
                            <Icon name="Landmark" size={17} color="var(--primary-mid)" />
                            Cobros del período
                        </h3>
                        {rubrosActivos.length === 0 && propinas <= 0 && porTerminal.length === 0 ? (
                            <p style={{ textAlign: "center", color: "var(--text-muted)", margin: "28px 0 12px", fontSize: "0.82rem" }}>
                                Sin cobros registrados en el período.
                            </p>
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
                                                            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.8rem", fontWeight: 700, color: "var(--text-main)" }}>
                                                                <Icon name={r.icon as never} size={13} color="var(--primary-alter)" />
                                                                {r.label}
                                                            </span>
                                                            <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 700 }}>{pct.toFixed(0)}%</span>
                                                        </div>
                                                        <div style={{ height: 6, borderRadius: 99, background: "var(--bg-card2)", overflow: "hidden" }}>
                                                            <div style={{ height: "100%", width: `${Math.max(3, pct)}%`, background: colorVenta, borderRadius: 99 }} />
                                                        </div>
                                                    </div>
                                                    <span style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--text-main)", fontVariantNumeric: "tabular-nums" }}>
                                                        {fmtMoneda(monto)}
                                                    </span>
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                                {propinas > 0 && (
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem", paddingTop: 8, borderTop: "1px solid var(--border-light)" }}>
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700, color: "var(--text-muted)" }}>
                                            <Icon name="HandCoins" size={14} color="var(--primary-alter)" /> Propinas
                                        </span>
                                        <strong style={{ color: "var(--text-main)" }}>{fmtMoneda(propinas)}</strong>
                                    </div>
                                )}
                                {porTerminal.length > 0 && (
                                    <div style={{ paddingTop: 8, borderTop: "1px solid var(--border-light)" }}>
                                        <p style={{ margin: "0 0 6px", fontSize: "0.75rem", fontWeight: 800, color: "var(--text-muted)" }}>
                                            Por terminal
                                        </p>
                                        <div style={{ overflowX: "auto" }}>
                                            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.78rem", minWidth: 260 }}>
                                                <thead>
                                                    <tr style={{ color: "var(--text-muted)" }}>
                                                        {["Terminal", "Cobrado", "Comisión", "Depósito"].map((h, i) => (
                                                            <th key={h} style={{ textAlign: i === 0 ? "left" : "right", padding: "4px 6px", fontSize: "0.75rem", fontWeight: 700 }}>{h}</th>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {porTerminal.map(t => (
                                                        <tr key={t.nombre} style={{ borderTop: "1px solid var(--border-light)" }}>
                                                            <td style={{ padding: "5px 6px", fontWeight: 700, color: "var(--text-main)" }}>{t.nombre}</td>
                                                            <td style={{ padding: "5px 6px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(t.cobrado)}</td>
                                                            <td style={{ padding: "5px 6px", textAlign: "right", color: "var(--text-muted)", fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(t.comision)}</td>
                                                            <td style={{ padding: "5px 6px", textAlign: "right", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(t.cobrado - t.comision)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    </div>
                </div>
            </details>
        </div>
    )
}
