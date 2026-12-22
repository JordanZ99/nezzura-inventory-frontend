"use client"
// ==============================================================================
// src/components/estadisticas/crm/LtvView.tsx
// Sub-pestaña "Valor del cliente": LTV proyectado a 12 meses, retención
// observada, gasto histórico y desglose por segmento dinámico.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import type { LtvResumen } from "@/types"
import { fmtMoneda } from "@/lib/formato"
import { CardKpi } from "./crmUi"

const fmtDinero = (n: number) => fmtMoneda(n)

interface Props {
    ltv: LtvResumen | null
}

export default function LtvView({ ltv }: Props) {
    return (
        <div className="card" style={{ padding: "16px 20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 6 }}>
                    <Icon name="TrendingUp" size={16} color="var(--primary-alter)" />
                    Valor de vida del cliente (LTV) · 12 meses
                </h3>
                <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600 }}>
                    Proyección con tus datos reales: ticket × frecuencia × retención × recencia
                </span>
            </div>

            {!ltv ? (
                <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--text-muted)" }}>Calculando…</p>
            ) : (
                <>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 16 }}>
                        <CardKpi
                            label="LTV promedio proyectado"
                            valor={fmtDinero(ltv.global.ltv_promedio_proyectado)}
                            detalle={`Horizonte de ${ltv.global.horizonte_meses} meses`}
                            borde="rgb(var(--chart-2))"
                        />
                        <CardKpi
                            label="Retención observada"
                            valor={`${(ltv.global.tasa_retencion * 100).toFixed(0)}%`}
                            detalle={`${ltv.global.clientes_recurrentes} de ${ltv.global.clientes_con_compras} recompran`}
                            borde="rgb(var(--chart-4))"
                        />
                        <CardKpi
                            label="Gasto histórico"
                            valor={fmtDinero(ltv.global.gasto_total_historico)}
                            detalle="Total acumulado de la cartera"
                            borde="rgb(var(--chart-3))"
                        />
                    </div>

                    <p style={{ margin: "0 0 8px", fontSize: "0.75rem", fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase" }}>
                        LTV por segmento
                    </p>
                    {ltv.segmentos.filter(s => s.conteo > 0).length === 0 ? (
                        <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-muted)" }}>
                            Aún no hay segmentos con clientes para proyectar.
                        </p>
                    ) : (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                            {ltv.segmentos.filter(s => s.conteo > 0).map(s => (
                                <div
                                    key={s.id}
                                    title={`${s.nombre}: ${s.conteo} clientes · gasto histórico ${fmtDinero(s.gasto_historico)}`}
                                    style={{
                                        padding: "8px 12px", borderRadius: 10, fontSize: "0.75rem", fontWeight: 700,
                                        background: "var(--bg-card2)", border: "1px solid var(--border-primary)",
                                        display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap",
                                    }}
                                >
                                    <span>{s.nombre}</span>
                                    <span style={{ color: "var(--primary-dark)" }}>LTV {fmtDinero(s.ltv_promedio)}</span>
                                    <span style={{ color: "var(--text-muted)", fontWeight: 600, fontSize: "0.75rem" }}>
                                        · {s.conteo} cliente{s.conteo === 1 ? "" : "s"}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                    <p style={{ margin: "14px 0 0", fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 600 }}>
                        El LTV por cliente también aparece en la columna «Gasto / LTV» de la cartera y en el resumen de cada ficha.
                    </p>
                </>
            )}
        </div>
    )
}
