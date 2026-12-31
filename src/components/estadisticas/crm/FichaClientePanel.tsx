"use client"
// ==============================================================================
// src/components/estadisticas/crm/FichaClientePanel.tsx
// Ficha 360° del cliente como panel lateral (drawer):
//  - Encabezado con identidad, gasto/puntos y acciones rápidas.
//  - Navegación anterior/siguiente dentro de la cartera filtrada.
//  - Pestañas Resumen (datos, etiquetas) y Actividad (seguimiento).
// En móvil ocupa todo el ancho para evitar scroll horizontal.
// ==============================================================================

import { useEffect, useState } from "react"
import Icon from "@/components/ui/Icon"
import { CargandoBloque, LoaderInline } from "@/components/ui/Loader"
import type { Cliente, ClienteDetalle, Etiqueta, TipoInteraccion } from "@/types"
import { fmtMoneda, fmtPuntos, fmtFecha as fmtFechaNegocio } from "@/lib/formato"
import { Badge, btnPlano, inputTabla } from "./crmUi"
import { META_INTERACCION } from "./tipos"

const fmtDinero = (n: number) => fmtMoneda(n)

interface Props {
    ficha: ClienteDetalle | null
    cargando: boolean
    clientesFiltrados: Cliente[]
    onNavegar: (id: string) => void
    onCerrar: () => void
    etiquetas: Etiqueta[]
    etiquetasCargando: boolean
    guardandoFicha: boolean
    onSetEtiquetas: (ids: string[]) => void
    nuevaEtiquetaNombre: string
    setNuevaEtiquetaNombre: (v: string) => void
    nuevaEtiquetaColor: string
    setNuevaEtiquetaColor: (v: string) => void
    guardandoEtiqueta: boolean
    onCrearEtiqueta: () => void
    tipoInteraccion: TipoInteraccion
    setTipoInteraccion: (t: TipoInteraccion) => void
    textoInteraccion: string
    setTextoInteraccion: (v: string) => void
    guardandoInteraccion: boolean
    onRegistrarInteraccion: () => void
    zona?: string
    ltvProyectado?: number
    onEditar: () => void
    onPuntos: () => void
    onDarDeBaja: () => void
    onReactivar: () => void
}

type TabFicha = "resumen" | "actividad"

export default function FichaClientePanel({
    ficha,
    cargando,
    clientesFiltrados,
    onNavegar,
    onCerrar,
    etiquetas,
    etiquetasCargando,
    guardandoFicha,
    onSetEtiquetas,
    nuevaEtiquetaNombre,
    setNuevaEtiquetaNombre,
    nuevaEtiquetaColor,
    setNuevaEtiquetaColor,
    guardandoEtiqueta,
    onCrearEtiqueta,
    tipoInteraccion,
    setTipoInteraccion,
    textoInteraccion,
    setTextoInteraccion,
    guardandoInteraccion,
    onRegistrarInteraccion,
    zona,
    ltvProyectado,
    onEditar,
    onPuntos,
    onDarDeBaja,
    onReactivar,
}: Props) {
    const [tab, setTab] = useState<TabFicha>("resumen")

    // Al cambiar de cliente (navegación anterior/siguiente), volver a Resumen
    const fichaId = ficha?.id
    useEffect(() => {
        setTab("resumen")
    }, [fichaId])

    const idx = ficha ? clientesFiltrados.findIndex(c => c.id === ficha.id) : -1
    const anterior = idx > 0 ? clientesFiltrados[idx - 1] : null
    const siguiente = idx >= 0 && idx < clientesFiltrados.length - 1 ? clientesFiltrados[idx + 1] : null

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Ficha del cliente"
            style={{
                position: "fixed", inset: 0, zIndex: 9998,
                background: "rgba(0,0,0,0.45)", backdropFilter: "blur(2px)",
                display: "flex", justifyContent: "flex-end",
            }}
            onClick={onCerrar}
        >
            <aside
                className="card"
                style={{
                    width: "min(580px, 100vw)", height: "100vh", maxHeight: "100vh",
                    borderRadius: 0, border: "none", borderLeft: "1px solid var(--border-default)",
                    display: "flex", flexDirection: "column", padding: 0, overflow: "hidden",
                    boxShadow: "-16px 0 48px rgba(0,0,0,0.28)",
                }}
                onClick={e => e.stopPropagation()}
            >
                {/* Encabezado fijo */}
                <div style={{ padding: "18px 20px 14px", borderBottom: "1px solid var(--border-default)", flexShrink: 0 }}>
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                        <div style={{ minWidth: 0 }}>
                            <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {ficha?.nombre ?? "Ficha del cliente"}
                            </h3>
                            {ficha && (
                                <p style={{ margin: "4px 0 0", fontSize: "0.76rem", color: "var(--text-secondary)", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                    {ficha.telefono || "—"}{ficha.email ? ` · ${ficha.email}` : ""}
                                    {!ficha.activo && " · dado de baja"}
                                </p>
                            )}
                        </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                            <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => anterior && onNavegar(anterior.id)}
                                disabled={!anterior}
                                title={anterior ? `Anterior: ${anterior.nombre}` : "Sin cliente anterior"}
                                aria-label={anterior ? `Cliente anterior: ${anterior.nombre}` : "Sin cliente anterior"}
                                style={{ padding: "5px 7px", opacity: anterior ? 1 : 0.35 }}
                            >
                                <Icon name="ChevronLeft" size={16} />
                            </button>
                            <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => siguiente && onNavegar(siguiente.id)}
                                disabled={!siguiente}
                                title={siguiente ? `Siguiente: ${siguiente.nombre}` : "Sin siguiente cliente"}
                                aria-label={siguiente ? `Cliente siguiente: ${siguiente.nombre}` : "Sin siguiente cliente"}
                                style={{ padding: "5px 7px", opacity: siguiente ? 1 : 0.35 }}
                            >
                                <Icon name="ChevronRight" size={16} />
                            </button>
                            <button
                                type="button"
                                className="btn-ghost"
                                onClick={onCerrar}
                                title="Cerrar ficha"
                                aria-label="Cerrar ficha del cliente"
                                style={{ padding: "5px 7px", marginLeft: 4 }}
                            >
                                <Icon name="X" size={16} />
                            </button>
                        </div>
                    </div>

                    {ficha && (
                        <>
                            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 12 }}>
                                <div>
                                    <span style={{ color: "var(--text-secondary)", display: "block", fontSize: "0.75rem", textTransform: "uppercase", fontWeight: 700 }}>Compras</span>
                                    <strong style={{ fontSize: "0.9rem", fontVariantNumeric: "tabular-nums" }}>{ficha.compras}</strong>
                                </div>
                                <div>
                                    <span style={{ color: "var(--text-secondary)", display: "block", fontSize: "0.75rem", textTransform: "uppercase", fontWeight: 700 }}>Gasto</span>
                                    <strong style={{ fontSize: "0.9rem", fontVariantNumeric: "tabular-nums" }}>{fmtDinero(ficha.total_gastado)}</strong>
                                </div>
                                <div>
                                    <span style={{ color: "var(--text-secondary)", display: "block", fontSize: "0.75rem", textTransform: "uppercase", fontWeight: 700 }}>Puntos</span>
                                    <strong style={{ fontSize: "0.9rem", fontVariantNumeric: "tabular-nums" }}>{fmtPuntos(ficha.saldo_puntos)}</strong>
                                </div>
                                <div>
                                    <span style={{ color: "var(--text-secondary)", display: "block", fontSize: "0.75rem", textTransform: "uppercase", fontWeight: 700 }}>LTV proy.</span>
                                    <strong style={{ fontSize: "0.9rem", fontVariantNumeric: "tabular-nums" }}>{fmtDinero(ltvProyectado ?? 0)}</strong>
                                </div>
                            </div>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                                <button className="btn-ghost" style={{ ...btnPlano, fontSize: "0.75rem", padding: "6px 10px" }} onClick={onEditar}>
                                    <Icon name="Pencil" size={13} /> Editar
                                </button>
                                <button className="btn-ghost" style={{ ...btnPlano, fontSize: "0.75rem", padding: "6px 10px" }} onClick={onPuntos}>
                                    <Icon name="Coins" size={13} /> Puntos
                                </button>
                                {ficha.activo ? (
                                    <button className="btn-ghost" style={{ ...btnPlano, fontSize: "0.75rem", padding: "6px 10px", color: "var(--status-error-text)" }} onClick={onDarDeBaja}>
                                        <Icon name="UserX" size={13} color="var(--status-error-text)" /> Dar de baja
                                    </button>
                                ) : (
                                    <button className="btn-ghost" style={{ ...btnPlano, fontSize: "0.75rem", padding: "6px 10px" }} onClick={onReactivar}>
                                        <Icon name="UserCheck" size={13} /> Reactivar
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </div>

                {/* Pestañas con subrayado (no pills: las pills quedan para filtros/etiquetas) */}
                {ficha && (
                    <div role="tablist" aria-label="Secciones de la ficha" style={{ display: "flex", gap: 0, padding: "0 20px", borderBottom: "1px solid var(--border-default)", flexShrink: 0 }}>
                        {([
                            { id: "resumen" as TabFicha, label: "Resumen" },
                            { id: "actividad" as TabFicha, label: `Actividad${(ficha.interacciones?.length ?? 0) > 0 ? ` (${ficha.interacciones.length})` : ""}` },
                        ]).map(t => {
                            const activo = tab === t.id
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={activo}
                                    onClick={() => setTab(t.id)}
                                    style={{
                                        padding: "10px 14px", background: "none", border: "none",
                                        borderBottom: activo ? "2px solid var(--border-accent)" : "2px solid transparent",
                                        marginBottom: -1,
                                        color: activo ? "var(--text-primary)" : "var(--text-secondary)",
                                        fontWeight: 700, fontSize: "0.8rem", cursor: "pointer",
                                        transition: "color 0.15s, border-color 0.15s",
                                    }}
                                >
                                    {t.label}
                                </button>
                            )
                        })}
                    </div>
                )}

                {/* Contenido con scroll propio */}
                <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "16px 20px 20px" }}>
                    {cargando ? (
                        <CargandoBloque mensaje="Cargando ficha…" detalle="Consultando compras y seguimiento." />
                    ) : !ficha ? (
                        <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--text-secondary)", textAlign: "center", padding: "24px 0" }}>
                            No se pudo cargar la ficha del cliente.
                        </p>
                    ) : tab === "resumen" ? (
                        <>
                            {(ficha.cumpleanos || ficha.origen) && (
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
                                    {ficha.cumpleanos && <Badge icon="Cake" texto={`Cumpleaños ${fmtFechaNegocio(ficha.cumpleanos, zona)}`} color="var(--text-accent-alt)" />}
                                    {ficha.origen && <Badge icon="Network" texto={ficha.origen} color="var(--text-accent-alt)" />}
                                </div>
                            )}

                            {ficha.notas && (
                                <div style={{ padding: "10px 12px", borderRadius: 10, background: "var(--surface-sunken)", marginBottom: 14 }}>
                                    <p style={{ margin: "0 0 3px", fontSize: "0.75rem", fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase" }}>Notas</p>
                                    <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-primary)" }}>{ficha.notas}</p>
                                </div>
                            )}

                            <div>
                                <p style={{ margin: "0 0 6px", fontSize: "0.75rem", fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase" }}>Etiquetas</p>
                                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                    {etiquetasCargando && <LoaderInline mensaje="Cargando…" size={12} />}
                                    {etiquetas.map(e => {
                                        const asignada = (ficha.etiquetas ?? []).some(x => x.id === e.id)
                                        const idsActuales = (ficha.etiquetas ?? []).map(x => x.id)
                                        const idsNuevos = asignada
                                            ? idsActuales.filter(id => id !== e.id)
                                            : [...idsActuales, e.id]
                                        return (
                                            <button
                                                key={e.id}
                                                type="button"
                                                onClick={() => onSetEtiquetas(idsNuevos)}
                                                disabled={guardandoFicha}
                                                title={asignada ? "Quitar del cliente" : "Asignar al cliente"}
                                                style={{
                                                    display: "inline-flex", alignItems: "center", gap: 5,
                                                    padding: "4px 10px", borderRadius: 999, fontSize: "0.75rem", fontWeight: 700,
                                                    cursor: "pointer", border: "1px solid var(--border-default)",
                                                    background: asignada ? "var(--accent-fill)" : "var(--surface-sunken)",
                                                    color: asignada ? "var(--text-on-brand)" : "var(--text-primary)",
                                                    opacity: guardandoFicha ? 0.6 : 1,
                                                }}
                                            >
                                                <span style={{ width: 7, height: 7, borderRadius: 999, background: asignada ? "#fff" : e.color, display: "inline-block" }} />
                                                {e.nombre}
                                                {asignada && <Icon name="Check" size={11} color="var(--text-on-brand)" />}
                                            </button>
                                        )
                                    })}
                                    {etiquetas.length === 0 && (
                                        <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Crea la primera etiqueta abajo</span>
                                    )}
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                                    <input
                                        style={{ ...inputTabla, flex: "1 1 160px", maxWidth: 240 }}
                                        value={nuevaEtiquetaNombre}
                                        onChange={e => setNuevaEtiquetaNombre(e.target.value)}
                                        placeholder="Nueva etiqueta (ej. VIP)"
                                        maxLength={40}
                                    />
                                    <input
                                        type="color"
                                        value={nuevaEtiquetaColor}
                                        onChange={e => setNuevaEtiquetaColor(e.target.value)}
                                        style={{ width: 34, height: 30, padding: 0, border: "1px solid var(--border-default)", borderRadius: 8, background: "var(--surface-sunken)", cursor: "pointer" }}
                                        title="Color del chip"
                                    />
                                    <button
                                        type="button"
                                        className="btn-ghost"
                                        style={{ fontSize: "0.75rem", padding: "6px 10px" }}
                                        onClick={onCrearEtiqueta}
                                        disabled={guardandoEtiqueta || !nuevaEtiquetaNombre.trim()}
                                    >
                                        <Icon name="Plus" size={13} /> Crear y asignar
                                    </button>
                                </div>
                            </div>
                        </>
                    ) : (
                        <>
                            <div style={{ display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap" }}>
                                <select
                                    value={tipoInteraccion}
                                    onChange={e => setTipoInteraccion(e.target.value as TipoInteraccion)}
                                    style={{ ...inputTabla, width: "auto", cursor: "pointer" }}
                                >
                                    {(Object.keys(META_INTERACCION) as TipoInteraccion[]).map(t => (
                                        <option key={t} value={t}>{META_INTERACCION[t].label}</option>
                                    ))}
                                </select>
                                <input
                                    style={{ ...inputTabla, flex: "1 1 180px" }}
                                    value={textoInteraccion}
                                    onChange={e => setTextoInteraccion(e.target.value)}
                                    onKeyDown={e => { if (e.key === "Enter") onRegistrarInteraccion() }}
                                    placeholder="¿Qué pasó? ¿Qué se acordó?"
                                />
                                <button
                                    type="button"
                                    className="btn-primary"
                                    style={{ fontSize: "0.75rem", padding: "7px 12px", border: "none" }}
                                    onClick={onRegistrarInteraccion}
                                    disabled={guardandoInteraccion || !textoInteraccion.trim()}
                                >
                                    <Icon name="Plus" size={13} /> Registrar
                                </button>
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                {(ficha.interacciones ?? []).length === 0 && (
                                    <p style={{ margin: 0, fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                                        Sin seguimiento todavía — registra la primera interacción arriba.
                                    </p>
                                )}
                                {(ficha.interacciones ?? []).map(i => {
                                    const meta = META_INTERACCION[i.tipo]
                                    return (
                                        <div
                                            key={i.id}
                                            style={{
                                                display: "flex", gap: 10, padding: "8px 12px", borderRadius: 8,
                                                background: "var(--surface-sunken)", fontSize: "0.76rem", alignItems: "flex-start",
                                            }}
                                        >
                                            <span style={{ marginTop: 1 }}><Icon name={meta.icon as never} size={14} color={meta.color} /></span>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <p style={{ margin: 0, fontWeight: 700 }}>
                                                    {meta.label}
                                                    {i.creado_por ? <span style={{ color: "var(--text-secondary)", fontWeight: 600 }}> · {i.creado_por}</span> : null}
                                                </p>
                                                <p style={{ margin: "1px 0 0", color: "var(--text-primary)", wordBreak: "break-word" }}>{i.texto}</p>
                                            </div>
                                            <span style={{ color: "var(--text-secondary)", whiteSpace: "nowrap", fontSize: "0.75rem" }}>{fmtFechaNegocio(i.fecha, zona)}</span>
                                        </div>
                                    )
                                })}
                            </div>
                        </>
                    )}
                </div>
            </aside>
        </div>
    )
}
