"use client"
// ==============================================================================
// src/components/estadisticas/crm/ModalPuntos.tsx
// Ajuste manual de puntos (ledger tipo 'ajuste') + historial de movimientos.
// El saldo siempre se calcula desde el ledger que devuelve el backend.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import type { MovimientoPuntos } from "@/types"
import { fmtMoneda, fmtPuntos, fmtFecha as fmtFechaNegocio } from "@/lib/formato"
import { Campo, Overlay, btnPlano, inputTabla } from "./crmUi"

const fmtDinero = (n: number) => fmtMoneda(n)

interface Props {
    nombre: string
    saldoVigente: number
    movimientos: MovimientoPuntos[]
    puntosInput: string
    setPuntosInput: (v: string) => void
    conceptoInput: string
    setConceptoInput: (v: string) => void
    puntosNum: number
    saldoProyectado: number
    valorPunto: number
    zona?: string
    guardando: boolean
    onCerrar: () => void
    onAplicar: () => void
}

export default function ModalPuntos({
    nombre,
    saldoVigente,
    movimientos,
    puntosInput,
    setPuntosInput,
    conceptoInput,
    setConceptoInput,
    puntosNum,
    saldoProyectado,
    valorPunto,
    zona,
    guardando,
    onCerrar,
    onAplicar,
}: Props) {
    return (
        <Overlay onClose={onCerrar} ancho={560}>
            <h3 style={{ margin: "0 0 4px", fontSize: "1.05rem", fontWeight: 800 }}>Puntos de {nombre}</h3>
            <p style={{ margin: "0 0 16px", fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                Saldo vigente: <strong style={{ color: "var(--text-primary)" }}>{fmtPuntos(saldoVigente)} pts</strong> (≈{fmtDinero(saldoVigente * valorPunto)}). Da (+) o quita (−) puntos; cada cambio queda registrado.
            </p>
            <div style={{ display: "flex", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 140px" }}>
                    <Campo label="Puntos (+ dar / − quitar)" requerido>
                        <input
                            style={{ ...inputTabla, color: puntosNum < 0 ? "var(--status-error-text)" : undefined }}
                            value={puntosInput}
                            onChange={e => setPuntosInput(e.target.value.replace(/[^0-9-]/g, ""))}
                            placeholder="Ej. -10"
                            type="number"
                            autoFocus
                        />
                    </Campo>
                </div>
                <div style={{ flex: "2 1 220px" }}>
                    <Campo label="Motivo" requerido>
                        <input
                            style={inputTabla}
                            value={conceptoInput}
                            onChange={e => setConceptoInput(e.target.value)}
                            placeholder="Ej. Promo especial 50%"
                        />
                    </Campo>
                </div>
            </div>
            <div style={{ padding: "10px 14px", borderRadius: 10, background: "var(--surface-sunken)", border: "1px solid var(--border-default)", fontSize: "0.8rem", fontWeight: 700, display: "flex", justifyContent: "space-between", gap: 10 }}>
                <span style={{ color: "var(--text-secondary)" }}>Saldo quedará en</span>
                <span style={{ color: saldoProyectado < 0 ? "var(--status-error-text)" : "var(--text-primary)", textAlign: "right" }}>
                    {fmtPuntos(saldoProyectado)} pts (≈{fmtDinero(saldoProyectado * valorPunto)})
                </span>
            </div>
            {saldoProyectado < 0 && (
                <p style={{ margin: "8px 0 0", fontSize: "0.75rem", fontWeight: 700, color: "var(--status-error-text)" }}>
                    No puedes quitar más puntos de los que tiene el cliente.
                </p>
            )}

            <div style={{ marginTop: 16 }}>
                <p style={{ margin: "0 0 8px", fontSize: "0.75rem", fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase" }}>Historial de movimientos</p>
                <div style={{ maxHeight: 200, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
                    {movimientos.length === 0 && <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-secondary)" }}>Sin movimientos todavía.</p>}
                    {movimientos.map(m => (
                        <div key={m.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 12px", borderRadius: 8, background: "var(--surface-sunken)", fontSize: "0.75rem" }}>
                            <div>
                                <span style={{ fontWeight: 800, color: m.puntos >= 0 ? "var(--status-success-text)" : "var(--status-error-text)" }}>
                                    {m.puntos >= 0 ? "+" : ""}{m.puntos} pts
                                </span>
                                <span style={{ color: "var(--text-secondary)", fontWeight: 600, marginLeft: 8 }}>
                                    {m.tipo === "ganados" ? "por venta" : m.tipo === "canjeados" ? "canje" : "ajuste"}{m.concepto ? ` · ${m.concepto}` : ""}
                                </span>
                            </div>
                            <span style={{ color: "var(--text-secondary)", whiteSpace: "nowrap" }}>{fmtFechaNegocio(m.fecha, zona)}</span>
                        </div>
                    ))}
                </div>
            </div>

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
                <button className="btn-ghost" style={btnPlano} onClick={onCerrar}>Cerrar</button>
                <button className="btn-primary" style={{ ...btnPlano, border: "none" }} onClick={onAplicar} disabled={guardando || saldoProyectado < 0 || !puntosNum}>
                    <Icon name="Coins" size={15} /> {guardando ? "Aplicando…" : "Aplicar ajuste"}
                </button>
            </div>
        </Overlay>
    )
}
