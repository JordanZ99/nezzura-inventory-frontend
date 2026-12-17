"use client"
// ==============================================================================
// src/components/estadisticas/GraficasReporte.tsx
// Las 4 gráficas del reporte (Dona Top Ventas, Pie Costo vs Ganancia, Área
// Evolución de Ventas y Barras apiladas Contribución Marginal) con Recharts
// directo, colores del tema activo y animaciones al cargar.
// ==============================================================================

import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts"
import {
    LeyendaSeries,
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
    top5: { name: string; value: number }[]
    globalCostProfit: { name: string; value: number }[]
    chartDataLine: { date: string; "Ventas": number }[]
    chartDataBar: FilaCostoGanancia[]
    /** Colores CSS reales del tema activo (useChartColors) */
    chartColors: string[]
    valFormatter: (number: number) => string
}

const CARD_GRAFICA = {
    padding: 16,
    border: "1px solid var(--border-primary)",
    borderRadius: 12,
    overflow: "hidden",
    minWidth: 0,
} as const

const TITULO_GRAFICA = {
    margin: "0 0 12px",
    fontWeight: 700,
    fontSize: "0.95rem",
    color: "var(--text-main)",
} as const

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

const GRID = {
    stroke: "var(--border-primary)",
    strokeDasharray: "3 3",
    vertical: false,
} as const

const CURSOR_TOOLTIP = { fill: "rgba(127, 127, 127, 0.08)" } as const

function SinDatos({ texto = "Sin datos." }: { texto?: string }) {
    return (
        <p style={{ textAlign: "center", color: "var(--text-muted)", margin: "48px 0 24px", fontSize: "0.8rem" }}>
            {texto}
        </p>
    )
}

export default function GraficasReporte({
    cargando,
    totalVendido,
    top5,
    globalCostProfit,
    chartDataLine,
    chartDataBar,
    chartColors,
    valFormatter,
}: Props) {
    const reducido = useMovimientoReducido()
    const animar = !reducido
    const color1 = chartColors[0] ?? "rgb(58, 125, 191)"
    const color2 = chartColors[1] ?? "rgb(32, 178, 170)"

    return (
        <>
            {cargando ? (
                <p style={{ textAlign: "center", color: "var(--text-muted)", padding: 40, fontSize: "0.82rem" }}>
                    Recabando datos para gráficas...
                </p>
            ) : (
                <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 16 }}>
                    {/* Row 1: Dona Top Ventas + Pie Costo/Ganancia + Área Evolución */}
                    <div className="charts-row" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
                        <div style={CARD_GRAFICA}>
                            <h3 style={TITULO_GRAFICA}>Top Ventas por Producto</h3>
                            {top5.length > 0 ? (
                                <>
                                    <ResponsiveContainer width="100%" height={176}>
                                        <PieChart>
                                            <Pie
                                                data={top5}
                                                dataKey="value"
                                                nameKey="name"
                                                innerRadius="58%"
                                                outerRadius="86%"
                                                paddingAngle={2}
                                                cornerRadius={4}
                                                stroke="none"
                                                isAnimationActive={animar}
                                                animationBegin={0}
                                                animationDuration={900}
                                                animationEasing="ease-out"
                                            >
                                                {top5.map((_, i) => (
                                                    <Cell key={i} fill={chartColors[i % chartColors.length] ?? color1} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                cursor={false}
                                                content={(props: any) => <TooltipTema {...props} formatter={valFormatter} />}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <LeyendaSeries
                                        items={top5.map((p, i) => ({
                                            nombre: p.name,
                                            color: chartColors[i % chartColors.length] ?? color1,
                                        }))}
                                    />
                                </>
                            ) : (
                                <SinDatos />
                            )}
                        </div>

                        <div style={CARD_GRAFICA}>
                            <h3 style={TITULO_GRAFICA}>Costo vs Ganancia</h3>
                            {totalVendido > 0 ? (
                                <>
                                    <ResponsiveContainer width="100%" height={176}>
                                        <PieChart>
                                            <Pie
                                                data={globalCostProfit}
                                                dataKey="value"
                                                nameKey="name"
                                                innerRadius="40%"
                                                outerRadius="86%"
                                                paddingAngle={1}
                                                cornerRadius={4}
                                                stroke="none"
                                                isAnimationActive={animar}
                                                animationBegin={80}
                                                animationDuration={900}
                                                animationEasing="ease-out"
                                            >
                                                {globalCostProfit.map((_, i) => (
                                                    <Cell key={i} fill={i === 0 ? color1 : color2} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                cursor={false}
                                                content={(props: any) => <TooltipTema {...props} formatter={valFormatter} />}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <LeyendaSeries
                                        items={[
                                            { nombre: "Costo de Productos", color: color1 },
                                            { nombre: "Ganancia Bruta", color: color2 },
                                        ]}
                                    />
                                </>
                            ) : (
                                <SinDatos />
                            )}
                        </div>

                        <div style={CARD_GRAFICA}>
                            <h3 style={TITULO_GRAFICA}>Evolución de Ventas</h3>
                            {chartDataLine.length > 0 ? (
                                <>
                                    <ResponsiveContainer width="100%" height={196}>
                                        <AreaChart data={chartDataLine} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                            <defs>
                                                <linearGradient id="gradienteVentas" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor={color1} stopOpacity={0.38} />
                                                    <stop offset="100%" stopColor={color1} stopOpacity={0.02} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid {...GRID} />
                                            <XAxis dataKey="date" {...EJE_X} />
                                            <YAxis {...EJE_Y} tickFormatter={formatoEjeMoneda} />
                                            <Tooltip
                                                cursor={{ stroke: "var(--border-primary)", strokeWidth: 1 }}
                                                content={(props: any) => <TooltipTema {...props} formatter={valFormatter} />}
                                            />
                                            <Area
                                                type="monotone"
                                                dataKey="Ventas"
                                                stroke={color1}
                                                strokeWidth={2.2}
                                                fill="url(#gradienteVentas)"
                                                dot={false}
                                                activeDot={{ r: 4, strokeWidth: 0, fill: color1 }}
                                                isAnimationActive={animar}
                                                animationBegin={100}
                                                animationDuration={1100}
                                                animationEasing="ease-out"
                                            />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                    <LeyendaSeries items={[{ nombre: "Ventas", color: color1 }]} />
                                </>
                            ) : (
                                <SinDatos />
                            )}
                        </div>
                    </div>

                    <div style={CARD_GRAFICA}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 4 }}>
                            <h3 style={TITULO_GRAFICA}>Contribución Marginal por Producto</h3>
                            <LeyendaSeries
                                items={[
                                    { nombre: "Costo Lotes", color: color1 },
                                    { nombre: "Ganancia", color: color2 },
                                ]}
                            />
                        </div>
                        {chartDataBar.length > 0 ? (
                            <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch", paddingBottom: 8 }}>
                                <div style={{ minWidth: Math.max(400, chartDataBar.length * 120) }}>
                                    <ResponsiveContainer width="100%" height={288}>
                                        <BarChart data={chartDataBar} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                                            <CartesianGrid {...GRID} />
                                            <XAxis
                                                dataKey="name"
                                                tick={{ fill: "var(--text-muted)", fontSize: 10.5 }}
                                                tickLine={false}
                                                axisLine={false}
                                                tickMargin={6}
                                                interval={0}
                                                angle={-12}
                                                textAnchor="end"
                                                height={48}
                                            />
                                            <YAxis {...EJE_Y} tickFormatter={formatoEjeMoneda} />
                                            <Tooltip
                                                cursor={CURSOR_TOOLTIP}
                                                content={(props: any) => <TooltipTema {...props} formatter={valFormatter} />}
                                            />
                                            <Bar
                                                dataKey="Costo Lotes"
                                                stackId="marginal"
                                                fill={color1}
                                                radius={[0, 0, 4, 4]}
                                                isAnimationActive={animar}
                                                animationBegin={0}
                                                animationDuration={900}
                                                animationEasing="ease-out"
                                            />
                                            <Bar
                                                dataKey="Ganancia"
                                                stackId="marginal"
                                                fill={color2}
                                                radius={[4, 4, 0, 0]}
                                                isAnimationActive={animar}
                                                animationBegin={120}
                                                animationDuration={900}
                                                animationEasing="ease-out"
                                            />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        ) : (
                            <SinDatos texto="No hay datos suficientes." />
                        )}
                    </div>
                </div>
            )}
        </>
    )
}
