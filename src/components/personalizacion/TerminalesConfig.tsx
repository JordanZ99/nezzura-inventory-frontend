"use client"
// ==============================================================================
// src/components/personalizacion/TerminalesConfig.tsx
// Contenido de Ajustes → Terminales y comisiones:
//   - Interruptor "registrar comisiones como gasto" (antes vivía en Mi Negocio).
//   - Lista de terminales con edición y baja confirmada con ModalConfirmacion
//     (ya no `confirm()` nativo).
//   - Alta plegada: presets de marca + formulario manual con etiquetas.
// ==============================================================================

import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import Icon from "@/components/ui/Icon"
import Switch from "@/components/ui/Switch"
import ModalConfirmacion from "@/components/ui/ModalConfirmacion"
import EstadoGuardado from "@/components/ajustes/EstadoGuardado"
import { CargandoBloque } from "@/components/ui/Loader"
import { api, type Terminal } from "@/lib/api"
import { inventarioQueryKeys } from "@/lib/inventarioQueries"
import { useTenant } from "@/contexts/TenantContext"
import { useToast } from "@/components/ui/Toast"
import { useAutoguardado } from "@/hooks/useAutoguardado"
import { fmtMoneda } from "@/lib/formato"
import { PRESETS_TERMINALES, type PresetTerminal } from "@/lib/terminalesPresets"
import { ModalConectarMercadoPago } from "./ModalConectarMercadoPago"

const inputStyle = {
    width: "100%",
    fontSize: "0.82rem",
    padding: "9px 11px",
    borderRadius: 10,
    border: "1.5px solid var(--border-subtle)",
    background: "var(--surface-card)",
    color: "var(--text-primary)",
    outline: "none",
    fontWeight: 600,
} as const

interface FormTerminal {
    nombre: string
    banco: string
    comision_debito_pct: string
    comision_credito_pct: string
    comision_fija: string
}

const FORM_VACIO: FormTerminal = { nombre: "", banco: "", comision_debito_pct: "", comision_credito_pct: "", comision_fija: "" }

function formDeTerminal(t: Terminal): FormTerminal {
    return {
        nombre: t.nombre,
        banco: t.banco || "",
        comision_debito_pct: String(t.comision_debito_pct),
        comision_credito_pct: String(t.comision_credito_pct),
        comision_fija: String(t.comision_fija),
    }
}

export function TerminalesConfig() {
    const { tenant, actualizar } = useTenant()
    const { mostrarMsg } = useToast()
    const queryClient = useQueryClient()
    const tenantId = tenant?.tenant_id

    // ── Comisión automática como gasto (autoguardado inmediato) ──
    const { estado, programar } = useAutoguardado<{ gasto_comision_automatico: boolean }>(
        async cambios => { await actualizar(cambios) },
        { onError: err => mostrarMsg(false, err instanceof Error ? err.message : "Error al guardar") },
    )
    const comisionGasto = tenant?.gasto_comision_automatico ?? false

    // ── Terminales ──
    const terminalesQuery = useQuery({
        queryKey: tenantId ? inventarioQueryKeys.terminales(tenantId) : ["terminales", "sin-tenant"],
        queryFn: api.getTerminales,
        enabled: Boolean(tenantId),
    })
    const terminales = terminalesQuery.data ?? []

    const [form, setForm] = useState<FormTerminal>(FORM_VACIO)
    const [editandoId, setEditandoId] = useState<string | null>(null)
    const [formEdicion, setFormEdicion] = useState<FormTerminal>(FORM_VACIO)
    const [mostrarAlta, setMostrarAlta] = useState(false)
    const [ocupado, setOcupado] = useState(false)
    const [eliminarTarget, setEliminarTarget] = useState<Terminal | null>(null)
    const [conectarTarget, setConectarTarget] = useState<Terminal | null>(null)
    const [desconectarTarget, setDesconectarTarget] = useState<Terminal | null>(null)

    function invalidar() {
        if (tenantId) queryClient.invalidateQueries({ queryKey: inventarioQueryKeys.terminales(tenantId) })
    }

    async function agregarPreset(p: PresetTerminal) {
        if (ocupado) return
        setOcupado(true)
        try {
            await api.crearTerminal({
                nombre: p.nombre,
                banco: p.banco.trim() || undefined,
                comision_debito_pct: p.comision_debito_pct,
                comision_credito_pct: p.comision_credito_pct,
                comision_fija: p.comision_fija,
            })
            mostrarMsg(true, `Terminal "${p.nombre}" agregada`)
            invalidar()
            setMostrarAlta(false)
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        } finally { setOcupado(false) }
    }

    async function guardarNuevo() {
        if (!form.nombre.trim()) {
            mostrarMsg(false, "El nombre de la terminal es obligatorio")
            return
        }
        setOcupado(true)
        try {
            await api.crearTerminal({
                nombre: form.nombre.trim(),
                banco: form.banco.trim() || undefined,
                comision_debito_pct: Number(form.comision_debito_pct) || 0,
                comision_credito_pct: Number(form.comision_credito_pct) || 0,
                comision_fija: Number(form.comision_fija) || 0,
            })
            mostrarMsg(true, `Terminal "${form.nombre.trim()}" agregada`)
            setForm(FORM_VACIO)
            invalidar()
            setMostrarAlta(false)
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        } finally { setOcupado(false) }
    }

    async function guardarEdicion(id: string) {
        if (!formEdicion.nombre.trim()) {
            mostrarMsg(false, "El nombre de la terminal es obligatorio")
            return
        }
        setOcupado(true)
        try {
            await api.actualizarTerminal(id, {
                nombre: formEdicion.nombre.trim(),
                banco: formEdicion.banco.trim(),
                comision_debito_pct: Number(formEdicion.comision_debito_pct) || 0,
                comision_credito_pct: Number(formEdicion.comision_credito_pct) || 0,
                comision_fija: Number(formEdicion.comision_fija) || 0,
            })
            mostrarMsg(true, "Terminal actualizada")
            setEditandoId(null)
            invalidar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        } finally { setOcupado(false) }
    }

    async function marcarPredeterminada(t: Terminal) {
        try {
            await api.actualizarTerminal(t.id, { predeterminada: !t.predeterminada })
            mostrarMsg(true, t.predeterminada ? "Terminal predeterminada actualizada" : `"${t.nombre}" será la terminal por defecto`)
            invalidar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    async function confirmarDesconectar() {
        if (!desconectarTarget) return
        const t = desconectarTarget
        setDesconectarTarget(null)
        try {
            await api.desvincularTerminal(t.id)
            mostrarMsg(true, `"${t.nombre}" se desconectó de Mercado Pago`)
            invalidar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    async function confirmarEliminar() {
        if (!eliminarTarget) return
        const t = eliminarTarget
        setEliminarTarget(null)
        try {
            await api.eliminarTerminal(t.id)
            mostrarMsg(true, "Terminal eliminada")
            invalidar()
        } catch (e: unknown) {
            mostrarMsg(false, `${e instanceof Error ? e.message : "Error"}`)
        }
    }

    const altaVisible = mostrarAlta || (!terminalesQuery.isLoading && terminales.length === 0)

    return (
        <>
            <div className="ajustes-seccion">
                <h2 className="ajustes-seccion-titulo">Cobro con tarjeta</h2>
                <div className="ajustes-fila-control" style={{ flexWrap: "wrap" }}>
                    <div className="ajustes-fila-control-texto" style={{ flex: "1 1 240px" }}>
                        <p className="ajustes-fila-control-titulo">Registrar comisiones como gasto</p>
                        <p className="ajustes-fila-control-sub">
                            Cada comisión se registra como gasto («Comisiones bancarias») al cobrar con tarjeta.
                            Recomendado para que la ganancia neta cuadre contra el depósito del banco.
                        </p>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <EstadoGuardado estado={estado} />
                        <Switch
                            checked={comisionGasto}
                            onChange={() => programar({ gasto_comision_automatico: !comisionGasto }, true)}
                            ariaLabel="Registrar comisiones como gasto"
                        />
                    </div>
                </div>
            </div>

            <div className="ajustes-seccion">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                    <div>
                        <h2 className="ajustes-seccion-titulo">Tus terminales</h2>
                        <p className="ajustes-ayuda" style={{ marginTop: 4 }}>
                            Registra tus terminales con su tarifa real. Al cobrar con tarjeta, la comisión se calcula y verás el depósito esperado.
                        </p>
                    </div>
                    {!altaVisible && (
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={() => setMostrarAlta(true)}
                            style={{ display: "inline-flex", alignItems: "center", gap: 7 }}
                        >
                            <Icon name="Plus" size={16} color="var(--text-on-brand)" /> Agregar terminal
                        </button>
                    )}
                </div>

                {terminalesQuery.isLoading ? (
                    <CargandoBloque mensaje="Cargando terminales…" tamano="sm" compacto />
                ) : terminales.length === 0 ? (
                    <p className="ajustes-ayuda">Aún no tienes terminales. Agrega la primera con una tarifa de referencia o manualmente.</p>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {terminales.map(t => (
                            <div key={t.id} style={{ padding: "12px 14px", borderRadius: 12, border: "1px solid var(--border-subtle)", background: "var(--surface-sunken)" }}>
                                {editandoId === t.id ? (
                                    <>
                                        <div className="ajustes-grid ajustes-grid--2" style={{ gap: 8 }}>
                                            <input aria-label="Nombre de la terminal" placeholder="Nombre" value={formEdicion.nombre} onChange={e => setFormEdicion({ ...formEdicion, nombre: e.target.value })} style={inputStyle} />
                                            <input aria-label="Banco o marca" placeholder="Banco" value={formEdicion.banco} onChange={e => setFormEdicion({ ...formEdicion, banco: e.target.value })} style={inputStyle} />
                                            <input aria-label="Comisión de débito (%) con IVA incluido" placeholder="% débito" type="number" min="0" step="0.0001" value={formEdicion.comision_debito_pct} onChange={e => setFormEdicion({ ...formEdicion, comision_debito_pct: e.target.value })} style={inputStyle} />
                                            <input aria-label="Comisión de crédito (%) con IVA incluido" placeholder="% crédito" type="number" min="0" step="0.0001" value={formEdicion.comision_credito_pct} onChange={e => setFormEdicion({ ...formEdicion, comision_credito_pct: e.target.value })} style={inputStyle} />
                                            <input aria-label="Cuota fija por transacción con IVA incluido" placeholder="Fija $" type="number" min="0" step="0.01" value={formEdicion.comision_fija} onChange={e => setFormEdicion({ ...formEdicion, comision_fija: e.target.value })} style={inputStyle} />
                                        </div>
                                        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                                            <button type="button" onClick={() => void guardarEdicion(t.id)} disabled={ocupado} className="btn-primary" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.78rem", padding: "7px 12px" }}>
                                                <Icon name="Save" size={14} color="var(--text-on-brand)" /> Guardar
                                            </button>
                                            <button type="button" onClick={() => setEditandoId(null)} className="btn-ghost" style={{ fontSize: "0.78rem", padding: "7px 12px" }}>
                                                Cancelar
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                                        <div style={{ minWidth: 0 }}>
                                            <p style={{ margin: 0, fontWeight: 800, fontSize: "0.88rem", color: t.activo ? "var(--text-primary)" : "var(--text-secondary)" }}>
                                                {t.nombre}{!t.activo && " (inactiva)"}
                                                {t.banco && <span style={{ fontWeight: 600, color: "var(--text-secondary)" }}> · {t.banco}</span>}
                                            </p>
                                            <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                                                Débito {t.comision_debito_pct}% · Crédito {t.comision_credito_pct}%
                                                {t.comision_fija > 0 && ` · +${fmtMoneda(t.comision_fija)} fija`}
                                            </p>
                                            {t.proveedor === "mercadopago" && t.proveedor_terminal_id ? (
                                                <p style={{ margin: "5px 0 0", fontSize: "0.74rem", fontWeight: 700, color: "var(--text-brand)", display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                                                    <Icon name="Link" size={13} />
                                                    Mercado Pago Point conectada
                                                    {t.predeterminada && (
                                                        <span style={{ fontSize: "0.64rem", textTransform: "uppercase", letterSpacing: 0.4, background: "var(--primary-soft)", borderRadius: 6, padding: "2px 6px" }}>
                                                            Predeterminada
                                                        </span>
                                                    )}
                                                </p>
                                            ) : (
                                                <p style={{ margin: "5px 0 0", fontSize: "0.74rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                                                    Solo para calcular comisión. Conéctala si quieres mandar el monto a la terminal.
                                                </p>
                                            )}
                                        </div>
                                        <div style={{ display: "flex", gap: 4, flexShrink: 0, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
                                            {t.proveedor === "mercadopago" && t.proveedor_terminal_id ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => void marcarPredeterminada(t)}
                                                        title={t.predeterminada ? "Dejar de usar por defecto" : "Usar por defecto al cobrar con tarjeta"}
                                                        aria-pressed={Boolean(t.predeterminada)}
                                                        aria-label={t.predeterminada ? `Quitar ${t.nombre} como terminal por defecto` : `Usar ${t.nombre} por defecto`}
                                                        style={{ background: "none", border: "none", cursor: "pointer", padding: 8, borderRadius: 8, color: t.predeterminada ? "var(--text-brand)" : "var(--text-secondary)" }}
                                                    >
                                                        <Icon name="Star" size={16} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn-ghost"
                                                        onClick={() => setConectarTarget(t)}
                                                        style={{ fontSize: "0.72rem", padding: "6px 9px" }}
                                                    >
                                                        Cambiar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn-ghost"
                                                        onClick={() => setDesconectarTarget(t)}
                                                        style={{ fontSize: "0.72rem", padding: "6px 9px" }}
                                                    >
                                                        Desconectar
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="btn-primary"
                                                    onClick={() => setConectarTarget(t)}
                                                    style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: "0.74rem", padding: "7px 10px" }}
                                                >
                                                    <Icon name="Link" size={13} color="var(--text-on-brand)" />
                                                    Conectar Mercado Pago
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => { setEditandoId(t.id); setFormEdicion(formDeTerminal(t)) }}
                                                title="Editar terminal"
                                                aria-label={`Editar terminal ${t.nombre}`}
                                                style={{ background: "none", border: "none", cursor: "pointer", padding: 8, borderRadius: 8 }}
                                            >
                                                <Icon name="Pencil" size={16} color="var(--text-brand)" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEliminarTarget(t)}
                                                title="Eliminar terminal"
                                                aria-label={`Eliminar terminal ${t.nombre}`}
                                                style={{ background: "none", border: "none", cursor: "pointer", padding: 8, borderRadius: 8 }}
                                            >
                                                <Icon name="Trash2" size={16} color="var(--status-error-text)" />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {altaVisible && (
                <div className="ajustes-seccion">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                        <h2 className="ajustes-seccion-titulo">Agregar una terminal</h2>
                        {terminales.length > 0 && (
                            <button type="button" className="btn-ghost" onClick={() => setMostrarAlta(false)} style={{ fontSize: "0.78rem", padding: "7px 12px" }}>
                                Cancelar
                            </button>
                        )}
                    </div>

                    <div>
                        <p className="ajustes-etiqueta" style={{ marginBottom: 8 }}>Agregar rápido (tarifas de referencia con IVA incluido)</p>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            {PRESETS_TERMINALES.map(p => (
                                <div key={p.id} className="ajustes-fila-control" style={{ padding: "12px 14px", flexWrap: "wrap" }}>
                                    <div style={{ minWidth: 0, flex: "1 1 220px" }}>
                                        <p className="ajustes-fila-control-titulo">{p.nombre}</p>
                                        <p className="ajustes-fila-control-sub">
                                            {p.tarifaPublicada} → {p.comision_debito_pct}%{p.comision_fija > 0 ? ` + ${fmtMoneda(p.comision_fija)}` : ""} con IVA
                                        </p>
                                        <p className="ajustes-fila-control-sub" style={{ fontWeight: 500 }}>{p.nota}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => void agregarPreset(p)}
                                        disabled={ocupado}
                                        aria-label={`Agregar terminal ${p.nombre}`}
                                        className="btn-primary"
                                        style={{ display: "inline-flex", alignItems: "center", gap: 5, flexShrink: 0, padding: "8px 12px", fontSize: "0.78rem" }}
                                    >
                                        <Icon name="Plus" size={14} color="var(--text-on-brand)" /> Agregar
                                    </button>
                                </div>
                            ))}
                        </div>
                        <p className="ajustes-ayuda" style={{ marginTop: 8 }}>
                            Tasas de referencia a dic 2026, ya incluyen IVA (16 %) para que la comisión estimada coincida con el descuento real. Ajústalas con el lápiz después de agregarlas.
                        </p>
                    </div>

                    <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 16 }}>
                        <p className="ajustes-etiqueta" style={{ marginBottom: 8 }}>O agregar manualmente (con IVA incluido)</p>
                        <div className="ajustes-grid ajustes-grid--2" style={{ gap: 10 }}>
                            <label className="ajustes-campo">
                                <span className="ajustes-etiqueta">Nombre de la terminal</span>
                                <input className="input-primary" placeholder="Ej: Terminal mostrador" value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} style={inputStyle} />
                            </label>
                            <label className="ajustes-campo">
                                <span className="ajustes-etiqueta">Banco o marca</span>
                                <input className="input-primary" placeholder="Ej: BBVA" value={form.banco} onChange={e => setForm({ ...form, banco: e.target.value })} style={inputStyle} />
                            </label>
                            <label className="ajustes-campo">
                                <span className="ajustes-etiqueta">Comisión débito (%)</span>
                                <input className="input-primary" placeholder="Ej: 1.5" type="number" min="0" step="0.0001" value={form.comision_debito_pct} onChange={e => setForm({ ...form, comision_debito_pct: e.target.value })} style={inputStyle} />
                            </label>
                            <label className="ajustes-campo">
                                <span className="ajustes-etiqueta">Comisión crédito (%)</span>
                                <input className="input-primary" placeholder="Ej: 2.9" type="number" min="0" step="0.0001" value={form.comision_credito_pct} onChange={e => setForm({ ...form, comision_credito_pct: e.target.value })} style={inputStyle} />
                            </label>
                            <label className="ajustes-campo">
                                <span className="ajustes-etiqueta">Cuota fija por transacción ($)</span>
                                <input className="input-primary" placeholder="Ej: 2.50" type="number" min="0" step="0.01" value={form.comision_fija} onChange={e => setForm({ ...form, comision_fija: e.target.value })} style={inputStyle} />
                            </label>
                        </div>
                        <button
                            type="button"
                            onClick={() => void guardarNuevo()}
                            disabled={ocupado}
                            className="btn-primary"
                            style={{ display: "inline-flex", alignItems: "center", gap: 8, marginTop: 12 }}
                        >
                            <Icon name="Plus" size={15} color="var(--text-on-brand)" /> Agregar terminal
                        </button>
                    </div>
                </div>
            )}

            {eliminarTarget && (
                <ModalConfirmacion
                    icon="Trash2"
                    iconBg="var(--status-error-bg)"
                    iconColor="var(--status-error-text)"
                    titulo={`¿Eliminar la terminal "${eliminarTarget.nombre}"?`}
                    mensaje="Los tickets ya cobrados conservan su historial, pero dejarás de poder elegir esta terminal en el POS."
                    btnConfirmar="Eliminar terminal"
                    btnColor="var(--status-error-main)"
                    onCancelar={() => setEliminarTarget(null)}
                    onConfirmar={() => void confirmarEliminar()}
                />
            )}

            {desconectarTarget && (
                <ModalConfirmacion
                    icon="Unlink"
                    iconBg="#fff8e1"
                    iconColor="#b45309"
                    titulo={`¿Desconectar "${desconectarTarget.nombre}" de Mercado Pago?`}
                    mensaje="La terminal seguirá en tu lista para calcular comisiones, pero el POS ya no le mandará cobros automáticamente. Puedes volver a conectarla cuando quieras."
                    btnConfirmar="Desconectar"
                    btnColor="#b45309"
                    onCancelar={() => setDesconectarTarget(null)}
                    onConfirmar={() => void confirmarDesconectar()}
                />
            )}

            {conectarTarget && (
                <ModalConectarMercadoPago
                    terminal={conectarTarget}
                    onCerrar={() => setConectarTarget(null)}
                    onConectada={() => invalidar()}
                />
            )}
        </>
    )
}
