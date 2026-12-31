"use client"
// ==============================================================================
// src/components/pos/ModalClientePos.tsx
// Identificación del cliente en el POS (Fase B del sistema de puntos):
//  - BUSCAR: número o correo exactos → api.verificarCliente (valida la
//    contraseña SOLO si el cliente la tiene configurada; hash en backend).
//  - LISTA: resultados por nombre/número/correo de la cartera.
//  - REGISTRAR: alta al vuelo con los campos configurados del negocio
//    (nombre obligatorio; correo/número/contraseña según Ajustes → Mi Negocio).
// Muestra el saldo de puntos (1 pt = valor del punto configurado).
// ==============================================================================

import { useEffect, useId, useMemo, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import Icon from "@/components/ui/Icon"
import { LoaderInline } from "@/components/ui/Loader"
import { Modal } from "@/components/ui/Modal"
import type { ClientePos } from "@/hooks/usePosCarrito"
import type { ClienteCampos } from "@/types"

interface Props {
    campos: ClienteCampos
    valorPunto: number
    onSeleccionar: (cliente: ClientePos) => void
    onCancelar: () => void
}

export function ModalClientePos({ campos, valorPunto, onSeleccionar, onCancelar }: Props) {
    const [modo, setModo] = useState<"buscar" | "registrar">("buscar")
    const idTitulo = useId()

    // ── Modo buscar: identificación por número/correo (+ contraseña si hay config)
    const [identificador, setIdentificador] = useState("")
    const [pin, setPin] = useState("")
    const [error, setError] = useState("")
    const [verificando, setVerificando] = useState(false)

    // Lista viva de la cartera para elegir por nombre (debounce simple)
    const [filtrosBusqueda, setFiltrosBusqueda] = useState("")
    const [busquedaDebounced, setBusquedaDebounced] = useState("")
    useEffect(() => {
        const t = setTimeout(() => setBusquedaDebounced(filtrosBusqueda), 300)
        return () => clearTimeout(t)
    }, [filtrosBusqueda])
    const clientesQuery = useQuery({
        queryKey: ["clientes-pos", busquedaDebounced],
        queryFn: () => api.getClientes({ q: busquedaDebounced || undefined }),
        enabled: modo === "buscar",
    })

    // ── Modo registrar: alta al vuelo con campos dinámicos
    const [form, setForm] = useState({ nombre: "", email: "", telefono: "", pin: "" })
    const [registrando, setRegistrando] = useState(false)

    const refIdentificador = useRef<HTMLInputElement>(null)
    useEffect(() => {
        refIdentificador.current?.focus()
    }, [])

    const resultados = useMemo(() => (clientesQuery.data ?? []).slice(0, 6), [clientesQuery.data])

    function aIdentificador(c: { telefono?: string | null; email?: string | null }): string | null {
        return c.telefono || c.email || null
    }

    async function identificarDesde(dato: string, pinAUsar: string) {
        setError("")
        setVerificando(true)
        try {
            const res = await api.verificarCliente(dato, pinAUsar || undefined)
            onSeleccionar({
                id: res.cliente.id,
                nombre: res.cliente.nombre,
                saldo: res.cliente.saldo_puntos,
            })
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : "No se pudo identificar al cliente")
        } finally {
            setVerificando(false)
        }
    }

    function faltantesRegistro(): string[] {
        const f: string[] = []
        if (!form.nombre.trim()) f.push("nombre")
        if (campos.email.requerido && !form.email.trim()) f.push("correo")
        if (campos.telefono.requerido && !form.telefono.trim()) f.push("número")
        if (campos.pin.requerido && !form.pin.trim()) f.push("contraseña")
        return f
    }

    async function registrar() {
        const faltan = faltantesRegistro()
        if (faltan.length > 0) {
            setError(`Campos obligatorios: ${faltan.join(", ")}`)
            return
        }
        setError("")
        setRegistrando(true)
        try {
            const res = await api.crearCliente({
                nombre: form.nombre.trim(),
                email: form.email.trim() || undefined,
                telefono: form.telefono.trim() || undefined,
                pin: campos.pin.activo && form.pin.trim() ? form.pin.trim() : undefined,
            })
            onSeleccionar({ id: res.cliente.id, nombre: res.cliente.nombre, saldo: 0 })
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : "Error al registrar el cliente")
        } finally {
            setRegistrando(false)
        }
    }

    return (
        <Modal open onClose={onCancelar} labelledBy={idTitulo} maxWidth={460} sheet>
            <div className="ui-modal-head">
                <h3 id={idTitulo} className="pos-modal-title">Cliente en el ticket</h3>
                <button type="button" className="ui-modal-close" onClick={onCancelar} aria-label="Cerrar">
                    <Icon name="X" size={18} />
                </button>
            </div>

            <div className="ui-modal-body">
                <p className="pos-modal-sub" style={{ marginTop: 0 }}>
                    Identifica al cliente para canjear y ganar puntos{campos.pin.activo ? " (pide su contraseña si la configuró)" : ""}.
                </p>

                {/* Toggle buscar / registrar */}
                <div className="pos-methods" style={{ marginTop: 14 }} role="group" aria-label="Buscar o registrar cliente">
                    <button
                        type="button"
                        className="pos-method"
                        aria-pressed={modo === "buscar"}
                        onClick={() => setModo("buscar")}
                    >
                        Buscar en cartera
                    </button>
                    <button
                        type="button"
                        className="pos-method"
                        aria-pressed={modo === "registrar"}
                        onClick={() => setModo("registrar")}
                    >
                        Registrar nuevo
                    </button>
                </div>

                {modo === "buscar" ? (
                    <div className="pos-cobro-stack" style={{ marginTop: 14 }}>
                        <label className="pos-field">
                            <span className="pos-field-label">Número o correo del cliente *</span>
                            <input
                                ref={refIdentificador}
                                className="pos-input"
                                type="text"
                                value={identificador}
                                onChange={e => setIdentificador(e.target.value)}
                                onKeyDown={e => e.key === "Enter" && identificador.trim() && identificarDesde(identificador, pin)}
                                placeholder="998 123 4567"
                            />
                        </label>
                        {campos.pin.activo && (
                            <label className="pos-field">
                                <span className="pos-field-label">
                                    Contraseña {campos.pin.requerido ? "(si el cliente la configuró)" : "(opcional)"}
                                </span>
                                <input
                                    className="pos-input"
                                    type="password"
                                    value={pin}
                                    onChange={e => setPin(e.target.value)}
                                    onKeyDown={e => e.key === "Enter" && identificador.trim() && identificarDesde(identificador, pin)}
                                    placeholder="••••"
                                />
                            </label>
                        )}
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={() => identificarDesde(identificador, pin)}
                            disabled={!identificador.trim() || verificando}
                            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%" }}
                        >
                            <Icon name="BadgeCheck" size={16} /> {verificando ? "Verificando…" : "Identificar cliente"}
                        </button>

                        {/* Resultados de la cartera para elegir por nombre */}
                        <div className="pos-field">
                            <label className="pos-field-label" htmlFor="pos-cliente-filtro">O elige de la cartera</label>
                            <input
                                id="pos-cliente-filtro"
                                className="pos-input"
                                type="text"
                                value={filtrosBusqueda}
                                onChange={e => setFiltrosBusqueda(e.target.value)}
                                placeholder="Buscar por nombre…"
                            />
                            <div style={{ marginTop: 4, maxHeight: 200, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
                                {clientesQuery.isPending && (
                                    <LoaderInline mensaje="Buscando…" size={12} />
                                )}
                                {!clientesQuery.isPending && resultados.length === 0 && (
                                    <p className="pos-hint">
                                        {busquedaDebounced ? "Sin resultados." : "Cartera vacía — registra al primer cliente."}
                                    </p>
                                )}
                                {resultados.map(c => {
                                    const dato = aIdentificador(c)
                                    return (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => dato ? identificarDesde(dato, pin) : setError("Este cliente no tiene número ni correo para identificarse; regístralo de nuevo o quita la contraseña")}
                                            style={{
                                                display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10,
                                                minHeight: 48, padding: "10px 12px", borderRadius: 10, cursor: "pointer",
                                                border: "1px solid var(--border-subtle)", background: "var(--surface-sunken)", textAlign: "left",
                                                color: "var(--text-primary)",
                                            }}
                                        >
                                            <span style={{ minWidth: 0 }}>
                                                <span style={{ display: "block", fontSize: "0.88rem", fontWeight: 800, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.nombre}</span>
                                                <span style={{ display: "block", fontSize: "0.74rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                                                    {c.telefono || c.email || "sin contacto"}
                                                </span>
                                            </span>
                                            <span className="pos-hint" style={{ fontWeight: 800, whiteSpace: "nowrap", color: "var(--text-brand)" }}>
                                                {c.saldo_puntos} pts
                                            </span>
                                        </button>
                                    )
                                })}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="pos-cobro-stack" style={{ marginTop: 14 }}>
                        <label className="pos-field">
                            <span className="pos-field-label">Nombre *</span>
                            <input
                                className="pos-input"
                                type="text"
                                value={form.nombre}
                                onChange={e => setForm({ ...form, nombre: e.target.value })}
                                placeholder="Ej. María López"
                                autoComplete="off"
                            />
                        </label>
                        {campos.email.activo && (
                            <label className="pos-field">
                                <span className="pos-field-label">Correo {campos.email.requerido ? "*" : "(opcional)"}</span>
                                <input
                                    className="pos-input"
                                    type="email"
                                    value={form.email}
                                    onChange={e => setForm({ ...form, email: e.target.value })}
                                    placeholder="cliente@correo.com"
                                    autoComplete="off"
                                />
                            </label>
                        )}
                        {campos.telefono.activo && (
                            <label className="pos-field">
                                <span className="pos-field-label">Número {campos.telefono.requerido ? "*" : "(opcional)"}</span>
                                <input
                                    className="pos-input"
                                    type="tel"
                                    value={form.telefono}
                                    onChange={e => setForm({ ...form, telefono: e.target.value })}
                                    placeholder="998 123 4567"
                                    autoComplete="off"
                                />
                            </label>
                        )}
                        {campos.pin.activo && (
                            <label className="pos-field">
                                <span className="pos-field-label">Contraseña {campos.pin.requerido ? "*" : "(opcional)"}</span>
                                <input
                                    className="pos-input"
                                    type="password"
                                    value={form.pin}
                                    onChange={e => setForm({ ...form, pin: e.target.value })}
                                    placeholder="La usará en el POS para identificarse"
                                    autoComplete="new-password"
                                />
                            </label>
                        )}
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={registrando ? undefined : registrar}
                            disabled={registrando}
                            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%" }}
                        >
                            <Icon name="UserRoundPlus" size={16} /> {registrando ? "Registrando…" : "Registrar y usar"}
                        </button>
                    </div>
                )}

                {error && <p className="pos-hint pos-hint--error" role="alert" style={{ marginTop: 10 }}>{error}</p>}
            </div>

            <div className="ui-modal-foot">
                <button type="button" className="btn-ghost" onClick={onCancelar} style={{ width: "100%" }}>
                    Cancelar
                </button>
            </div>
        </Modal>
    )
}
