// ==============================================================================
// src/components/estadisticas/CardTurnos.tsx
// Corte de caja por turnos (Fase C): estado del turno abierto (esperado en
// vivo), cierre con arqueo (contar cajón vs esperado → diferencia) e historial
// de cortes cerrados.
// ==============================================================================

import { useState } from "react"
import Icon from "@/components/ui/Icon"
import { CargandoBloque } from "@/components/ui/Loader"
import { useTurnos } from "@/hooks/useTurnos"
import { useTenant } from "@/contexts/TenantContext"
import { fmtMoneda, fmtFechaHora } from "@/lib/formato"

export default function CardTurnos() {
    const { tenant } = useTenant()
    const zona = tenant?.zona_horaria
    const { turnoAbierto, historial, cargando, abrir, cerrar, editar } = useTurnos()
    const [apertura, setApertura] = useState("")
    const [contado, setContado] = useState("")
    const [notas, setNotas] = useState("")
    const [ocupado, setOcupado] = useState(false)
    // Edición del fondo del turno abierto
    const [editandoFondo, setEditandoFondo] = useState(false)
    const [fondoEdit, setFondoEdit] = useState("")
    // Corrección de arqueo (turno cerrado): contado + notas re-editables
    const [editandoTurnoId, setEditandoTurnoId] = useState<string | null>(null)
    const [contadoEdit, setContadoEdit] = useState("")
    const [notasEdit, setNotasEdit] = useState("")

    async function manejarAbrir() {
        setOcupado(true)
        const ok = await abrir(parseFloat(apertura.replace(",", ".")) || 0)
        if (ok) setApertura("")
        setOcupado(false)
    }

    async function manejarCerrar() {
        if (!turnoAbierto) return
        const contadoNum = parseFloat(contado.replace(",", "."))
        if (isNaN(contadoNum) || contadoNum < 0) return
        setOcupado(true)
        await cerrar(turnoAbierto.id, contadoNum, notas.trim() || undefined)
        setContado(""); setNotas("")
        setOcupado(false)
    }

    async function guardarFondo() {
        const num = parseFloat(fondoEdit.replace(",", "."))
        if (isNaN(num) || num < 0 || !turnoAbierto) { setEditandoFondo(false); return }
        setOcupado(true)
        await editar(turnoAbierto.id, { monto_apertura: num })
        setOcupado(false); setEditandoFondo(false)
    }

    async function guardarArqueo(turnoId: string) {
        const num = parseFloat(contadoEdit.replace(",", "."))
        if (isNaN(num) || num < 0) return
        setOcupado(true)
        await editar(turnoId, { efectivo_contado: num, notas: notasEdit.trim() || null })
        setOcupado(false); setEditandoTurnoId(null); setContadoEdit(""); setNotasEdit("")
    }

    return (
        <div className="card fade-up" style={{ padding: "16px 20px", marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                    <Icon name="HandCoins" size={18} color="var(--primary-alter)" /> Corte de Caja (Turnos)
                </h2>
            </div>

            {cargando ? (
                <CargandoBloque mensaje="Cargando turnos…" tamano="sm" compacto style={{ padding: 8 }} />
            ) : turnoAbierto ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-end" }}>
                    <div style={{ flex: "1 1 200px" }}>
                        <p style={{ margin: "0 0 4px", fontSize: "0.65rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                            Turno abierto · {fmtFechaHora(turnoAbierto.abierta_en, zona)}
                        </p>
                        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center", fontSize: "0.78rem", fontWeight: 600 }}>
                            {editandoFondo ? (
                                <>
                                    <input type="number" min="0" step="0.01" value={fondoEdit} autoFocus
                                        onChange={e => setFondoEdit(e.target.value)}
                                        onKeyDown={e => e.key === "Enter" && guardarFondo()}
                                        style={{ width: 90, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border-primary)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", fontWeight: 600, fontSize: "0.78rem" }} />
                                    <button onClick={guardarFondo} disabled={ocupado} title="Guardar fondo" style={{ background: "none", border: "none", cursor: "pointer" }}>
                                        <Icon name="Save" size={13} color="var(--primary-dark)" />
                                    </button>
                                    <button onClick={() => setEditandoFondo(false)} disabled={ocupado} title="Cancelar" style={{ background: "none", border: "none", cursor: "pointer" }}>
                                        <Icon name="X" size={13} color="#b71c1c" />
                                    </button>
                                </>
                            ) : (
                                <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                    Fondo: <b>{fmtMoneda(Number(turnoAbierto.monto_apertura))}</b>
                                    <button onClick={() => { setFondoEdit(String(turnoAbierto.monto_apertura)); setEditandoFondo(true) }} title="Editar fondo de caja" style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}>
                                        <Icon name="Pencil" size={12} color="var(--text-muted)" />
                                    </button>
                                </span>
                            )}
                            <span>Órdenes: <b>{turnoAbierto.num_ordenes}</b></span>
                            <span>Vendido: <b>{fmtMoneda(Number(turnoAbierto.total_turno))}</b></span>
                            <span>Efectivo esperado: <b style={{ color: "var(--primary-dark)" }}>{fmtMoneda(Number(turnoAbierto.efectivo_esperado))}</b></span>
                        </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <input type="number" min="0" step="0.01" value={contado} onChange={e => setContado(e.target.value)}
                            placeholder="Efectivo contado $" style={{ width: 150, padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border-primary)", background: "var(--bg-card2)", color: "var(--text-main)", outline: "none", fontWeight: 600, fontSize: "0.8rem" }} />
                        <input value={notas} onChange={e => setNotas(e.target.value)} placeholder="Notas (opcional)"
                            style={{ width: 170, padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border-primary)", background: "var(--bg-card2)", color: "var(--text-main)", outline: "none", fontSize: "0.8rem" }} />
                        <button className="btn-primary" onClick={manejarCerrar} disabled={ocupado || contado === ""}>
                            <Icon name="Lock" size={14} /> Cerrar turno
                        </button>
                    </div>
                </div>
            ) : (
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 600 }}>No hay turno abierto. Fondo de caja:</span>
                    <input type="number" min="0" step="0.01" value={apertura} onChange={e => setApertura(e.target.value)} placeholder="0.00"
                        style={{ width: 120, padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border-primary)", background: "var(--bg-card2)", color: "var(--text-main)", outline: "none", fontWeight: 600, fontSize: "0.8rem" }} />
                    <button className="btn-primary" onClick={manejarAbrir} disabled={ocupado}>
                        <Icon name="Play" size={14} /> Abrir turno
                    </button>
                </div>
            )}

            {/* Historial de cortes cerrados */}
            {historial.length > 0 && (
                <div style={{ marginTop: 14, overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.78rem" }}>
                        <thead>
                            <tr style={{ color: "var(--text-muted)", borderBottom: "1px solid var(--border-primary)" }}>
                                {["Abierto", "Cerrado", "Fondo", "Efectivo esperado", "Contado", "Diferencia", "Notas", ""].map((h, i) => (
                                    <th key={h || i} style={{ padding: "6px 10px", textAlign: "left", fontWeight: 700, fontSize: "0.62rem", textTransform: "uppercase" }}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {historial.slice(0, 8).map(t => (
                                <tr key={t.id} style={{ borderBottom: "1px solid var(--border-light)" }}>
                                    <td style={{ padding: "6px 10px" }}>{fmtFechaHora(t.abierta_en, zona)}</td>
                                    <td style={{ padding: "6px 10px" }}>{t.cerrada_en ? fmtFechaHora(t.cerrada_en, zona) : "—"}</td>
                                    <td style={{ padding: "6px 10px" }}>{fmtMoneda(Number(t.monto_apertura))}</td>
                                    <td style={{ padding: "6px 10px" }}>{fmtMoneda(Number(t.efectivo_esperado ?? 0))}</td>
                                    {editandoTurnoId === t.id ? (
                                        <td style={{ padding: "6px 10px" }}>
                                            <input type="number" min="0" step="0.01" value={contadoEdit} autoFocus
                                                onChange={e => setContadoEdit(e.target.value)}
                                                onKeyDown={e => e.key === "Enter" && guardarArqueo(t.id)}
                                                style={{ width: 90, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border-primary)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", fontWeight: 600, fontSize: "0.75rem" }} />
                                        </td>
                                    ) : (
                                        <td style={{ padding: "6px 10px" }}>{fmtMoneda(Number(t.efectivo_contado ?? 0))}</td>
                                    )}
                                    <td style={{ padding: "6px 10px", fontWeight: 800, color: (t.diferencia ?? 0) === 0 ? "var(--text-muted)" : (t.diferencia ?? 0) > 0 ? "#2e7d32" : "#b71c1c" }}>
                                        {(t.diferencia ?? 0) >= 0 ? "+" : ""}{fmtMoneda(t.diferencia ?? 0)}
                                    </td>
                                    {editandoTurnoId === t.id ? (
                                        <td style={{ padding: "6px 10px" }}>
                                            <input value={notasEdit}
                                                onChange={e => setNotasEdit(e.target.value)}
                                                onKeyDown={e => e.key === "Enter" && guardarArqueo(t.id)}
                                                placeholder={t.notas || "Notas"}
                                                style={{ width: 150, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border-primary)", background: "var(--bg-card)", color: "var(--text-main)", outline: "none", fontSize: "0.75rem" }} />
                                        </td>
                                    ) : (
                                        <td style={{ padding: "6px 10px", color: "var(--text-muted)" }}>{t.notas || "—"}</td>
                                    )}
                                    <td style={{ padding: "6px 10px", whiteSpace: "nowrap" }}>
                                        {editandoTurnoId === t.id ? (
                                            <>
                                                <button onClick={() => guardarArqueo(t.id)} disabled={ocupado} title="Guardar corrección" style={{ background: "none", border: "none", cursor: "pointer" }}>
                                                    <Icon name="Save" size={14} color="var(--primary-dark)" />
                                                </button>
                                                <button onClick={() => setEditandoTurnoId(null)} disabled={ocupado} title="Cancelar" style={{ background: "none", border: "none", cursor: "pointer" }}>
                                                    <Icon name="X" size={14} color="#b71c1c" />
                                                </button>
                                            </>
                                        ) : (
                                            <button onClick={() => { setContadoEdit(String(t.efectivo_contado ?? 0)); setNotasEdit(t.notas || ""); setEditandoTurnoId(t.id) }}
                                                title={t.notas?.includes("Arqueo corregido") ? "Arqueo ya corregido — editar de nuevo" : "Corregir arqueo (contado/notas)"}
                                                style={{ background: "none", border: "none", cursor: "pointer" }}>
                                                <Icon name="Pencil" size={13} color={t.notas?.includes("Arqueo corregido") ? "var(--success-main)" : "var(--text-muted)"} />
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    )
}
