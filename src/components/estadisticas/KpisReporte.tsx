// ==============================================================================
// src/components/estadisticas/KpisReporte.tsx
// Las 4 cards KPI del reporte (Total Vendido, Ticket Promedio, Gastos del
// Periodo y Ganancia Neta condicional verde/roja con Pill de margen neto real:
// ganancia_neta / total_vendido, que incluye costos de producto y gastos).
// ==============================================================================

import Pill from "@/components/ui/Pill"
import { fmtMoneda } from "@/lib/formato"
import { useCountUp } from "@/hooks/useCountUp"

interface Props {
    totalVendido: number
    totalGastos: number
    gananciaNeta: number
    ticketPromedio: number
}

export default function KpisReporte({ totalVendido, totalGastos, gananciaNeta, ticketPromedio }: Props) {
    // Count-up escalonado cuando llegan los datos (0 → valor real).
    const vendidoAnim = useCountUp(totalVendido, { delay: 0 })
    const ticketAnim = useCountUp(ticketPromedio, { delay: 70 })
    const gastosAnim = useCountUp(totalGastos, { delay: 140 })
    const gananciaAnim = useCountUp(gananciaNeta, { delay: 210 })
    const margen = totalVendido > 0 ? (gananciaNeta / totalVendido) * 100 : 0
    const margenAnim = useCountUp(margen, { delay: 290 })

    return (
        <div className="kpi-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 24 }}>
            <div style={{ padding: "16px 20px", borderLeft: "4px solid rgb(var(--chart-1))", borderRadius: 12, background: "var(--bg-card2)" }}>
                <p style={{ margin: "0 0 4px", fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase" }}>Total Vendido</p>
                <p style={{ margin: 0, fontWeight: 800, fontSize: "1.3rem", color: "var(--text-main)", fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(vendidoAnim)}</p>
            </div>
            <div style={{ padding: "16px 20px", borderLeft: "4px solid rgb(var(--chart-4))", borderRadius: 12, background: "var(--bg-card2)" }}>
                <p style={{ margin: "0 0 4px", fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase" }}>Ticket Promedio</p>
                <p style={{ margin: 0, fontWeight: 800, fontSize: "1.3rem", color: "var(--text-main)", fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(ticketAnim)}</p>
            </div>
            <div style={{ padding: "16px 20px", borderLeft: "4px solid rgb(var(--chart-3))", borderRadius: 12, background: "var(--bg-card2)" }}>
                <p style={{ margin: "0 0 4px", fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase" }}>Gastos del Periodo</p>
                <p style={{ margin: 0, fontWeight: 800, fontSize: "1.3rem", color: "var(--text-main)", fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(gastosAnim)}</p>
            </div>
            <div style={{ padding: "16px 20px", borderLeft: gananciaNeta >= 0 ? "4px solid var(--success-main)" : "4px solid var(--error-main)", borderRadius: 12, background: gananciaNeta >= 0 ? "var(--success-bg)" : "var(--error-bg)" }}>
                <p style={{ margin: "0 0 4px", fontSize: "0.7rem", color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase" }}>Ganancia Neta</p>
                <p style={{ margin: 0, fontWeight: 800, fontSize: "1.5rem", color: gananciaNeta >= 0 ? "var(--success-text)" : "var(--error-text)", fontVariantNumeric: "tabular-nums" }}>{fmtMoneda(gananciaAnim)}</p>
                {/* Margen neto real sobre ventas: descuenta costo de producto Y gastos */}
                {totalVendido > 0 && <Pill color={gananciaNeta >= 0 ? "green" : "red"}>{margenAnim.toFixed(1)}% margen neto</Pill>}
            </div>
        </div>
    )
}
