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
import type { LtvResumen, ResumenClientes } from "@/types"
import { fmtMoneda, fmtPuntos, fmtFecha as fmtFechaNegocio } from "@/lib/formato"
import { useChartColors } from "@/hooks/useChartColors"
import { LeyendaSeries, TooltipTema, useMovimientoReducido } from "../GraficaTema"
import { CardKpi } from "./crmUi"

const fmtDinero = (n: number) => fmtMoneda(n)
const fmtEntero = (n: number) => fmtPuntos(n)

interface Props {
    stats: ResumenClientes | null
    ltv: LtvResumen | null
    zona?: string
}

export default function FidelizacionView({ stats, ltv, zona }: Props) {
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
                    label="Ticket promedio con cliente"
                    valor={fmtDinero(stats?.ticket_con_cliente ?? 0)}
                    detalle={`Sin cliente: ${fmtDinero(stats?.ticket_sin_cliente ?? 0)}`}
                    borde={(stats?.diferencia_ticket ?? 0) >= 0 ? "var(--status-success-main)" : "var(--status-error-main)"}
                    ayuda="Ticket promedio de los cobros asociados a un cliente, comparado con los cobros sin cliente en el período."
                />
                <CardKpi
                    label="Puntos otorgados"
                    valor={fmtPuntos(stats?.puntos_otorgados ?? 0)}
                    detalle={`${(stats?.pct_canjeados ?? 0).toFixed(0)}% ya se canjeó`}
                    borde="rgb(var(--chart-4))"
                    ayuda="Puntos entregados a tus clientes por compras en el período, y qué parte ya se canjeó."
                />
                <CardKpi
                    label="Puntos en circulación"
                    valor={`${fmtPuntos(stats?.saldo_puntos ?? 0)} pts`}
                    detalle={`Equivalen a ${fmtDinero(stats?.pasivo_monetario ?? 0)} si se canjean`}
                    borde="var(--border-accent)"
                    ayuda="Saldo de puntos que tus clientes todavía no canjearon. Es un compromiso del negocio: si todos lo canjearan, equivaldría a ese monto en compras."
                />
                <CardKpi
                    label="LTV promedio a 12 meses"
                    valor={ltv ? fmtDinero(ltv.global.ltv_promedio_proyectado) : "…"}
                    detalle={ltv
                        ? `Retención ${(ltv.global.tasa_retencion * 100).toFixed(0)}% · ${ltv.global.clientes_recurrentes} de ${ltv.global.clientes_con_compras} recompran`
                        : "Calculando valor de clientes…"}
                    borde="rgb(var(--chart-2))"
                    ayuda="LTV (valor de vida del cliente): cuánto esperas que te compre un cliente en los próximos 12 meses, proyectado con tu ticket, frecuencia, retención y recencia reales."
                />
            </div>

            {/* ¿Está funcionando el programa de puntos? */}
            <div className="card" style={{ padding: "16px 20px", marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
                    <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 800 }}>El programa de puntos en el tiempo</h3>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                        {stats && stats.tickets_total > 0
                            ? `${stats.tickets_identificadas} de ${stats.tickets_total} tickets del período se cobraron con un cliente`
                            : "Sin ventas con cliente en el período"}
                    </span>
                </div>
                {serie.length === 0 ? (
                    <p style={{ margin: 0, textAlign: "center", fontSize: "0.8rem", color: "var(--text-secondary)", padding: "12px 0" }}>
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
                                    <CartesianGrid stroke="var(--border-default)" strokeDasharray="3 3" vertical={false} />
                                    <XAxis
                                        dataKey="periodo"
                                        tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                                        tickLine={false}
                                        axisLine={false}
                                        tickMargin={6}
                                        minTickGap={20}
                                    />
                                    <YAxis
                                        width={52}
                                        tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                                        tickLine={false}
                                        axisLine={false}
                                    />
                                    <Tooltip
                                        cursor={{ stroke: "var(--border-default)", strokeWidth: 1 }}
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
                                { nombre: "Con cliente", color: colorIdentificadas },
                                { nombre: "Todos los tickets", color: colorTickets },
                            ]} />
                            <ResponsiveContainer width="100%" height={196}>
                                <BarChart data={serie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                                    <CartesianGrid stroke="var(--border-default)" strokeDasharray="3 3" vertical={false} />
                                    <XAxis
                                        dataKey="periodo"
                                        tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                                        tickLine={false}
                                        axisLine={false}
                                        tickMargin={6}
                                        minTickGap={20}
                                    />
                                    <YAxis
                                        width={40}
                                        tick={{ fill: "var(--text-secondary)", fontSize: 11 }}
                                        tickLine={false}
                                        axisLine={false}
                                    />
                                    <Tooltip
                                        cursor={{ fill: "rgba(127, 127, 127, 0.08)" }}
                                        content={(props: any) => <TooltipTema {...props} formatter={v => String(Math.round(Number(v)))} />}
                                    />
                                    <Bar
                                        dataKey="identificadas"
                                        name="Con cliente"
                                        fill={colorIdentificadas}
                                        radius={[3, 3, 0, 0]}
                                        isAnimationActive={animar}
                                        animationBegin={80}
                                        animationDuration={900}
                                        animationEasing="ease-out"
                                    />
                                    <Bar
                                        dataKey="tickets"
                                        name="Todos los tickets"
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
                    <Icon name="Trophy" size={16} color="var(--text-accent-alt)" />
                    Tus mejores clientes del período
                </h3>
                {(stats?.top_clientes?.length ?? 0) === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                        Sin ventas con cliente en el período — aparecerán aquí cuando cobres con un cliente identificado.
                    </p>
                ) : (
                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.78rem", minWidth: 560 }}>
                            <thead>
                                <tr style={{ background: "var(--surface-sunken)" }}>
                                    {["#", "Cliente", "Compras", "Total gastado", "Saldo", "Última compra"].map(h => (
                                        <th key={h} style={{ textAlign: "left", padding: "8px 12px", fontSize: "0.75rem", fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", whiteSpace: "nowrap" }}>{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {(stats?.top_clientes ?? []).map((t, i) => (
                                    <tr key={t.id} style={{ borderTop: "1px solid var(--border-default)" }}>
                                        <td style={{ padding: "8px 12px", fontWeight: 800, color: i < 3 ? "var(--text-accent-alt)" : "var(--text-secondary)" }}>{i + 1}</td>
                                        <td style={{ padding: "8px 12px", fontWeight: 800 }}>{t.nombre}</td>
                                        <td style={{ padding: "8px 12px", fontVariantNumeric: "tabular-nums" }}>{t.compras}</td>
                                        <td style={{ padding: "8px 12px", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{fmtDinero(t.total_gastado)}</td>
                                        <td style={{ padding: "8px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{fmtEntero(t.saldo_puntos)} pts</td>
                                        <td style={{ padding: "8px 12px", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>{t.ultima_compra ? fmtFechaNegocio(t.ultima_compra, zona) : "—"}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* LTV por segmento (absorbido de la antigua sub-pestaña Valor LTV) */}
            <div className="card" style={{ padding: "16px 20px", marginTop: 12 }}>
                <h3 style={{ margin: "0 0 8px", fontSize: "0.95rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                    <Icon name="TrendingUp" size={16} color="var(--text-accent-alt)" />
                    Valor de vida (LTV) por segmento
                </h3>
                <p style={{ margin: "0 0 10px", fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                    Gasto histórico acumulado de la cartera: <strong style={{ color: "var(--text-primary)" }}>{fmtDinero(ltv?.global.gasto_total_historico ?? 0)}</strong>.
                    El LTV estimado de cada cliente también aparece en la columna «Gasto / LTV» y en su ficha.
                </p>
                {!ltv || ltv.segmentos.filter(s => s.conteo > 0).length === 0 ? (
                    <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                        Aún no hay segmentos con clientes para proyectar.
                    </p>
                ) : (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {ltv.segmentos.filter(s => s.conteo > 0).map(s => (
                            <div
                                key={s.id}
                                title={`${s.nombre}: ${s.conteo} clientes · gasto histórico ${fmtDinero(s.gasto_historico)}`}
                                style={{
                                    padding: "8px 12px", borderRadius: 10, fontSize: "0.78rem", fontWeight: 700,
                                    background: "var(--surface-sunken)", border: "1px solid var(--border-default)",
                                    display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap",
                                }}
                            >
                                <span>{s.nombre}</span>
                                <span style={{ color: "var(--text-brand)" }}>LTV {fmtDinero(s.ltv_promedio)}</span>
                                <span style={{ color: "var(--text-secondary)", fontWeight: 600, fontSize: "0.75rem" }}>
                                    · {s.conteo} cliente{s.conteo === 1 ? "" : "s"}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
