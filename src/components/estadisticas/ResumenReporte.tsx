"use client"
// ==============================================================================
// src/components/estadisticas/ResumenReporte.tsx
// Pestaña "Resumen": un vistazo para responder 3 preguntas —¿cuánto vendí?,
// ¿cuánto gané?, ¿en qué se fue el dinero?—.
//
// Escritorio: 4 KPIs (Ventas, Ganancia bruta, Gastos, Ganancia neta), la
// gráfica de evolución y "Más detalle del período" plegado (Top productos,
// Ventas por categoría y Cobros). Móvil (≤767px): la Ganancia neta es la
// única tarjeta KPI (con comparativa vs período anterior, tickets/promedio
// y aviso de gastos pendientes) y las tarjetas operativas se promueven a la
// par de la gráfica. El desglose del resultado se abre en un modal al
// pulsar/tocar la Ganancia neta. Un número, un lugar.
//
// Cada tarjeta operativa usa una gráfica distinta para no apilar listas de
// barras horizontales idénticas: ranking con barras (Top productos), dona
// (Ventas por categoría) y barra apilada del mix de pago (Cobros). Cobros es
// la menos prioritaria del Resumen, así que va siempre al final.
// ==============================================================================

import { useEffect, useMemo, useState, type ReactNode } from "react"
import {
    Area,
    Bar,
    CartesianGrid,
    Cell,
    ComposedChart,
    Line,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts"
import type { FilaSerie, ResumenStats, StatsCategoria, StatsProducto } from "@/types"
import Icon from "@/components/ui/Icon"
import SlidingPills from "@/components/ui/SlidingPills"
import { Modal } from "@/components/ui/Modal"
import { fmtMoneda } from "@/lib/formato"
import { useCountUp } from "@/hooks/useCountUp"
import { useChartColors } from "@/hooks/useChartColors"
import {
    TooltipTema,
    formatoEjeMoneda,
    useMovimientoReducido,
} from "./GraficaTema"
import InfoTip from "./InfoTip"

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

const CERO_COBROS = { efectivo: 0, tarjeta_debito: 0, tarjeta_credito: 0, puntos: 0, no_registrado: 0 }
type RubroCobro = keyof typeof CERO_COBROS

const RUBROS_COBRO: { key: RubroCobro; label: string }[] = [
    { key: "efectivo", label: "Efectivo" },
    { key: "tarjeta_debito", label: "Débito" },
    { key: "tarjeta_credito", label: "Crédito" },
    { key: "puntos", label: "Puntos" },
    { key: "no_registrado", label: "No registrado" },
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

/**
 * Layout móvil del Resumen en el MISMO corte que su CSS (@media max-width:
 * 767px de globals.css): si el breakpoint no coincide, la tarjeta hero se
 * renderizaría con las reglas de escritorio en pantallas intermedias.
 * ResumenReporte se carga con ssr:false, así que leer matchMedia al iniciar
 * no rompe la hidratación y evita un parpadeo del layout de escritorio.
 */
function useLayoutMovil(): boolean {
    const consulta = "(max-width: 767px)"
    const [movil, setMovil] = useState(() =>
        typeof window !== "undefined" && window.matchMedia(consulta).matches
    )
    useEffect(() => {
        const mq = window.matchMedia(consulta)
        setMovil(mq.matches)
        const handler = (e: MediaQueryListEvent) => setMovil(e.matches)
        mq.addEventListener("change", handler)
        return () => mq.removeEventListener("change", handler)
    }, [])
    return movil
}

function KpiCard({
    label,
    value,
    icon,
    delay,
    nota,
    tono = "normal",
    ayuda,
    hero = false,
    onClick,
    pista,
    extra,
}: {
    label: string
    value: number
    icon: string
    delay: number
    nota?: ReactNode
    tono?: "normal" | "positivo" | "negativo"
    ayuda?: string
    /** Métrica protagonista en móvil (va primero y a ancho completo). */
    hero?: boolean
    /** Si se pasa, la tarjeta entera es un botón que abre un diálogo. */
    onClick?: () => void
    /** Texto de affordance al pie (p. ej. «Ver desglose»). */
    pista?: string
    /** Chips bajo la nota (comparativa, pendientes): solo se usan en móvil. */
    extra?: ReactNode
}) {
    const animado = useCountUp(value, { delay })
    // Tarjetas neutrales: el color solo indica el signo de la cifra (Ganancia
    // neta en verde/rojo), no decora fondo, borde ni nota.
    const claseValor = tono === "positivo" ? " est-kpi-valor--positivo" : tono === "negativo" ? " est-kpi-valor--negativo" : ""
    const clases = `est-kpi${hero ? " est-kpi--hero" : ""}${onClick ? " est-kpi--accion" : ""}`

    // Todo con spans: el mismo contenido sirve dentro de <div> o de <button>
    // (un <button> no puede contener <div>/<p> válidamente).
    const contenido = (
        <>
            <span className="est-kpi-cab">
                <span className="est-kpi-label">
                    {label}
                    {ayuda && <InfoTip texto={ayuda} etiqueta={label} />}
                </span>
                <span className="est-kpi-icono">
                    <Icon name={icon as never} size={16} />
                </span>
            </span>
            <span className={`est-kpi-valor${claseValor}`}>
                {fmtMoneda(animado)}
            </span>
            {nota && (
                <span className="est-kpi-nota">
                    {nota}
                </span>
            )}
            {extra && (
                <span className="est-kpi-extra">
                    {extra}
                </span>
            )}
            {pista && (
                <span className="est-kpi-pista">
                    {pista} <Icon name="ChevronRight" size={13} />
                </span>
            )}
        </>
    )

    if (onClick) {
        return (
            <button
                type="button"
                className={clases}
                onClick={onClick}
                aria-haspopup="dialog"
                aria-label={`${label}: ${fmtMoneda(value)}. ${pista ?? "Ver detalle"}`}
            >
                {contenido}
            </button>
        )
    }

    return <div className={clases}>{contenido}</div>
}

/**
 * Tarjeta "Top productos": un solo ranking con dos métricas conmutables
 * (ventas o ganancia aportada). Se usa en el acordeón de escritorio y como
 * tarjeta promovida en móvil.
 */
function TarjetaTopProductos({
    productos,
    ranking,
    onRanking,
    colorVenta,
    colorGanancia,
}: {
    productos: StatsProducto[]
    ranking: "ventas" | "ganancia"
    onRanking: (v: "ventas" | "ganancia") => void
    colorVenta: string
    colorGanancia: string
}) {
    const valorRanking = (p: { total: number; ganancia: number }) => (ranking === "ganancia" ? p.ganancia : p.total)
    const maxTop = Math.max(...productos.map(valorRanking), 1)

    return (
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
                    onChange={v => onRanking(v as "ventas" | "ganancia")}
                    ariaLabel="Métrica del ranking de productos"
                    activeBackground="var(--primary-mid)"
                    activeColor="var(--on-primary)"
                    radius={9}
                    padding="5px 10px"
                    gap={4}
                    fontSize="0.75rem"
                />
            </div>
            {productos.length === 0 ? (
                <p style={{ textAlign: "center", color: "var(--text-muted)", margin: "28px 0 12px", fontSize: "0.82rem" }}>
                    Sin ventas de productos en el período.
                </p>
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
                    {productos.map((p, i) => (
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
    )
}

/** Tabla de depósitos por terminal (cobrado, comisión y depósito esperado). */
function TablaTerminales({ porTerminal }: { porTerminal: ResumenStats["por_terminal"] }) {
    return (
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
    )
}

/**
 * Tarjeta "Cobros del período": barra apilada del mix de pago + leyenda con
 * porcentaje y monto, propinas y terminales. Es la tarjeta menos prioritaria
 * del Resumen (el detalle operativo del cobro, no una pregunta de resultado),
 * así que se coloca al final. `compacta` (móvil) pliega los terminales tras
 * un desplegable para no alargar la tarjeta.
 */
function TarjetaCobros({
    cobros,
    propinas,
    porTerminal,
    compacta,
    colores,
}: {
    cobros: ResumenStats["cobros_por_metodo"]
    propinas: number
    porTerminal: ResumenStats["por_terminal"]
    compacta?: boolean
    /** Paleta para los segmentos de la barra apilada. */
    colores: string[]
}) {
    const rubrosActivos = RUBROS_COBRO.filter(r => cobros[r.key] > 0)
    const totalCobrado = rubrosActivos.reduce((s, r) => s + cobros[r.key], 0)
    const colorRubro = (key: RubroCobro) => {
        const i = RUBROS_COBRO.findIndex(r => r.key === key)
        return colores[Math.max(i, 0) % colores.length] ?? "var(--primary-mid)"
    }
    const pctDe = (key: RubroCobro) => (totalCobrado > 0 ? (cobros[key] / totalCobrado) * 100 : 0)

    return (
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
                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                            <div
                                className="est-cobro-stack"
                                role="img"
                                aria-label={`Distribución por método: ${rubrosActivos.map(r => `${r.label} ${pctDe(r.key).toFixed(0)}%`).join(", ")}`}
                            >
                                {rubrosActivos.map(r => (
                                    <span
                                        key={r.key}
                                        title={`${r.label}: ${fmtMoneda(cobros[r.key])}`}
                                        style={{ width: `${pctDe(r.key)}%`, background: colorRubro(r.key) }}
                                    />
                                ))}
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                {rubrosActivos.map(r => (
                                    <div key={r.key} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto auto", gap: 10, alignItems: "center" }}>
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.8rem", fontWeight: 700, color: "var(--text-main)", minWidth: 0 }}>
                                            <span style={{ width: 8, height: 8, borderRadius: 99, background: colorRubro(r.key), flexShrink: 0 }} />
                                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}</span>
                                        </span>
                                        <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-muted)" }}>{pctDe(r.key).toFixed(0)}%</span>
                                        <span style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--text-main)", fontVariantNumeric: "tabular-nums", textAlign: "right" }}>
                                            {fmtMoneda(cobros[r.key])}
                                        </span>
                                    </div>
                                ))}
                            </div>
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
                    {porTerminal.length > 0 && (compacta ? (
                        <details className="est-cobros-terminales" style={{ paddingTop: 8, borderTop: "1px solid var(--border-light)" }}>
                            <summary>Por terminal ({porTerminal.length})</summary>
                            <div style={{ overflowX: "auto" }}>
                                <TablaTerminales porTerminal={porTerminal} />
                            </div>
                        </details>
                    ) : (
                        <div style={{ paddingTop: 8, borderTop: "1px solid var(--border-light)" }}>
                            <p style={{ margin: "0 0 6px", fontSize: "0.75rem", fontWeight: 800, color: "var(--text-muted)" }}>
                                Por terminal
                            </p>
                            <div style={{ overflowX: "auto" }}>
                                <TablaTerminales porTerminal={porTerminal} />
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

/** Tooltip de la dona de categorías: monto, participación y detalle de ventas. */
function TooltipDona({ active, payload, total }: { active?: boolean; payload?: any[]; total: number }) {
    if (!active || !payload || payload.length === 0) return null
    const d = payload[0]?.payload
    if (!d) return null
    const pct = total > 0 ? (d.total / total) * 100 : 0
    return (
        <div style={{
            background: "var(--bg-card2)",
            border: "1px solid var(--border-primary)",
            borderRadius: 10,
            padding: "8px 10px",
            boxShadow: "var(--card-shadow)",
            fontSize: "0.75rem",
            color: "var(--text-main)",
            maxWidth: 240,
        }}>
            <p style={{ margin: "0 0 4px", fontWeight: 800, wordBreak: "break-word" }}>{d.categoria}</p>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: 99, background: d.fill, flexShrink: 0 }} />
                <strong style={{ fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(d.total)}</strong>
                <span style={{ color: "var(--text-muted)", fontWeight: 700 }}>{pct.toFixed(1)}%</span>
            </div>
            {/* "Otras" agrupa varias categorías: sumar sus tickets duplicaría
                ventas, así que solo se muestra el detalle de las categorías reales. */}
            {!d.esOtras && (
                <p style={{ margin: "3px 0 0", color: "var(--text-muted)", fontWeight: 600 }}>
                    {d.unidades} u. · {d.num_ventas} venta(s)
                </p>
            )}
        </div>
    )
}

/**
 * Tarjeta "Ventas por categoría": dona con el peso relativo de cada categoría
 * (top 5 + "Otras") y leyenda con monto y participación. El centro destaca la
 * categoría líder. Usar una dona aquí evita sumar otra lista de barras
 * horizontales al Resumen. La suma puede superar las ventas totales porque un
 * producto con varias categorías cuenta en cada una (se aclara en el InfoTip):
 * los porcentajes son sobre la suma de categorías, no sobre las ventas.
 */
function TarjetaCategorias({
    categorias,
    colores,
    animar,
}: {
    categorias: StatsCategoria[]
    colores: string[]
    animar: boolean
}) {
    // Top 5 + "Otras": con más porciones la dona se vuelve ilegible. El
    // backend ya entrega las categorías ordenadas por venta descendente.
    const datos = useMemo(() => {
        const filas = categorias.slice(0, 5).map((c, i) => ({
            categoria: c.categoria,
            total: c.total,
            unidades: c.unidades,
            num_ventas: c.num_ventas,
            esOtras: false,
            fill: colores[i % colores.length] ?? "var(--primary-mid)",
        }))
        const resto = categorias.slice(5)
        if (resto.length > 0) {
            filas.push({
                categoria: `Otras (${resto.length})`,
                total: resto.reduce((s, c) => s + c.total, 0),
                unidades: resto.reduce((s, c) => s + c.unidades, 0),
                num_ventas: 0,
                esOtras: true,
                // El último color de la paleta es el neutro del tema: "Otras"
                // no debe competir visualmente con las categorías líderes.
                fill: colores[5] ?? "var(--text-muted)",
            })
        }
        return filas
    }, [categorias, colores])

    const total = datos.reduce((s, d) => s + d.total, 0)
    const lider = datos[0]

    return (
        <div style={CARD}>
            <h3 style={{ margin: "0 0 12px", fontSize: "0.92rem", fontWeight: 800, color: "var(--text-main)", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <Icon name="Tags" size={17} color="var(--primary-mid)" />
                Ventas por categoría
                <InfoTip
                    etiqueta="Ventas por categoría"
                    texto="Los porcentajes se calculan sobre la suma de las categorías, no sobre las ventas del período. Un producto puede pertenecer a varias categorías y su venta se cuenta en cada una, así que esa suma puede superar las ventas."
                />
            </h3>
            {datos.length === 0 ? (
                <p style={{ textAlign: "center", color: "var(--text-muted)", margin: "28px 0 12px", fontSize: "0.82rem" }}>
                    Sin ventas por categoría en el período.
                </p>
            ) : (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
                    <div style={{ position: "relative", width: 170, height: 170, flexShrink: 0 }}>
                        <PieChart width={170} height={170} accessibilityLayer>
                            <Pie
                                data={datos}
                                dataKey="total"
                                nameKey="categoria"
                                cx={85}
                                cy={85}
                                innerRadius={56}
                                outerRadius={82}
                                paddingAngle={datos.length > 1 ? 2 : 0}
                                cornerRadius={3}
                                stroke="var(--bg-card)"
                                strokeWidth={1}
                                isAnimationActive={animar}
                                animationBegin={0}
                                animationDuration={800}
                                animationEasing="ease-out"
                            >
                                {datos.map(d => <Cell key={d.categoria} fill={d.fill} />)}
                            </Pie>
                            <Tooltip content={(props: any) => <TooltipDona {...props} total={total} />} />
                        </PieChart>
                        {/* Centro de la dona: participación y nombre de la categoría
                            líder. El dato también está en la leyenda, así que se
                            oculta a lectores de pantalla para no duplicarlo. */}
                        <div aria-hidden style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none", textAlign: "center" }}>
                            <span style={{ fontSize: "1.25rem", fontWeight: 800, color: "var(--text-main)", fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>
                                {total > 0 ? `${((lider.total / total) * 100).toFixed(0)}%` : "—"}
                            </span>
                            <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "var(--text-muted)", maxWidth: 96, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {lider.categoria}
                            </span>
                        </div>
                    </div>
                    {/* Leyenda a ancho completo bajo la dona: los nombres de
                        categoría no se recortan en tarjetas angostas. */}
                    <div style={{ width: "100%", minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                        {datos.map(d => {
                            const pct = total > 0 ? (d.total / total) * 100 : 0
                            return (
                                <div key={d.categoria} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto auto", gap: 10, alignItems: "center" }}>
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.8rem", fontWeight: 700, color: "var(--text-main)", minWidth: 0 }}>
                                        <span style={{ width: 8, height: 8, borderRadius: 99, background: d.fill, flexShrink: 0 }} />
                                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.categoria}</span>
                                    </span>
                                    <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-muted)" }}>{pct.toFixed(0)}%</span>
                                    <span style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--text-main)", fontVariantNumeric: "tabular-nums", textAlign: "right" }}>
                                        {fmtMoneda(d.total)}
                                    </span>
                                </div>
                            )
                        })}
                    </div>
                </div>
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
    onVerGastosPendientes,
}: Props) {
    const reducido = useMovimientoReducido()
    const animar = !reducido
    const movil = useLayoutMovil()
    const chartColors = useChartColors()
    const colorVenta = chartColors[0] ?? "rgb(58, 125, 191)"
    const colorGanancia = chartColors[1] ?? "rgb(32, 178, 170)"
    const colorGastos = "rgb(var(--chart-gastos))"
    const [ranking, setRanking] = useState<"ventas" | "ganancia">("ventas")
    const [desgloseAbierto, setDesgloseAbierto] = useState(false)

    const costoTotal = Math.max(totalVendido - gananciaBruta, 0)
    const margenBruto = totalVendido > 0 ? (gananciaBruta / totalVendido) * 100 : 0
    const margenNeto = totalVendido > 0 ? (gananciaNeta / totalVendido) * 100 : 0
    const tickets = resumen?.tickets ?? 0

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

    const cobros = resumen?.cobros_por_metodo ?? CERO_COBROS
    const propinas = resumen?.propinas ?? 0
    const porTerminal = resumen?.por_terminal ?? []
    const topCategorias = resumen?.top_categorias ?? []

    // Comparativa del hero contra la ventana previa de igual duración.
    // null si el backend no la envía (histórico abierto) o si la base es 0
    // (un porcentaje sobre cero no es interpretable).
    const anterior = resumen?.anterior ?? null
    const deltaNeto = anterior && anterior.ganancia_neta !== 0
        ? ((gananciaNeta - anterior.ganancia_neta) / Math.abs(anterior.ganancia_neta)) * 100
        : null
    const tonoDelta = deltaNeto === null
        ? null
        : Math.abs(deltaNeto) < 0.05
            ? "neutro"
            : deltaNeto > 0 ? "positivo" : "negativo"

    const hero = (
        <KpiCard
            label="Ganancia neta"
            value={gananciaNeta}
            icon="Wallet"
            delay={210}
            nota={movil
                ? `${margenNeto.toFixed(1)}% de margen neto · ${tickets} ticket(s) · promedio ${fmtMoneda(ticketPromedio)}`
                : `${margenNeto.toFixed(1)}% de margen neto`}
            tono={gananciaNeta >= 0 ? "positivo" : "negativo"}
            hero
            onClick={() => setDesgloseAbierto(true)}
            pista="Ver desglose"
            extra={movil ? (
                <>
                    {deltaNeto !== null && tonoDelta && (
                        <span className={`est-kpi-delta est-kpi-delta--${tonoDelta}`}>
                            <Icon name={deltaNeto >= 0 ? "TrendingUp" : "TrendingDown"} size={13} />
                            {Math.abs(deltaNeto).toFixed(1)}% vs período anterior
                        </span>
                    )}
                    {gastosPendientes > 0 && (
                        <span className="est-kpi-pendiente">
                            <Icon name="TriangleAlert" size={13} />
                            Gastos pendientes: {fmtMoneda(gastosPendientes)}
                        </span>
                    )}
                </>
            ) : undefined}
        />
    )

    return (
        <div
            className="est-resumen"
            aria-busy={cargando}
            style={{ display: "flex", flexDirection: "column", gap: 16, opacity: cargando ? 0.6 : 1, transition: "opacity 0.15s" }}
        >
            {/* ── KPIs: en escritorio las 4 preguntas; en móvil solo la Ganancia
                 neta (Ventas/Bruta/Gastos ya viven en su desglose) ── */}
            <div className="est-kpis">
                {!movil && (
                    <>
                        <KpiCard
                            label="Ventas"
                            value={totalVendido}
                            icon="ShoppingCart"
                            delay={0}
                            nota={`${tickets} ticket(s) · ticket promedio ${fmtMoneda(ticketPromedio)}`}
                            ayuda="Total cobrado en el período, sin contar tickets anulados."
                        />
                        <KpiCard
                            label="Ganancia bruta"
                            value={gananciaBruta}
                            icon="TrendingUp"
                            delay={70}
                            nota={`${margenBruto.toFixed(1)}% de margen bruto`}
                            ayuda="Ventas menos el costo de los lotes vendidos (PEPS). Todavía no descuenta los gastos del negocio."
                        />
                        <KpiCard
                            label="Gastos"
                            value={totalGastos}
                            icon="Receipt"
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
                    </>
                )}
                {hero}
            </div>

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
                    <ResponsiveContainer width="100%" height={movil ? 240 : 300}>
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

            {/* ── Operativo: en móvil son tarjetas a la par de la gráfica; en
                 escritorio siguen plegadas en "Más detalle del período".
                 Orden por prioridad: Top productos → Categorías → Cobros
                 (el mix de pago es el detalle menos prioritario, va al final).
                 Cada tarjeta usa una gráfica distinta: barras de ranking,
                 dona y barra apilada. ── */}
            {movil ? (
                <>
                    <TarjetaTopProductos
                        productos={topProductos}
                        ranking={ranking}
                        onRanking={setRanking}
                        colorVenta={colorVenta}
                        colorGanancia={colorGanancia}
                    />
                    <TarjetaCategorias categorias={topCategorias} colores={chartColors} animar={animar} />
                    <TarjetaCobros
                        cobros={cobros}
                        propinas={propinas}
                        porTerminal={porTerminal}
                        compacta
                        colores={chartColors}
                    />
                </>
            ) : (
                <details className="est-detalle">
                    <summary>
                        <span>Más detalle del período</span>
                        <span className="est-detalle-sub">Top productos, categorías y cobros por método</span>
                    </summary>
                    <div>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 16 }}>
                            <TarjetaTopProductos
                                productos={topProductos}
                                ranking={ranking}
                                onRanking={setRanking}
                                colorVenta={colorVenta}
                                colorGanancia={colorGanancia}
                            />
                            <TarjetaCategorias categorias={topCategorias} colores={chartColors} animar={animar} />
                            <TarjetaCobros
                                cobros={cobros}
                                propinas={propinas}
                                porTerminal={porTerminal}
                                colores={chartColors}
                            />
                        </div>
                    </div>
                </details>
            )}

            {/* ── Desglose de Ganancia neta: se abre al pulsar/tocar su KPI ── */}
            {desgloseAbierto && (
                <Modal
                    open
                    onClose={() => setDesgloseAbierto(false)}
                    labelledBy="desglose-ganancia-titulo"
                    sheet
                    maxWidth={460}
                >
                    <div className="ui-modal-head">
                        <h2 id="desglose-ganancia-titulo" style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                            <Icon name="Wallet" size={18} color="var(--primary-mid)" /> Ganancia neta
                        </h2>
                        <button type="button" className="ui-modal-close" onClick={() => setDesgloseAbierto(false)} aria-label="Cerrar desglose de ganancia neta">
                            <Icon name="X" size={18} />
                        </button>
                    </div>
                    <div className="ui-modal-body est-desglose">
                        <div className="est-desglose-total">
                            <span className="est-desglose-total-label">Ganancia neta del período</span>
                            <strong className={`est-desglose-total-valor${gananciaNeta >= 0 ? " est-kpi-valor--positivo" : " est-kpi-valor--negativo"}`}>
                                {fmtMoneda(gananciaNeta)}
                            </strong>
                            <span className="est-desglose-total-nota">{margenNeto.toFixed(1)}% de margen neto</span>
                        </div>

                        <dl className="est-desglose-lista">
                            <div className="est-desglose-fila">
                                <dt>Ventas</dt>
                                <dd>{fmtMoneda(totalVendido)}</dd>
                            </div>
                            <div className="est-desglose-fila est-desglose-fila--resta">
                                <dt>
                                    − Costo de lotes
                                    <small>Lo que pagaste por los productos vendidos (PEPS).</small>
                                </dt>
                                <dd>{fmtMoneda(costoTotal)}</dd>
                            </div>
                            <div className="est-desglose-fila est-desglose-fila--subtotal">
                                <dt>
                                    = Ganancia bruta
                                    <small>{margenBruto.toFixed(1)}% de margen bruto</small>
                                </dt>
                                <dd>{fmtMoneda(gananciaBruta)}</dd>
                            </div>
                            <div className="est-desglose-fila est-desglose-fila--resta">
                                <dt>
                                    − Gastos pagados
                                    <small>Gastos ya confirmados del período.</small>
                                </dt>
                                <dd>{fmtMoneda(totalGastos)}</dd>
                            </div>
                            <div className="est-desglose-fila est-desglose-fila--final">
                                <dt>= Ganancia neta</dt>
                                <dd>{fmtMoneda(gananciaNeta)}</dd>
                            </div>
                        </dl>

                        {gastosPendientes > 0 && (
                            <p className="est-desglose-nota">
                                Además hay <strong>{fmtMoneda(gastosPendientes)}</strong> en gastos pendientes que no se descuentan hasta confirmarse.
                                {onVerGastosPendientes && (
                                    <>
                                        {" "}
                                        <button
                                            type="button"
                                            className="est-link-btn"
                                            onClick={() => { setDesgloseAbierto(false); onVerGastosPendientes() }}
                                        >
                                            Ver pendientes
                                        </button>
                                    </>
                                )}
                            </p>
                        )}

                        <p className="est-desglose-explicacion">
                            La ganancia neta es lo que te queda del período después de descontar el costo de los productos vendidos y los gastos pagados.
                            Los gastos pendientes no se descuentan hasta confirmarse.
                        </p>
                    </div>
                </Modal>
            )}
        </div>
    )
}
