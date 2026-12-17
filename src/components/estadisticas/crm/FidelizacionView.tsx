"use client"
// ==============================================================================
// src/components/estadisticas/crm/FidelizacionView.tsx
// Sub-pestaña "Fidelización": métricas del programa de puntos, evolución en
// el tiempo (Recharts animado) y sala de honor de mejores clientes.
// Se separa de la cartera para que la lista de clientes no quede enterrada.
// ==============================================================================

import {
    Bar,
    BarChart,
    CartesianGrid,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts"
import Icon from "@/components/ui/Icon"
import type { ResumenClientes } from "@/types"
import { fmtMoneda, fmtPuntos, fmtFecha as fmtFechaNegocio } from "@/lib/formato"
import { useChartColors } from "@/hooks/useChartColors"
import { LeyendaSeries, TooltipTema, useMovimientoReducido } from "../GraficaTema"
import { CardKpi } from "./crmUi"

const fmtDinero = (n: number) => fmtMoneda(n)
const fmtEntero = (n: number) => fmtPuntos(n)

interface Props {
    stats: ResumenClientes | null
    zona?: string
}

export default function FidelizacionView({ stats, zona }: Props) {
    const chartColors = useChartColors()
    const reducido = useMovimientoReducido()
    const animar = !reducido
    const serie = stats?.serie ?? []

    // Gráfica de barras de identificación: Tickets usa el acento principal del
    // tema (--chart-1) e Identificadas un acento contrastante (--chart-5).
    // Antes Tickets usaba --chart-6, que es un gris/slate neutro en casi todos
    // los temas: con identificadas=0 toda la gráfica se veía gris.
    const colorTickets = chartColors[0] ?? "rgb(58, 125, 191)"
    const colorIdentificadas = chartColors[4] ?? "rgb(6, 182, 212)"

    return (
        <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 14 }}>
                <CardKpi
                    label="Ventas identificadas"
                    valor={`${(stats?.pct_identificadas ?? 0).toFixed(0)}%`}
                    detalle={`${stats?.tickets_identificadas ?? 0} de ${stats?.tickets_total ?? 0} tickets`}
                    borde="rgb(var(--chart-3))"
                />
                <CardKpi
                    label="Ticket con vs sin cliente"
                    valor={fmtDinero(stats?.ticket_con_cliente ?? 0)}
                    detalle={`Sin cliente: ${fmtDinero(stats?.ticket_sin_cliente ?? 0)}`}
                    borde={(stats?.diferencia_ticket ?? 0) >= 0 ? "var(--success-main)" : "var(--error-main)"}
                />
                <CardKpi
                    label="Puntos otorgados"
                    valor={fmtPuntos(stats?.puntos_otorgados ?? 0)}
                    detalle={`${(stats?.pct_canjeados ?? 0).toFixed(0)}% se ha canjeado`}
                    borde="rgb(var(--chart-4))"
                />
                <CardKpi
                    label="Puntos en circulación"
                    valor={`${fmtPuntos(stats?.saldo_puntos ?? 0)} pts`}
                    detalle={`Pasivo: ${fmtDinero(stats?.pasivo_monetario ?? 0)} (1 pt = ${fmtDinero(stats?.valor_punto ?? 1)})`}
                    borde="var(--primary-alter)"
                />
            </div>

            {/* ¿Está funcionando el programa de puntos? */}
            <div className="card" style={{ padding: "16px 20px", marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                    <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 800 }}>El programa de puntos en el tiempo</h3>
                    <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: 600 }}>
                        {stats && stats.tickets_total > 0
                            ? `${stats.tickets_identificadas} de ${stats.tickets_total} tickets del período están ligados a un cliente`
                            : "Sin ventas identificadas en el período"}
                    </span>
                </div>
                {serie.length === 0 ? (
                    <p style={{ margin: 0, textAlign: "center", fontSize: "0.8rem", color: "var(--text-muted)", padding: "12px 0" }}>
                        Sin actividad de clientes en este período.
                    </p>
                ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
                        <div>
                            <LeyendaSeries items={[
                                { nombre: "Otorgados", color: chartColors[0] },
                                { nombre: "Canjeados", color: chartColors[1] },
                            ]} />
                            <ResponsiveContainer width="100%" height={196}>
                                <LineChart data={serie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                    <CartesianGrid stroke="var(--border-primary)" strokeDasharray="3 3" vertical={false} />
                                    <XAxis
                                        dataKey="periodo"
                                        tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                                        tickLine={false}
                                        axisLine={false}
                                        tickMargin={6}
                                        minTickGap={20}
                                    />
                                    <YAxis
                                        width={52}
                                        tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                                        tickLine={false}
                                        axisLine={false}
                                    />
                                    <Tooltip
                                        cursor={{ stroke: "var(--border-primary)", strokeWidth: 1 }}
                                        content={(props: any) => <TooltipTema {...props} formatter={v => `${fmtEntero(Number(v))} pts`} />}
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="otorgados"
                                        name="Otorgados"
                                        stroke={chartColors[0]}
                                        strokeWidth={2.2}
                                        dot={false}
                                        activeDot={{ r: 4, strokeWidth: 0, fill: chartColors[0] }}
                                        isAnimationActive={animar}
                                        animationBegin={0}
                                        animationDuration={1000}
                                        animationEasing="ease-out"
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="canjeados"
                                        name="Canjeados"
                                        stroke={chartColors[1]}
                                        strokeWidth={2.2}
                                        dot={false}
                                        activeDot={{ r: 4, strokeWidth: 0, fill: chartColors[1] }}
                                        isAnimationActive={animar}
                                        animationBegin={120}
                                        animationDuration={1000}
                                        animationEasing="ease-out"
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                        <div>
                            <LeyendaSeries items={[
                                { nombre: "Identificadas", color: colorIdentificadas },
                                { nombre: "Tickets", color: colorTickets },
                            ]} />
                            <ResponsiveContainer width="100%" height={196}>
                                <BarChart data={serie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                    <CartesianGrid stroke="var(--border-primary)" strokeDasharray="3 3" vertical={false} />
                                    <XAxis
                                        dataKey="periodo"
                                        tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                                        tickLine={false}
                                        axisLine={false}
                                        tickMargin={6}
                                        minTickGap={20}
                                    />
                                    <YAxis
                                        width={40}
                                        tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                                        tickLine={false}
                                        axisLine={false}
                                    />
                                    <Tooltip
                                        cursor={{ fill: "rgba(127, 127, 127, 0.08)" }}
                                        content={(props: any) => <TooltipTema {...props} formatter={v => String(Math.round(Number(v)))} />}
                                    />
                                    <Bar
                                        dataKey="identificadas"
                                        name="Identificadas"
                                        fill={colorIdentificadas}
                                        radius={[3, 3, 0, 0]}
                                        isAnimationActive={animar}
                                        animationBegin={80}
                                        animationDuration={900}
                                        animationEasing="ease-out"
                                    />
                                    <Bar
                                        dataKey="tickets"
                                        name="Tickets"
                                        fill={colorTickets}
                                        radius={[3, 3, 0, 0]}
                                        isAnimationActive={animar}
                                        animationBegin={160}
                                        animationDuration={900}
                                        animationEasing="ease-out"
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                )}
            </div>

            {/* Sala de honor: top clientes del período */}
            <div className="card" style={{ padding: "16px 20px" }}>
                <h3 style={{ margin: "0 0 8px", fontSize: "0.95rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                    <Icon name="Trophy" size={16} color="var(--primary-alter)" />
                    Tus mejores clientes del período
                </h3>
                {(stats?.top_clientes?.length ?? 0) === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--text-muted)" }}>
                        Sin ventas identificadas en el período — cuando alguien cobre con cliente aparecerá aquí.
                    </p>
                ) : (
                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.78rem", minWidth: 560 }}>
                            <thead>
                                <tr style={{ background: "var(--bg-card2)" }}>
                                    {["#", "Cliente", "Compras", "Total gastado", "Saldo", "Última compra"].map(h => (
                                        <th key={h} style={{ textAlign: "left", padding: "8px 12px", fontSize: "0.66rem", fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", whiteSpace: "nowrap" }}>{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {(stats?.top_clientes ?? []).map((t, i) => (
                                    <tr key={t.id} style={{ borderTop: "1px solid var(--border-primary)" }}>
                                        <td style={{ padding: "8px 12px", fontWeight: 800, color: i < 3 ? "var(--primary-alter)" : "var(--text-muted)" }}>{i + 1}</td>
                                        <td style={{ padding: "8px 12px", fontWeight: 800 }}>{t.nombre}</td>
                                        <td style={{ padding: "8px 12px", fontVariantNumeric: "tabular-nums" }}>{t.compras}</td>
                                        <td style={{ padding: "8px 12px", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmtDinero(t.total_gastado)}</td>
                                        <td style={{ padding: "8px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{fmtEntero(t.saldo_puntos)} pts</td>
                                        <td style={{ padding: "8px 12px", color: "var(--text-muted)", whiteSpace: "nowrap" }}>{t.ultima_compra ? fmtFechaNegocio(t.ultima_compra, zona) : "—"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    )
}
