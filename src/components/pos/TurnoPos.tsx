"use client"
// ==============================================================================
// src/components/pos/TurnoPos.tsx
// Corte de caja por turnos DENTRO del POS (antes vivía en Estadísticas, donde
// el cajero lo olvidaba al iniciar una venta):
//  - Chip de estado en la barra superior: "Sin turno" (alerta) o
//    "Turno abierto · $esperado". Abre el diálogo de detalle.
//  - Diálogo: abrir turno con fondo, cerrar con arqueo (contado vs esperado),
//    editar fondo y corregir arqueos del historial.
//  - Aviso automático al agregar el primer artículo si no hay turno abierto:
//    ofrece abrirlo o continuar sin turno (no bloquea la venta).
// ==============================================================================

import { useEffect, useState } from "react"
import Icon from "@/components/ui/Icon"
import { Modal } from "@/components/ui/Modal"
import { CargandoBloque } from "@/components/ui/Loader"
import { useTurnos } from "@/hooks/useTurnos"
import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { fmtMoneda, fmtFechaHora } from "@/lib/formato"

interface Props {
    /** true cuando hay artículos en el ticket o se está cobrando una mesa */
    carritoActivo?: boolean
}

/**
 * Guardia de permiso `turnos`: sin él (p. ej. el Mesero) el componente no se
 * monta, así no consulta /turnos, no muestra el chip ni ofrece "abrir turno"
 * al agregar el primer artículo. El backend también exige el permiso.
 */
export default function TurnoPos(props: Props) {
    const { puede } = useEmpleado()
    if (!puede("turnos")) return null
    return <TurnoPosContenido {...props} />
}

function TurnoPosContenido({ carritoActivo = false }: Props) {
    const { tenant } = useTenant()
    const zona = tenant?.zona_horaria
    const { turnoAbierto, historial, cargando, abrir, cerrar, editar } = useTurnos()

    const [detalleAbierto, setDetalleAbierto] = useState(false)
    const [avisoAbierto, setAvisoAbierto] = useState(false)
    const [avisoDescartado, setAvisoDescartado] = useState(false)

    const [apertura, setApertura] = useState("")
    const [contado, setContado] = useState("")
    const [notas, setNotas] = useState("")
    const [ocupado, setOcupado] = useState(false)
    const [editandoFondo, setEditandoFondo] = useState(false)
    const [fondoEdit, setFondoEdit] = useState("")
    const [editandoTurnoId, setEditandoTurnoId] = useState<string | null>(null)
    const [contadoEdit, setContadoEdit] = useState("")
    const [notasEdit, setNotasEdit] = useState("")

    // Aviso al iniciar una venta sin turno abierto. Si el cajero elige seguir
    // sin turno no se repite hasta que vacíe el ticket (próxima venta).
    useEffect(() => {
        if (!carritoActivo) {
            setAvisoDescartado(false)
            setAvisoAbierto(false)
            return
        }
        if (!cargando && !turnoAbierto && !avisoDescartado && !detalleAbierto && !avisoAbierto) {
            setAvisoAbierto(true)
        }
    }, [carritoActivo, cargando, turnoAbierto, avisoDescartado, detalleAbierto, avisoAbierto])

    async function manejarAbrir() {
        if (ocupado) return
        setOcupado(true)
        const ok = await abrir(parseFloat(apertura.replace(",", ".")) || 0)
        setOcupado(false)
        if (ok) {
            setApertura("")
            setAvisoAbierto(false)
        }
    }

    async function manejarCerrar() {
        if (!turnoAbierto || ocupado) return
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

    function seguirSinTurno() {
        setAvisoAbierto(false)
        setAvisoDescartado(true)
    }

    const chipAbierto = Boolean(turnoAbierto) && !cargando

    return (
        <>
            {/* ── Botón de turno en la barra superior ──
                Sin turno es una acción ("Abrir turno"), no un estado pasivo. */}
            <button
                type="button"
                className={`pos-turno-chip${chipAbierto ? " is-abierto" : " is-sin-turno"}`}
                onClick={() => setDetalleAbierto(true)}
                title={chipAbierto ? "Ver turno de caja abierto" : "Abrir turno de caja"}
                aria-label={chipAbierto ? "Turno de caja abierto. Ver detalle" : "Abrir turno de caja"}
            >
                <Icon name={chipAbierto ? "Lock" : "LockOpen"} size={13} />
                <span className="pos-turno-chip-texto">
                    {cargando
                        ? "Turno…"
                        : turnoAbierto
                            ? `Turno abierto · ${fmtMoneda(Number(turnoAbierto.efectivo_esperado ?? 0))}`
                            : "Abrir turno"}
                </span>
            </button>

            {/* ── Aviso al agregar el primer artículo sin turno ── */}
            {avisoAbierto && !turnoAbierto && (
                <Modal open onClose={seguirSinTurno} labelledBy="pos-aviso-turno-titulo" maxWidth={420} sheet>
                    <div className="ui-modal-head">
                        <h2 id="pos-aviso-turno-titulo" style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                            <Icon name="LockOpen" size={18} color="#b45309" /> ¿Abrir turno de caja?
                        </h2>
                        <button type="button" className="ui-modal-close" onClick={seguirSinTurno} aria-label="Cerrar aviso">
                            <Icon name="X" size={18} />
                        </button>
                    </div>
                    <div className="ui-modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        <p style={{ margin: 0, fontSize: "0.84rem", color: "var(--text-main)", fontWeight: 600, lineHeight: 1.45 }}>
                            Aún no hay un turno abierto. Si abres caja ahora, las ventas de este ticket quedarán asociadas al turno y el corte de caja será exacto.
                        </p>
                        <div className="gasto-campo">
                            <label htmlFor="pos-turno-fondo-aviso">Fondo de caja ($)</label>
                            <input
                                id="pos-turno-fondo-aviso"
                                type="number"
                                min="0"
                                step="0.01"
                                inputMode="decimal"
                                className="input-primary"
                                placeholder="0.00"
                                value={apertura}
                                onChange={e => setApertura(e.target.value)}
                                autoFocus
                            />
                        </div>
                    </div>
                    <div className="ui-modal-foot">
                        <button type="button" className="btn-ghost" onClick={seguirSinTurno} disabled={ocupado}>
                            Seguir sin turno
                        </button>
                        <button type="button" className="btn-primary" onClick={manejarAbrir} disabled={ocupado} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <Icon name="Play" size={15} /> {ocupado ? "Abriendo…" : "Abrir turno"}
                        </button>
                    </div>
                </Modal>
            )}

            {/* ── Diálogo de detalle del turno ── */}
            {detalleAbierto && (
                <Modal open onClose={() => setDetalleAbierto(false)} labelledBy="pos-turno-titulo" maxWidth={640} sheet>
                    <div className="ui-modal-head">
                        <h2 id="pos-turno-titulo" style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
                            <Icon name="HandCoins" size={18} color="var(--primary-mid)" /> Turno de caja
                        </h2>
                        <button type="button" className="ui-modal-close" onClick={() => setDetalleAbierto(false)} aria-label="Cerrar">
                            <Icon name="X" size={18} />
                        </button>
                    </div>
                    <div className="ui-modal-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                        {cargando ? (
                            <CargandoBloque mensaje="Cargando turnos…" tamano="sm" compacto style={{ padding: 12 }} />
                        ) : turnoAbierto ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                    <span className="turno-estado is-abierto"><span className="pos-turno-dot" aria-hidden /> Turno abierto</span>
                                    <span style={{ fontSize: "0.74rem", color: "var(--text-muted)", fontWeight: 600 }}>
                                        desde {fmtFechaHora(turnoAbierto.abierta_en, zona)}
                                    </span>
                                </div>

                                <div className="turno-resumen-grid">
                                    <div className="turno-resumen-item">
                                        <span>Fondo de caja</span>
                                        {editandoFondo ? (
                                            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                                <input
                                                    type="number" min="0" step="0.01" value={fondoEdit} autoFocus
                                                    aria-label="Editar fondo de caja"
                                                    onChange={e => setFondoEdit(e.target.value)}
                                                    onKeyDown={e => { if (e.key === "Enter") guardarFondo() }}
                                                    className="input-primary" style={{ width: 94, padding: "5px 8px", fontSize: "0.82rem" }}
                                                />
                                                <button type="button" className="gasto-mov-btn is-ok" onClick={guardarFondo} disabled={ocupado} title="Guardar fondo" aria-label="Guardar fondo">
                                                    <Icon name="Save" size={14} />
                                                </button>
                                                <button type="button" className="gasto-mov-btn" onClick={() => setEditandoFondo(false)} disabled={ocupado} title="Cancelar" aria-label="Cancelar">
                                                    <Icon name="X" size={14} />
                                                </button>
                                            </div>
                                        ) : (
                                            <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                                {fmtMoneda(Number(turnoAbierto.monto_apertura))}
                                                <button
                                                    type="button"
                                                    onClick={() => { setFondoEdit(String(turnoAbierto.monto_apertura)); setEditandoFondo(true) }}
                                                    title="Editar fondo de caja" aria-label="Editar fondo de caja"
                                                    style={{ background: "none", border: "none", cursor: "pointer", padding: 2, display: "inline-flex" }}
                                                >
                                                    <Icon name="Pencil" size={12} color="var(--text-muted)" />
                                                </button>
                                            </strong>
                                        )}
                                    </div>
                                    <div className="turno-resumen-item">
                                        <span>Órdenes</span>
                                        <strong>{turnoAbierto.num_ordenes}</strong>
                                    </div>
                                    <div className="turno-resumen-item">
                                        <span>Vendido</span>
                                        <strong>{fmtMoneda(Number(turnoAbierto.total_turno))}</strong>
                                    </div>
                                    <div className="turno-resumen-item is-destacado">
                                        <span>Efectivo esperado</span>
                                        <strong>{fmtMoneda(Number(turnoAbierto.efectivo_esperado))}</strong>
                                    </div>
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 4 }}>
                                    <p style={{ margin: 0, fontSize: "0.7rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--text-muted)" }}>
                                        Cerrar turno con arqueo
                                    </p>
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
                                        <input
                                            type="number" min="0" step="0.01" inputMode="decimal" value={contado}
                                            onChange={e => setContado(e.target.value)} placeholder="Efectivo contado $"
                                            aria-label="Efectivo contado" className="input-primary" style={{ fontSize: "0.86rem" }}
                                        />
                                        <input
                                            value={notas} onChange={e => setNotas(e.target.value)} placeholder="Notas (opcional)"
                                            aria-label="Notas del cierre" className="input-primary" style={{ fontSize: "0.86rem" }}
                                        />
                                    </div>
                                    <button type="button" className="btn-primary" onClick={manejarCerrar} disabled={ocupado || contado === ""} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                                        <Icon name="Lock" size={14} /> {ocupado ? "Cerrando…" : "Cerrar turno"}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                <span className="turno-estado is-sin-turno"><span className="pos-turno-dot" aria-hidden /> Sin turno abierto</span>
                                <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-muted)", fontWeight: 600 }}>
                                    Abre un turno antes de empezar a vender para que el corte de caja registre el fondo y el efectivo esperado.
                                </p>
                                <div style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
                                    <div className="gasto-campo" style={{ flex: "1 1 150px" }}>
                                        <label htmlFor="pos-turno-fondo">Fondo de caja ($)</label>
                                        <input
                                            id="pos-turno-fondo" type="number" min="0" step="0.01" inputMode="decimal"
                                            className="input-primary" placeholder="0.00" value={apertura}
                                            onChange={e => setApertura(e.target.value)}
                                            onKeyDown={e => { if (e.key === "Enter") manejarAbrir() }}
                                        />
                                    </div>
                                    <button type="button" className="btn-primary" onClick={manejarAbrir} disabled={ocupado} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                        <Icon name="Play" size={14} /> {ocupado ? "Abriendo…" : "Abrir turno"}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Historial de cortes cerrados */}
                        {historial.length > 0 && (
                            <div>
                                <p style={{ margin: "0 0 8px", fontSize: "0.7rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.4, color: "var(--text-muted)" }}>
                                    Cortes recientes
                                </p>
                                <div style={{ overflowX: "auto", border: "1px solid var(--border-light)", borderRadius: 12 }}>
                                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.76rem", minWidth: 560 }}>
                                        <thead>
                                            <tr style={{ color: "var(--text-muted)", background: "var(--bg-card2)" }}>
                                                {["Abierto", "Cerrado", "Fondo", "Esperado", "Contado", "Diferencia", "Notas", ""].map((h, i) => (
                                                    <th key={h || i} style={{ padding: "8px 10px", textAlign: "left", fontWeight: 700, fontSize: "0.62rem", textTransform: "uppercase", whiteSpace: "nowrap" }}>{h}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {historial.slice(0, 8).map(t => (
                                                <tr key={t.id} style={{ borderTop: "1px solid var(--border-light)" }}>
                                                    <td style={{ padding: "7px 10px", whiteSpace: "nowrap" }}>{fmtFechaHora(t.abierta_en, zona)}</td>
                                                    <td style={{ padding: "7px 10px", whiteSpace: "nowrap" }}>{t.cerrada_en ? fmtFechaHora(t.cerrada_en, zona) : "—"}</td>
                                                    <td style={{ padding: "7px 10px", whiteSpace: "nowrap" }}>{fmtMoneda(Number(t.monto_apertura))}</td>
                                                    <td style={{ padding: "7px 10px", whiteSpace: "nowrap" }}>{fmtMoneda(Number(t.efectivo_esperado ?? 0))}</td>
                                                    {editandoTurnoId === t.id ? (
                                                        <td style={{ padding: "7px 10px" }}>
                                                            <input
                                                                type="number" min="0" step="0.01" value={contadoEdit} autoFocus
                                                                aria-label="Efectivo contado"
                                                                onChange={e => setContadoEdit(e.target.value)}
                                                                onKeyDown={e => { if (e.key === "Enter") guardarArqueo(t.id) }}
                                                                className="input-primary" style={{ width: 88, padding: "5px 8px", fontSize: "0.76rem" }}
                                                            />
                                                        </td>
                                                    ) : (
                                                        <td style={{ padding: "7px 10px", whiteSpace: "nowrap" }}>{fmtMoneda(Number(t.efectivo_contado ?? 0))}</td>
                                                    )}
                                                    <td style={{ padding: "7px 10px", whiteSpace: "nowrap", fontWeight: 800, color: (t.diferencia ?? 0) === 0 ? "var(--text-muted)" : (t.diferencia ?? 0) > 0 ? "var(--success-text)" : "var(--error-text)" }}>
                                                        {(t.diferencia ?? 0) >= 0 ? "+" : ""}{fmtMoneda(t.diferencia ?? 0)}
                                                    </td>
                                                    {editandoTurnoId === t.id ? (
                                                        <td style={{ padding: "7px 10px" }}>
                                                            <input
                                                                value={notasEdit} onChange={e => setNotasEdit(e.target.value)}
                                                                onKeyDown={e => { if (e.key === "Enter") guardarArqueo(t.id) }}
                                                                placeholder={t.notas || "Notas"} aria-label="Notas del arqueo"
                                                                className="input-primary" style={{ width: 140, padding: "5px 8px", fontSize: "0.76rem" }}
                                                            />
                                                        </td>
                                                    ) : (
                                                        <td style={{ padding: "7px 10px", color: "var(--text-muted)" }}>{t.notas || "—"}</td>
                                                    )}
                                                    <td style={{ padding: "7px 10px", whiteSpace: "nowrap" }}>
                                                        {editandoTurnoId === t.id ? (
                                                            <span style={{ display: "inline-flex", gap: 4 }}>
                                                                <button type="button" className="gasto-mov-btn is-ok" onClick={() => guardarArqueo(t.id)} disabled={ocupado} title="Guardar corrección" aria-label="Guardar corrección">
                                                                    <Icon name="Save" size={14} />
                                                                </button>
                                                                <button type="button" className="gasto-mov-btn" onClick={() => setEditandoTurnoId(null)} disabled={ocupado} title="Cancelar" aria-label="Cancelar">
                                                                    <Icon name="X" size={14} />
                                                                </button>
                                                            </span>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                className="gasto-mov-btn"
                                                                onClick={() => { setContadoEdit(String(t.efectivo_contado ?? 0)); setNotasEdit(t.notas || ""); setEditandoTurnoId(t.id) }}
                                                                title={t.notas?.includes("Arqueo corregido") ? "Arqueo ya corregido — editar de nuevo" : "Corregir arqueo (contado/notas)"}
                                                                aria-label="Corregir arqueo"
                                                            >
                                                                <Icon name="Pencil" size={14} />
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                </Modal>
            )}
        </>
    )
}
