"use client"
// ==============================================================================
// src/components/estadisticas/crm/CarteraView.tsx
// Sub-pestaña "Clientes": cartera primero. Incluye 3 cifras compactas,
// buscador + acciones, segmentos como filtros rápidos y la lista de clientes:
// tabla de 6 columnas en escritorio y tarjetas apiladas en móvil.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import SlidingPills from "@/components/ui/SlidingPills"
import { CargandoBloque } from "@/components/ui/Loader"
import type { Cliente, LtvCliente, ResumenClientes, Segmento } from "@/types"
import { fmtMoneda, fmtPuntos, fmtFecha as fmtFechaNegocio } from "@/lib/formato"
import EstadoError from "../EstadoError"
import { CardKpi, ChipEtiqueta } from "./crmUi"

const SEGMENTO_TODOS = "__todos__"

const fmtDinero = (n: number) => fmtMoneda(n)

interface Props {
    clientes: Cliente[]
    clientesFiltrados: Cliente[]
    cargando: boolean
    /** La carga de la cartera falló: mostrar error + reintentar, no "no hay clientes". */
    error?: boolean
    onReintentar?: () => void
    stats: ResumenClientes | null
    segmentos: Segmento[]
    segmentoSel: string | null
    setSegmentoSel: (id: string | null) => void
    segmentoActual: Segmento | undefined
    busqueda: string
    setBusqueda: (v: string) => void
    incluirInactivos: boolean
    setIncluirInactivos: (v: boolean) => void
    copiarContactos: () => void
    abrirNuevo: () => void
    onAbrirFicha: (id: string) => void
    onAbrirPuntos: (cliente: Cliente) => void
    ltvMap: Map<string, LtvCliente>
    valorPunto: number
    zona?: string
    esMovil: boolean
}

export default function CarteraView({
    clientes,
    clientesFiltrados,
    cargando,
    error,
    onReintentar,
    stats,
    segmentos,
    segmentoSel,
    setSegmentoSel,
    segmentoActual,
    busqueda,
    setBusqueda,
    incluirInactivos,
    setIncluirInactivos,
    copiarContactos,
    abrirNuevo,
    onAbrirFicha,
    onAbrirPuntos,
    ltvMap,
    valorPunto,
    zona,
    esMovil,
}: Props) {
    const mensajeVacio = segmentoActual
        ? "No hay clientes en este segmento con los filtros activos."
        : busqueda
            ? "Sin resultados para tu búsqueda."
            : "Aún no hay clientes. Agrega el primero con el botón «Añadir cliente»."

    return (
        <div>
            {/* Resumen compacto: 3 cifras clave, no una pared de 6 tarjetas */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10, marginBottom: 14 }}>
                <CardKpi
                    label="Clientes activos"
                    valor={`${stats?.clientes_activos ?? 0}`}
                    detalle={`${stats?.clientes_total ?? 0} registrados en total`}
                    borde="rgb(var(--chart-1))"
                    ayuda="Clientes que pueden comprar hoy. Los dados de baja no cuentan aquí."
                />
                <CardKpi
                    label="Nuevos en el período"
                    valor={`${stats?.clientes_nuevos_periodo ?? 0}`}
                    detalle={`${(stats?.pct_recurrentes ?? 0).toFixed(0)}% ya volvió a comprar`}
                    borde="rgb(var(--chart-2))"
                    ayuda="Clientes creados dentro del período elegido. El porcentaje indica cuántos de la cartera ya repitieron compra."
                />
                <CardKpi
                    label="Ventas identificadas"
                    valor={`${(stats?.pct_identificadas ?? 0).toFixed(0)}%`}
                    detalle={`${stats?.tickets_identificadas ?? 0} de ${stats?.tickets_total ?? 0} tickets`}
                    borde="rgb(var(--chart-3))"
                    ayuda="Porcentaje de tickets del período cobrados con un cliente registrado. El resto son ventas sin cliente asociado."
                />
            </div>

            {/* Barra de herramientas: búsqueda + acciones + filtros de segmento */}
            <div className="card" style={{ padding: "14px 18px", marginBottom: 12 }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 220px", minWidth: 200 }}>
                        <Icon name="Search" size={16} color="var(--text-secondary)" />
                        <input
                            value={busqueda}
                            onChange={e => setBusqueda(e.target.value)}
                            placeholder="Buscar por nombre, número o correo…"
                            style={{
                                width: "100%", fontSize: "0.8rem", padding: "8px 12px",
                                borderRadius: 10, border: "1px solid var(--border-default)",
                                background: "var(--surface-sunken)", color: "var(--text-primary)", outline: "none",
                            }}
                        />
                    </div>
                    <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.76rem", fontWeight: 600, color: "var(--text-secondary)", cursor: "pointer" }}>
                        <input type="checkbox" checked={incluirInactivos} onChange={e => setIncluirInactivos(e.target.checked)} />
                        Incluir dados de baja
                    </label>
                    <button
                        type="button"
                        className="btn-ghost"
                        onClick={copiarContactos}
                        title="Copia los contactos de la lista filtrada (el segmento activo si hay alguno): campañas de WhatsApp o pegar en Excel"
                        style={{ display: "flex", alignItems: "center", gap: 6 }}
                    >
                        <Icon name="Contact" size={15} /> Copiar contactos
                    </button>
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={abrirNuevo}
                        style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                        <Icon name="UserPlus" size={16} /> Añadir cliente
                    </button>
                </div>

                <div style={{
                    display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center",
                    marginTop: 12, paddingTop: 12, borderTop: "1px dashed var(--border-default)",
                }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: "0.75rem", fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", flexShrink: 0 }}>
                        <Icon name="Tags" size={14} color="var(--text-accent-alt)" /> Segmentos
                    </span>
                    <SlidingPills
                        items={[
                            {
                                value: SEGMENTO_TODOS,
                                title: "Toda la cartera (con los filtros de búsqueda)",
                                label: (
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                        Todos
                                        <span style={{ background: "color-mix(in srgb, currentColor 16%, transparent)", borderRadius: 999, padding: "1px 7px", fontSize: "0.75rem" }}>
                                            {clientes.length}
                                        </span>
                                    </span>
                                ),
                            },
                            ...segmentos.map(s => ({
                                value: s.id,
                                title: s.descripcion,
                                label: (
                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                                        {s.nombre}
                                        <span style={{ background: "color-mix(in srgb, currentColor 16%, transparent)", borderRadius: 999, padding: "1px 7px", fontSize: "0.75rem" }}>
                                            {s.conteo}
                                        </span>
                                    </span>
                                ),
                            })),
                        ]}
                        value={segmentoSel ?? SEGMENTO_TODOS}
                        onChange={v => setSegmentoSel(v === SEGMENTO_TODOS ? null : v)}
                        ariaLabel="Segmentos de clientes"
                        activeBackground="var(--accent-fill)"
                        activeColor="var(--text-on-brand)"
                        inactiveColor="var(--text-primary)"
                        padding="5px 11px"
                        fontSize="0.72rem"
                        wrap
                        style={{ flex: "1 1 280px", minWidth: 0 }}
                    />
                </div>
            </div>

            {/* Lista de la cartera */}
            {esMovil ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {cargando && <CargandoBloque mensaje="Cargando clientes…" compacto style={{ padding: 24 }} />}
                    {!cargando && error && (
                        <div className="card" style={{ padding: 8 }}>
                            <EstadoError mensaje="No pudimos cargar la cartera de clientes." onReintentar={onReintentar} />
                        </div>
                    )}
                    {!cargando && !error && clientesFiltrados.length === 0 && (
                        <div className="card" style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)", fontSize: "0.82rem" }}>
                            {mensajeVacio}
                        </div>
                    )}
                    {!cargando && !error && clientesFiltrados.map(c => {
                        const ltvCliente = ltvMap.get(c.id)
                        return (
                            <div key={c.id} className="card" style={{ padding: 14, opacity: c.activo ? 1 : 0.62 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                                    <div style={{ minWidth: 0 }}>
                                        <p style={{ margin: 0, fontWeight: 800, fontSize: "0.9rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {c.nombre}
                                            {!c.activo && <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, marginLeft: 6 }}>· baja</span>}
                                        </p>
                                        <p style={{ margin: "2px 0 0", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                            {c.telefono || "—"}{c.email ? ` · ${c.email}` : ""}
                                        </p>
                                    </div>
                                    <strong style={{ fontSize: "0.82rem", color: "var(--text-brand)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                                        {fmtPuntos(c.saldo_puntos)} pts
                                    </strong>
                                </div>

                                {(c.etiquetas?.length ?? 0) > 0 && (
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 8 }}>
                                        {c.etiquetas.map(e => <ChipEtiqueta key={e.id} etiqueta={e} />)}
                                    </div>
                                )}

                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 8, marginTop: 10 }}>
                                    <div>
                                        <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase", display: "block" }}>Gasto / LTV</span>
                                        <span style={{ fontSize: "0.78rem", fontWeight: 800 }}>{fmtDinero(c.total_gastado)}</span>
                                        <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600 }}> · LTV {fmtDinero(ltvCliente?.ltv_proyectado ?? 0)}</span>
                                    </div>
                                    <div>
                                        <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 700, textTransform: "uppercase", display: "block" }}>Última compra</span>
                                        <span style={{ fontSize: "0.76rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                                            {c.ultima_compra ? fmtFechaNegocio(c.ultima_compra, zona) : "—"}
                                        </span>
                                    </div>
                                </div>

                                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                                    <button type="button" className="btn-primary" style={{ fontSize: "0.75rem", padding: "6px 12px", flex: 1, justifyContent: "center" }} onClick={() => onAbrirFicha(c.id)}>
                                        <Icon name="Contact" size={13} /> Ficha
                                    </button>
                                    <button type="button" className="btn-ghost" style={{ fontSize: "0.75rem", padding: "6px 12px", flex: 1, justifyContent: "center" }} onClick={() => onAbrirPuntos(c)}>
                                        <Icon name="Coins" size={13} /> Puntos
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            ) : (
                <div className="card" style={{ padding: 0, overflow: "hidden" }}>
                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.78rem", minWidth: 760 }}>
                            <thead>
                                <tr style={{ background: "var(--surface-sunken)" }}>
                                    {["Cliente", "Etiquetas", "Puntos", "Gasto / LTV", "Última compra", "Acciones"].map(h => (
                                        <th key={h} style={{ textAlign: "left", padding: "10px 14px", fontSize: "0.75rem", fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase", whiteSpace: "nowrap" }}>
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {cargando && (
                                    <tr><td colSpan={6} style={{ padding: 0 }}><CargandoBloque mensaje="Cargando clientes…" compacto style={{ padding: 28 }} /></td></tr>
                                )}
                                {!cargando && error && (
                                    <tr>
                                        <td colSpan={6} style={{ padding: 8 }}>
                                            <EstadoError mensaje="No pudimos cargar la cartera de clientes." onReintentar={onReintentar} />
                                        </td>
                                    </tr>
                                )}
                                {!cargando && !error && clientesFiltrados.length === 0 && (
                                    <tr>
                                        <td colSpan={6} style={{ padding: 28, textAlign: "center", color: "var(--text-secondary)" }}>
                                            {mensajeVacio}
                                        </td>
                                    </tr>
                                )}
                                {!cargando && !error && clientesFiltrados.map(c => {
                                    const ltvCliente = ltvMap.get(c.id)
                                    return (
                                        <tr key={c.id} style={{ borderTop: "1px solid var(--border-default)", opacity: c.activo ? 1 : 0.58 }}>
                                            <td style={{ padding: "10px 14px", maxWidth: 240 }}>
                                                <button
                                                    type="button"
                                                    onClick={() => onAbrirFicha(c.id)}
                                                    title="Abrir ficha del cliente"
                                                    style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "var(--text-primary)", fontWeight: 800, fontSize: "0.78rem", textAlign: "left", display: "block", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                                                >
                                                    {c.nombre}
                                                </button>
                                                {!c.activo && <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>dado de baja</span>}
                                                <span style={{ display: "block", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                    {c.telefono || "—"}{c.email ? (c.telefono ? ` · ${c.email}` : c.email) : ""}
                                                </span>
                                            </td>
                                            <td style={{ padding: "10px 14px" }}>
                                                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                                                    {(c.etiquetas ?? []).map(e => <ChipEtiqueta key={e.id} etiqueta={e} />)}
                                                    {(c.etiquetas ?? []).length === 0 && <span style={{ color: "var(--text-secondary)", fontSize: "0.75rem" }}>—</span>}
                                                </div>
                                            </td>
                                            <td style={{ padding: "10px 14px", fontWeight: 800, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                                                {fmtPuntos(c.saldo_puntos)} pts
                                                {valorPunto !== 1 && <span style={{ color: "var(--text-secondary)", fontWeight: 600, fontSize: "0.75rem", display: "block" }}>≈{fmtDinero(c.saldo_puntos * valorPunto)}</span>}
                                            </td>
                                            <td style={{ padding: "10px 14px", whiteSpace: "nowrap" }}>
                                                <strong style={{ fontVariantNumeric: "tabular-nums" }}>{fmtDinero(c.total_gastado)}</strong>
                                                <span style={{ display: "block", color: "var(--text-secondary)", fontSize: "0.75rem", fontWeight: 600 }}>
                                                    LTV {fmtDinero(ltvCliente?.ltv_proyectado ?? 0)}
                                                </span>
                                            </td>
                                            <td style={{ padding: "10px 14px", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                                                {c.ultima_compra ? fmtFechaNegocio(c.ultima_compra, zona) : "—"}
                                            </td>
                                            <td style={{ padding: "10px 14px", whiteSpace: "nowrap", textAlign: "right" }}>
                                                <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                                                    <button type="button" className="btn-ghost" style={{ fontSize: "0.75rem", padding: "5px 9px" }} onClick={() => onAbrirFicha(c.id)} title="Ficha 360°: etiquetas + seguimiento">
                                                        <Icon name="Contact" size={13} /> Ficha
                                                    </button>
                                                    <button type="button" className="btn-ghost" style={{ fontSize: "0.75rem", padding: "5px 9px" }} onClick={() => onAbrirPuntos(c)} title="Dar o quitar puntos">
                                                        <Icon name="Coins" size={13} /> Puntos
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    )
}
