// ==============================================================================
// src/components/estadisticas/TablaHistorialVentas.tsx
// Card del historial de ventas AGRUPADO POR TICKET (orden): cada fila es un
// cobro con su folio, total y ganancia; se expande para ver/editar/anular sus
// renglones (FilaVenta). Incluye buscador (producto o folio), selector de
// orden y paginación.
// ==============================================================================

import { Fragment, useState, type KeyboardEvent } from "react"
import type { Dispatch, SetStateAction } from "react"
import type { Orden } from "@/lib/api"
import Icon from "@/components/ui/Icon"
import Pill from "@/components/ui/Pill"
import FilaVenta from "./FilaVenta"
import PaginacionTabla from "./PaginacionTabla"
import type { EditVenta } from "@/hooks/useEstadisticasUI"
import { fmtMoneda, fmtFecha } from "@/lib/formato"
import { useTenant } from "@/contexts/TenantContext"

/** Etiquetas de los métodos de pago (Fase A de cobro) */
const ETIQUETA_METODO: Record<string, string> = {
    efectivo: "Efectivo",
    tarjeta_debito: "Tarjeta débito",
    tarjeta_credito: "Tarjeta crédito",
    mixto: "Mixto",
}

interface Props {
    totalTickets: number
    ordenesPaginadas: Orden[]
    busquedaVentas: string
    setBusquedaVentas: Dispatch<SetStateAction<string>>
    ordenVentas: string
    setOrdenVentas: Dispatch<SetStateAction<string>>
    paginaActual: number
    setPaginaActual: Dispatch<SetStateAction<number>>
    totalPaginas: number
    isMobile: boolean
    ITEMS_POR_PAGINA: number
    getPaginationRange: (current: number, total: number, mobile: boolean) => (number | "ellipsis")[]
    editando: number | null
    setEditando: Dispatch<SetStateAction<number | null>>
    editVal: EditVenta
    setEditVal: Dispatch<SetStateAction<EditVenta>>
    guardando: boolean
    guardarEdicion: () => void
    setConfirmAnularVentaId: Dispatch<SetStateAction<number | null>>
    ordenEditando: string | null
    setOrdenEditando: Dispatch<SetStateAction<string | null>>
    ordenFecha: string
    setOrdenFecha: Dispatch<SetStateAction<string>>
    ordenMetodo: string
    setOrdenMetodo: Dispatch<SetStateAction<string>>
    iniciarEdicionOrden: (o: Orden) => void
    guardarEdicionOrden: () => void
    setConfirmAnularOrdenId: Dispatch<SetStateAction<string | null>>
}

/** Resume los renglones de una orden en pills "2x Producto" (máx 3 + "+N").
 *  Los renglones de venta libre muestran su descripción ("2x Cereal"). */
function resumenProductos(orden: Orden) {
    const porProducto = new Map<string, number>()
    for (const v of orden.ventas || []) {
        if (v.estado === "Inactivo") continue
        const nombre = v.descripcion || v.producto
        porProducto.set(nombre, (porProducto.get(nombre) || 0) + (v.cantidad || 0))
    }
    const items = [...porProducto.entries()].map(([producto, cantidad]) => ({
        producto,
        cantidad,
        label: `${cantidad % 1 === 0 ? cantidad : cantidad.toFixed(3)}x ${producto}`,
    }))
    return { visibles: items.slice(0, 3), ocultos: Math.max(0, items.length - 3) }
}

export default function TablaHistorialVentas({
    totalTickets,
    ordenesPaginadas,
    busquedaVentas,
    setBusquedaVentas,
    ordenVentas,
    setOrdenVentas,
    paginaActual,
    setPaginaActual,
    totalPaginas,
    isMobile,
    ITEMS_POR_PAGINA,
    getPaginationRange,
    editando,
    setEditando,
    editVal,
    setEditVal,
    guardando,
    guardarEdicion,
    setConfirmAnularVentaId,
    ordenEditando,
    setOrdenEditando,
    ordenFecha,
    setOrdenFecha,
    ordenMetodo,
    setOrdenMetodo,
    iniciarEdicionOrden,
    guardarEdicionOrden,
    setConfirmAnularOrdenId,
}: Props) {
    const { tenant } = useTenant()
    const zona = tenant?.zona_horaria
    const [ordenAbierta, setOrdenAbierta] = useState<string | null>(null)

    /** Enter/Espacio sobre la fila del ticket la expande o colapsa. */
    function alternarConTeclado(e: KeyboardEvent<HTMLTableRowElement>, id: string, abierta: boolean) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            setOrdenAbierta(abierta ? null : id)
        }
    }

    return (
        <div className="card fade-up" style={{ overflow: "hidden" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border-default)", display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 800 }}>Tickets del período</h2>
                    <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)", fontWeight: 600 }}>{totalTickets} ticket(s)</span>
                </div>
                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <div style={{ flex: 1, minWidth: 200, display: "flex", alignItems: "center", gap: 8, background: "var(--surface-sunken)", borderRadius: 10, padding: "0 12px", border: "1px solid var(--border-default)" }}>
                        <Icon name="Search" size={16} color="var(--text-secondary)" />
                        <input
                            type="text"
                            placeholder="Buscar por producto o folio..."
                            aria-label="Buscar tickets por producto o folio"
                            value={busquedaVentas}
                            onChange={e => setBusquedaVentas(e.target.value)}
                            style={{
                                flex: 1,
                                border: "none",
                                background: "transparent",
                                padding: "8px 0",
                                fontSize: "0.82rem",
                                outline: "none",
                                color: "var(--text-primary)"
                            }}
                        />
                        {busquedaVentas && (
                            <button type="button" onClick={() => setBusquedaVentas("")} aria-label="Limpiar búsqueda de tickets" title="Limpiar búsqueda" style={{ background: "none", border: "none", cursor: "pointer", padding: 4, color: "var(--text-secondary)", display: "inline-flex", alignItems: "center" }}>
                                <Icon name="X" size={14} />
                            </button>
                        )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <Icon name="ArrowUpDown" size={16} color="var(--text-secondary)" />
                        <select
                            value={ordenVentas}
                            onChange={e => setOrdenVentas(e.target.value)}
                            aria-label="Ordenar tickets"
                            style={{
                                padding: "8px 12px",
                                borderRadius: 10,
                                border: "1px solid var(--border-default)",
                                background: "var(--surface-sunken)",
                                color: "var(--text-primary)",
                                fontSize: "0.78rem",
                                fontWeight: 600,
                                outline: "none",
                                cursor: "pointer"
                            }}
                        >
                            <option value="fecha-desc">Mas recientes</option>
                            <option value="fecha-asc">Mas antiguos</option>
                            <option value="monto-desc">Mayor monto</option>
                            <option value="monto-asc">Menor monto</option>
                            <option value="ganancia-desc">Mayor ganancia</option>
                        </select>
                    </div>
                </div>
            </div>
            <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
                    <thead>
                        <tr style={{ background: "var(--surface-sunken)", color: "var(--text-secondary)", borderBottom: "1px solid var(--border-default)" }}>
                            {["Ticket", "Fecha", "Productos", "Total", "Ganancia", "Estado", ""].map(h => (
                                <th key={h} style={{ padding: "12px 16px", textAlign: "left", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase" }}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {ordenesPaginadas.map(o => {
                            const anulada = o.estado === "Anulada"
                            const abierta = ordenAbierta === o.id
                            const { visibles, ocultos } = resumenProductos(o)
                            return (
                                <Fragment key={o.id}>
                                    <tr
                                        tabIndex={0}
                                        aria-expanded={abierta}
                                        className="fila-expandible"
                                        onClick={() => setOrdenAbierta(abierta ? null : o.id)}
                                        onKeyDown={e => alternarConTeclado(e, o.id, abierta)}
                                        style={{ borderBottom: "1px solid var(--border-subtle)", opacity: anulada ? 0.6 : 1, background: abierta ? "var(--surface-sunken)" : "transparent" }}
                                    >
                                        <td style={{ padding: "12px 16px", fontWeight: 700 }}>
                                            #{o.n_ticket}
                                            {o.mesa_nombre && (
                                                <span style={{ marginLeft: 6, fontSize: "0.75rem", fontWeight: 800, color: "var(--text-accent-alt)", background: "color-mix(in srgb, var(--text-accent-alt) 14%, transparent)", borderRadius: 6, padding: "2px 6px", whiteSpace: "nowrap" }}>
                                                    {o.mesa_nombre}
                                                </span>
                                            )}
                                        </td>
                                        <td style={{ padding: "12px 16px", color: "var(--text-secondary)" }}>{fmtFecha(o.fecha, zona)}</td>
                                        <td style={{ padding: "12px 16px" }}>
                                            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                                                {visibles.map(it => (
                                                    <Pill key={it.producto} color="gray">{it.label}</Pill>
                                                ))}
                                                {ocultos > 0 && <Pill color="gray">+{ocultos} más</Pill>}
                                                {visibles.length === 0 && <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Sin renglones activos</span>}
                                            </div>
                                        </td>
                                        <td style={{ padding: "12px 16px", fontWeight: 700, color: "var(--text-brand)" }}>{fmtMoneda(o.total || 0)}</td>
                                        <td style={{ padding: "12px 16px" }}><Pill color="green">{fmtMoneda(o.ganancia || 0)}</Pill></td>
                                        <td style={{ padding: "12px 16px" }}>
                                            {anulada ? <Pill color="red">Anulada</Pill> : <Pill color="green">Activa</Pill>}
                                        </td>
                                        <td style={{ padding: "12px 16px", textAlign: "right" }}>
                                            <Icon name={abierta ? "ChevronUp" : "ChevronDown"} size={16} color="var(--text-secondary)" />
                                        </td>
                                    </tr>
                                    {abierta && (
                                        <tr>
                                            <td colSpan={7} style={{ padding: "0 16px 16px", background: "var(--surface-sunken)" }}>
                                                {/* Barra de acciones del ticket: editar fecha + anular */}
                                                <div style={{
                                                    display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10,
                                                    padding: "10px 14px", borderRadius: 10,
                                                    border: "1px solid var(--border-default)",
                                                    background: "var(--surface-card)", marginTop: 4, marginBottom: 8,
                                                }}>
                                                    <Icon name="ReceiptText" size={18} color="var(--text-accent-alt)" />
                                                    {ordenEditando === o.id ? (
                                                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                            <input
                                                                type="date"
                                                                value={ordenFecha}
                                                                onChange={e => setOrdenFecha(e.target.value)}
                                                                className="input-primary"
                                                                style={{ width: 150, padding: "6px 8px", fontSize: "0.8rem" }}
                                                            />
                                                            <select
                                                                value={ordenMetodo}
                                                                onChange={e => setOrdenMetodo(e.target.value)}
                                                                className="input-primary"
                                                                disabled={guardando}
                                                                title="Método de pago del ticket"
                                                                style={{ width: 150, padding: "6px 8px", fontSize: "0.8rem", outline: "none", cursor: "pointer" }}
                                                            >
                                                                <option value="">Sin registrar</option>
                                                                {ordenMetodo === "mixto" && <option value="mixto" disabled>Mixto</option>}
                                                                <option value="efectivo">Efectivo</option>
                                                                <option value="tarjeta_debito">Tarjeta débito</option>
                                                                <option value="tarjeta_credito">Tarjeta crédito</option>
                                                            </select>
                                                                    <button type="button" onClick={guardarEdicionOrden} disabled={guardando} title="Guardar ticket" aria-label="Guardar cambios del ticket" style={{ background: "none", border: "none", cursor: guardando ? "not-allowed" : "pointer", minWidth: 36, minHeight: 36, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                                                                        <Icon name="Save" size={16} color="var(--text-brand)" />
                                                                    </button>
                                                                    <button type="button" onClick={() => setOrdenEditando(null)} disabled={guardando} title="Cancelar" aria-label="Cancelar edición del ticket" style={{ background: "none", border: "none", cursor: "pointer", minWidth: 36, minHeight: 36, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                                                                        <Icon name="X" size={16} color="var(--status-error-text)" />
                                                                    </button>
                                                        </div>
                                                    ) : (
                                                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                            <span style={{ fontSize: "0.8rem", fontWeight: 600 }}>
                                                                {fmtFecha(o.fecha, zona)}
                                                            </span>
                                                            {o.metodo_pago && (
                                                                <Pill color="gray">{ETIQUETA_METODO[o.metodo_pago] || o.metodo_pago}</Pill>
                                                            )}
                                                            {!anulada && (
                                                                <button type="button" onClick={() => iniciarEdicionOrden(o)} title="Editar fecha y pago del ticket" aria-label="Editar fecha y método de pago del ticket" style={{ background: "none", border: "none", cursor: "pointer", minWidth: 36, minHeight: 36, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                                                                    <Icon name="Pencil" size={15} color="var(--text-secondary)" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                    <span style={{ marginLeft: "auto", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                                                        {(o.cantidad_items || 0)} unidad(es)
                                                    </span>
                                                    {!anulada && (
                                                        <button
                                                            type="button"
                                                            onClick={(e) => { e.stopPropagation(); setConfirmAnularOrdenId(o.id) }}
                                                            disabled={guardando}
                                                            style={{
                                                                display: "flex", alignItems: "center", gap: 6,
                                                                padding: "6px 12px", borderRadius: 8, border: "1px solid var(--status-error-main)",
                                                                background: "var(--status-error-bg)", color: "var(--status-error-text)",
                                                                fontWeight: 700, fontSize: "0.75rem", cursor: guardando ? "not-allowed" : "pointer",
                                                            }}
                                                        >
                                                            <Icon name="Trash2" size={14} /> Anular ticket
                                                        </button>
                                                    )}
                                                </div>

                                                <div style={{ border: "1px solid var(--border-default)", borderRadius: 10, overflow: "hidden" }}>
                                                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8rem" }}>
                                                        <thead>
                                                            <tr style={{ color: "var(--text-secondary)" }}>
                                                                {["Renglón", "Fecha", "Producto", "Costo", "Precio", "Ganancia", "Acciones"].map(h => (
                                                                    <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", borderBottom: "1px solid var(--border-default)" }}>{h}</th>
                                                                ))}
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {(o.ventas || []).map(v => (
                                                                <FilaVenta
                                                                    key={v.id}
                                                                    v={v}
                                                                    editando={editando}
                                                                    setEditando={setEditando}
                                                                    editVal={editVal}
                                                                    setEditVal={setEditVal}
                                                                    guardando={guardando}
                                                                    guardarEdicion={guardarEdicion}
                                                                    setConfirmAnularVentaId={setConfirmAnularVentaId}
                                                                />
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            )
                        })}
                        {totalTickets === 0 && (
                            <tr><td colSpan={7} style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)" }}>No hay tickets registrados en este período.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
            <PaginacionTabla
                totalVentas={totalTickets}
                ITEMS_POR_PAGINA={ITEMS_POR_PAGINA}
                paginaActual={paginaActual}
                setPaginaActual={setPaginaActual}
                totalPaginas={totalPaginas}
                isMobile={isMobile}
                getPaginationRange={getPaginationRange}
            />
        </div>
    )
}
