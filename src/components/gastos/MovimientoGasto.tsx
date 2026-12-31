// ==============================================================================
// src/components/gastos/MovimientoGasto.tsx
// Fila de movimiento de gasto con diseño responsivo por CSS Grid:
//  - Escritorio: Fecha | Descripción y categoría | Monto | Estado | Acciones
//  - Móvil: dos bloques (fecha + monto arriba, descripción al centro y
//    estado + acciones abajo) sin scroll horizontal.
// Soporta edición inline (categoría, descripción, monto) y las acciones según
// el estado: confirmar/descartar si está pendiente; editar/eliminar si no.
// ==============================================================================

import type { Gasto } from "@/lib/api"
import Icon from "@/components/ui/Icon"
import { fmtMoneda } from "@/lib/formato"
import type { AccionesFilaGasto } from "./tipos"

interface Props extends AccionesFilaGasto {
    g: Gasto
    /** Modo análisis: oculta las acciones por fila (editar, confirmar, eliminar). */
    soloLectura?: boolean
}

function estadoBadge(estado?: string) {
    switch ((estado || "").toLowerCase()) {
        case "pendiente":
            return { label: "Pendiente", bg: "var(--status-warning-bg)", color: "var(--status-warning-text)" }
        case "descartado":
            return { label: "Descartado", bg: "var(--surface-sunken)", color: "var(--text-secondary)" }
        default:
            return { label: "Pagado", bg: "var(--status-success-bg)", color: "var(--status-success-text)" }
    }
}

function fechaCorta(fecha?: string): string {
    const dia = (fecha || "").split("T")[0]
    if (!dia) return "—"
    const [a, m, d] = dia.split("-")
    return `${d}/${m}/${a?.slice(2) ?? ""}`
}

export default function MovimientoGasto({
    g,
    soloLectura = false,
    editandoId,
    editMonto,
    setEditMonto,
    editCategoria,
    setEditCategoria,
    editDescripcion,
    setEditDescripcion,
    categoriasGasto,
    onGuardarEdicion,
    onCancelarEdicion,
    onConfirmar,
    onIniciarEdicion,
    onSolicitarDescartar,
    onSolicitarEliminar,
}: Props) {
    const estado = (g.estado || "").toLowerCase()
    const esPendiente = estado === "pendiente"
    const esDescartado = estado === "descartado"
    const editando = editandoId === g.id
    const badge = estadoBadge(g.estado)

    return (
        <div className={`gasto-mov${esPendiente ? " is-pendiente" : ""}${esDescartado ? " is-descartado" : ""}`}>
            <span className="gasto-mov-fecha">{fechaCorta(g.fecha)}</span>

            <div className="gasto-mov-main">
                {editando ? (
                    <div className="gasto-mov-edit">
                        <input
                            type="text"
                            className="input-primary"
                            aria-label="Descripción del gasto"
                            value={editDescripcion}
                            onChange={e => setEditDescripcion(e.target.value)}
                        />
                        <select
                            className="input-primary"
                            aria-label="Categoría del gasto"
                            value={editCategoria}
                            onChange={e => setEditCategoria(e.target.value)}
                        >
                            {categoriasGasto.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>
                ) : (
                    <>
                        <span className="gasto-mov-desc">{g.descripcion}</span>
                        <span className="gasto-mov-cat">{g.categoria}</span>
                    </>
                )}
            </div>

            <div className="gasto-mov-monto">
                {editando ? (
                    <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        className="input-primary"
                        aria-label="Monto del gasto"
                        value={editMonto}
                        onChange={e => setEditMonto(e.target.value)}
                    />
                ) : (
                    <span className={esPendiente ? "monto-pendiente" : "monto-pagado"}>−{fmtMoneda(g.monto)}</span>
                )}
            </div>

            <div className="gasto-mov-estado">
                <span className="gasto-badge" style={{ background: badge.bg, color: badge.color }}>
                    {esPendiente && <Icon name="Timer" size={12} />}
                    {badge.label}
                </span>
            </div>

            <div className="gasto-mov-acciones">
                {soloLectura ? null : editando ? (
                    <>
                        <button type="button" className="gasto-mov-btn is-ok" onClick={() => onGuardarEdicion(g.id)} title="Guardar cambios" aria-label="Guardar cambios">
                            <Icon name="Check" size={16} />
                        </button>
                        <button type="button" className="gasto-mov-btn" onClick={onCancelarEdicion} title="Cancelar" aria-label="Cancelar edición">
                            <Icon name="X" size={16} />
                        </button>
                    </>
                ) : esPendiente ? (
                    <>
                        <button type="button" className="gasto-mov-btn is-ok" onClick={() => onConfirmar(g.id)} title="Confirmar pago" aria-label="Confirmar pago">
                            <Icon name="Check" size={16} />
                        </button>
                        <button type="button" className="gasto-mov-btn" onClick={() => onSolicitarDescartar(g.id)} title="Descartar gasto" aria-label="Descartar gasto">
                            <Icon name="X" size={16} />
                        </button>
                    </>
                ) : (
                    <>
                        <button type="button" className="gasto-mov-btn" onClick={() => onIniciarEdicion(g)} title="Editar gasto" aria-label="Editar gasto">
                            <Icon name="Pencil" size={16} />
                        </button>
                        <button type="button" className="gasto-mov-btn is-danger" onClick={() => onSolicitarEliminar(g.id)} title="Eliminar gasto" aria-label="Eliminar gasto">
                            <Icon name="Trash2" size={16} />
                        </button>
                    </>
                )}
            </div>
        </div>
    )
}
