"use client"
// ==============================================================================
// src/components/personalizacion/ModalConectarMercadoPago.tsx
// Conexión sencilla de una terminal del catálogo con Mercado Pago Point:
//   1. Si no hay cuenta conectada, pide el Access Token (se guarda cifrado en
//      el backend; nunca se devuelve ni se persiste en el navegador).
//   2. Lista las terminales físicas de la cuenta y deja elegir una en modo PDV.
//   3. Vincula la terminal física a la terminal del catálogo y, opcionalmente,
//      la marca como predeterminada para el cobro con tarjeta.
// ==============================================================================

import { useEffect, useId, useState } from "react"
import Icon from "@/components/ui/Icon"
import { Modal } from "@/components/ui/Modal"
import { useToast } from "@/components/ui/Toast"
import { api } from "@/lib/api"
import type { Terminal, TerminalMercadoPago } from "@/types"

interface Props {
    terminal: Terminal
    onCerrar: () => void
    onConectada: () => void
}

export function ModalConectarMercadoPago({ terminal, onCerrar, onConectada }: Props) {
    const { mostrarMsg } = useToast()
    const idTitulo = useId()
    const idToken = useId()
    const [cargando, setCargando] = useState(true)
    const [cuentaConectada, setCuentaConectada] = useState(false)
    const [token, setToken] = useState("")
    const [mostrarToken, setMostrarToken] = useState(false)
    const [descubiertas, setDescubiertas] = useState<TerminalMercadoPago[]>([])
    const [seleccionada, setSeleccionada] = useState<string>(terminal.proveedor_terminal_id || "")
    const [webhookUrl, setWebhookUrl] = useState("")
    const [predeterminada, setPredeterminada] = useState(Boolean(terminal.predeterminada))
    const [guardando, setGuardando] = useState(false)
    const [error, setError] = useState("")

    // Al abrir: intenta usar la cuenta ya conectada. Si no existe (o el token
    // ya no sirve), muestra el paso del Access Token.
    useEffect(() => {
        let cancelado = false
        async function cargar() {
            try {
                const res = await api.getTerminalesMercadoPago()
                if (cancelado) return
                setCuentaConectada(true)
                setDescubiertas(res.terminales || [])
                setWebhookUrl(res.webhook_url || "")
                if (terminal.proveedor_terminal_id) setSeleccionada(terminal.proveedor_terminal_id)
            } catch {
                // No hay cuenta conectada todavía (o el token venció): se pide
                // el Access Token. Es el flujo normal la primera vez.
                if (!cancelado) setCuentaConectada(false)
            } finally {
                if (!cancelado) setCargando(false)
            }
        }
        void cargar()
        return () => { cancelado = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    async function conectarCuenta() {
        const limpio = token.trim()
        if (!limpio) {
            setError("Pega el Access Token de tu cuenta de Mercado Pago")
            return
        }
        setGuardando(true)
        setError("")
        try {
            const res = await api.conectarMercadoPago(limpio)
            setCuentaConectada(true)
            setDescubiertas(res.terminales || [])
            setWebhookUrl(res.webhook_url || "")
            setToken("")
            mostrarMsg(true, "Cuenta de Mercado Pago conectada")
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : "No se pudo conectar con Mercado Pago")
        } finally {
            setGuardando(false)
        }
    }

    async function guardarVinculo() {
        if (!seleccionada) {
            setError("Selecciona la terminal física que quieres usar en este negocio")
            return
        }
        setGuardando(true)
        setError("")
        try {
            await api.vincularTerminal(terminal.id, {
                proveedor: "mercadopago",
                proveedor_terminal_id: seleccionada,
                predeterminada,
            })
            mostrarMsg(true, "Terminal conectada a Mercado Pago")
            onConectada()
            onCerrar()
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : "No se pudo conectar la terminal")
        } finally {
            setGuardando(false)
        }
    }

    async function copiarWebhook() {
        if (!webhookUrl) return
        try {
            await navigator.clipboard.writeText(webhookUrl)
            mostrarMsg(true, "URL de notificaciones copiada")
        } catch {
            mostrarMsg(false, "No se pudo copiar. Selecciona la URL manualmente.")
        }
    }

    const conectada = Boolean(terminal.proveedor && terminal.proveedor_terminal_id)

    return (
        <Modal open onClose={onCerrar} labelledBy={idTitulo} sheet maxWidth={540}>
            <div className="ui-modal-head">
                <div style={{ minWidth: 0 }}>
                    <h2 id={idTitulo} className="pos-ticket-title">
                        <Icon name="CreditCard" size={18} />
                        Conectar con Mercado Pago
                    </h2>
                    <p style={{ margin: "4px 0 0", fontSize: "0.76rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                        {terminal.nombre}
                    </p>
                </div>
                <button type="button" className="ui-modal-close" onClick={onCerrar} aria-label="Cerrar">
                    <Icon name="X" size={18} />
                </button>
            </div>

            <div className="ui-modal-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {conectada && (
                    <div style={{
                        padding: "10px 12px", borderRadius: 10,
                        background: "var(--primary-soft)", border: "1px solid var(--border-subtle)",
                        fontSize: "0.78rem", fontWeight: 700, color: "var(--text-brand)",
                        display: "flex", alignItems: "center", gap: 8,
                    }}>
                        <Icon name="Check" size={15} />
                        Ya conectada a {terminal.proveedor_terminal_id}
                    </div>
                )}

                {cargando ? (
                    <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                        Cargando terminales de tu cuenta…
                    </p>
                ) : !cuentaConectada ? (
                    <>
                        <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                            Pega el <strong>Access Token</strong> de tu cuenta de Mercado Pago.
                            Lo encuentras en Mercado Pago → Developers → Tus integraciones → credenciales de producción.
                            Lo guardamos cifrado en el servidor y nunca lo mostramos de nuevo.
                        </p>
                        <label htmlFor={idToken} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <span className="ajustes-etiqueta">Access Token de Mercado Pago</span>
                            <div style={{ display: "flex", gap: 8 }}>
                                <input
                                    id={idToken}
                                    className="input-primary"
                                    type={mostrarToken ? "text" : "password"}
                                    value={token}
                                    onChange={e => setToken(e.target.value)}
                                    placeholder="APP_USR-..."
                                    autoComplete="off"
                                    spellCheck={false}
                                    style={{ flex: 1, fontFamily: "monospace", fontSize: "0.8rem" }}
                                />
                                <button
                                    type="button"
                                    className="btn-ghost"
                                    onClick={() => setMostrarToken(v => !v)}
                                    aria-label={mostrarToken ? "Ocultar token" : "Mostrar token"}
                                    style={{ padding: "8px 10px" }}
                                >
                                    {mostrarToken ? "Ocultar" : "Ver"}
                                </button>
                            </div>
                        </label>
                        <button
                            type="button"
                            className="btn-primary"
                            onClick={() => void conectarCuenta()}
                            disabled={guardando}
                            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}
                        >
                            <Icon name="Link" size={15} color="var(--text-on-brand)" />
                            {guardando ? "Conectando…" : "Buscar mis terminales"}
                        </button>
                    </>
                ) : descubiertas.length === 0 ? (
                    <>
                        <p style={{ margin: 0, fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                            Tu cuenta de Mercado Pago está conectada, pero no tiene terminales Point activas.
                            Agrega o activa una terminal en Mercado Pago (debe estar en modo integrado PDV) y vuelve a intentarlo.
                        </p>
                        <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => { setCuentaConectada(false); setError(""); setToken("") }}
                            style={{ fontSize: "0.76rem", alignSelf: "flex-start" }}
                        >
                            Usar otro Access Token
                        </button>
                    </>
                ) : (
                    <>
                        <div>
                            <p className="ajustes-etiqueta" style={{ marginBottom: 8 }}>
                                Terminal física de Mercado Pago
                            </p>
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                {descubiertas.map(t => {
                                    const modo = (t.operating_mode || "").toUpperCase()
                                    const noPdv = modo && modo !== "PDV"
                                    const activa = seleccionada === t.id
                                    return (
                                        <button
                                            key={t.id}
                                            type="button"
                                            onClick={() => { if (!noPdv) { setSeleccionada(t.id); setError("") } }}
                                            disabled={Boolean(noPdv)}
                                            aria-pressed={activa}
                                            style={{
                                                textAlign: "left", padding: "11px 12px", borderRadius: 12,
                                                border: activa ? "2px solid var(--border-accent)" : "1px solid var(--border-subtle)",
                                                background: activa ? "var(--primary-soft)" : "var(--surface-sunken)",
                                                cursor: noPdv ? "not-allowed" : "pointer",
                                                opacity: noPdv ? 0.65 : 1,
                                                display: "flex", alignItems: "center", justifyContent: "space-between",
                                                gap: 10, width: "100%",
                                            }}
                                        >
                                            <span style={{ minWidth: 0 }}>
                                                <span style={{ display: "block", fontWeight: 800, fontSize: "0.82rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis" }}>
                                                    {t.id}
                                                </span>
                                                <span style={{ display: "block", fontSize: "0.72rem", fontWeight: 600, color: "var(--text-secondary)", marginTop: 2 }}>
                                                    {noPdv
                                                        ? `Modo ${modo} — ponla en modo integrado (PDV) en Mercado Pago para poder usarla`
                                                        : "Lista para recibir cobros del gestor"}
                                                </span>
                                            </span>
                                            {activa && !noPdv && <Icon name="Check" size={17} color="var(--text-brand)" />}
                                        </button>
                                    )
                                })}
                            </div>
                        </div>

                        <label style={{ display: "flex", alignItems: "center", gap: 9, fontSize: "0.8rem", fontWeight: 700, color: "var(--text-primary)", cursor: "pointer" }}>
                            <input
                                type="checkbox"
                                checked={predeterminada}
                                onChange={e => setPredeterminada(e.target.checked)}
                            />
                            Usar esta terminal por defecto al cobrar con tarjeta
                        </label>

                        {webhookUrl && (
                            <details style={{ fontSize: "0.76rem", color: "var(--text-secondary)" }}>
                                <summary style={{ cursor: "pointer", fontWeight: 700 }}>
                                    Registrar avisos automáticos de pago (recomendado)
                                </summary>
                                <p style={{ margin: "8px 0 6px", lineHeight: 1.45 }}>
                                    Copia esta URL y agrégala en Mercado Pago → Notificaciones (evento <strong>order</strong>).
                                    Sirve para registrar la venta aunque cierres la app justo después de que el cliente pague.
                                </p>
                                <div style={{ display: "flex", gap: 6 }}>
                                    <input
                                        className="input-primary"
                                        readOnly
                                        value={webhookUrl}
                                        aria-label="URL de notificaciones de Mercado Pago"
                                        style={{ flex: 1, fontSize: "0.72rem" }}
                                        onFocus={e => e.currentTarget.select()}
                                    />
                                    <button type="button" className="btn-ghost" onClick={() => void copiarWebhook()} style={{ fontSize: "0.74rem", padding: "7px 10px" }}>
                                        Copiar
                                    </button>
                                </div>
                            </details>
                        )}

                        <button
                            type="button"
                            className="btn-primary"
                            onClick={() => void guardarVinculo()}
                            disabled={guardando || !seleccionada}
                            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}
                        >
                            <Icon name="Check" size={15} color="var(--text-on-brand)" />
                            {guardando ? "Conectando…" : "Conectar esta terminal"}
                        </button>

                        <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => { setCuentaConectada(false); setDescubiertas([]); setError(""); setToken("") }}
                            style={{ fontSize: "0.76rem", alignSelf: "flex-start" }}
                        >
                            Usar otro Access Token
                        </button>
                    </>
                )}

                {error && (
                    <p role="alert" style={{ margin: 0, fontSize: "0.78rem", fontWeight: 700, color: "var(--status-error-text)" }}>
                        {error}
                    </p>
                )}
            </div>
        </Modal>
    )
}
