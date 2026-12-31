"use client"
// ==============================================================================
// src/components/pos/ModalPagoTerminal.tsx
// Modal de espera del cobro en una terminal física (Mercado Pago Point):
// muestra el monto enviado, el avance (enviando → esperando pago → aprobado →
// registrando venta) y el error si la terminal rechaza o cancela. Mientras el
// pago está en vuelo no se puede cerrar con Escape/backdrop: solo cancelar el
// cobro en la terminal. La venta jamás se registra desde aquí: la registra el
// backend cuando el proveedor confirma el pago.
// ==============================================================================

import { useId } from "react"
import Icon from "@/components/ui/Icon"
import { Modal } from "@/components/ui/Modal"
import { fmtMoneda } from "@/lib/formato"
import type { PosPago } from "./tipos"

const ESTADOS_FALLO = ["rechazado", "cancelado", "expirado", "error"]
const ESTADOS_CANCELABLES = ["enviando", "pendiente", "revisar"]

export function ModalPagoTerminal({ pago }: { pago: PosPago }) {
    const idTitulo = useId()
    const pt = pago.pagoTerminal
    if (!pt) return null

    const esFallo = ESTADOS_FALLO.includes(pt.estado)
    const esAprobado = pt.estado === "aprobado" || pt.estado === "finalizando"
    const aprobadoConError = pt.estado === "aprobado" && Boolean(pt.error)
    const enEspera = ["enviando", "pendiente", "cancelando", "revisar"].includes(pt.estado)
    // Solo se cierra cuando no hubo pago. Tras un pago aprobado con error de
    // registro únicamente se permite reintentar el registro (no cobrar de nuevo).
    const puedeCerrar = esFallo
    const puedeCancelar = ESTADOS_CANCELABLES.includes(pt.estado) && !pt.cancelando

    const titulo = (() => {
        if (pt.estado === "finalizando") return "Registrando la venta…"
        if (pt.estado === "aprobado") return "Pago aprobado"
        if (pt.estado === "revisar") return "Revisa la terminal"
        if (pt.estado === "cancelando") return "Cancelando cobro…"
        if (esFallo) return "El cobro no se completó"
        if (pt.estado === "enviando") return "Enviando el monto a la terminal…"
        return "Esperando pago en la terminal"
    })()

    const mensaje = (() => {
        if (pt.error) return pt.error
        if (pt.mensaje) return pt.mensaje
        if (pt.estado === "aprobado" || pt.estado === "finalizando") return "El pago fue confirmado. Estamos registrando la venta."
        if (pt.estado === "enviando") return "Conectando con la terminal…"
        if (pt.estado === "pendiente") return "Pide al cliente que acerque o inserte su tarjeta y complete el pago."
        if (pt.estado === "revisar") return "La terminal pide revisar el cobro; confirma en la terminal antes de reintentar."
        if (esFallo) return "No se registró ninguna venta. Puedes volver a intentarlo."
        return ""
    })()

    const icono = pt.estado === "aprobado" || pt.estado === "finalizando"
        ? <Icon name="CircleCheck" size={30} color="var(--status-success-text)" />
        : esFallo
            ? <Icon name="CircleX" size={30} color="var(--status-error-text)" />
            : <Icon name="LoaderCircle" size={30} color="var(--text-brand)" className="carga-girar" />

    return (
        <Modal
            open
            onClose={puedeCerrar ? pago.cerrarModalPagoTerminal : undefined}
            labelledBy={idTitulo}
            maxWidth={420}
        >
            <div className="ui-modal-head">
                <h2 id={idTitulo} className="pos-ticket-title">
                    {titulo}
                </h2>
                {puedeCerrar && (
                    <button
                        type="button"
                        className="ui-modal-close"
                        onClick={pago.cerrarModalPagoTerminal}
                        aria-label="Cerrar"
                    >
                        <Icon name="X" size={18} />
                    </button>
                )}
            </div>

            <div className="ui-modal-body" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, textAlign: "center" }}>
                <div aria-hidden="true" style={{ display: "grid", placeItems: "center", width: 56, height: 56, borderRadius: "50%", background: "var(--surface-sunken)" }}>
                    {icono}
                </div>
                <div>
                    <p style={{ margin: 0, fontSize: "0.78rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.4 }}>
                        {pt.terminalNombre}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: "2rem", fontWeight: 800, color: "var(--text-primary)", lineHeight: 1.1 }}>
                        {fmtMoneda(pt.monto)}
                    </p>
                </div>
                <p
                    role={pt.error || esFallo ? "alert" : "status"}
                    aria-live="polite"
                    style={{
                        margin: 0,
                        fontSize: "0.86rem",
                        fontWeight: 600,
                        lineHeight: 1.5,
                        color: pt.error || esFallo ? "var(--status-error-text)" : "var(--text-secondary)",
                    }}
                >
                    {mensaje}
                </p>
                {enEspera && !esFallo && (
                    <p style={{ margin: 0, fontSize: "0.74rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                        La venta se registra automáticamente cuando la terminal confirme el pago.
                    </p>
                )}
                {aprobadoConError && (
                    <p style={{ margin: 0, fontSize: "0.76rem", fontWeight: 700, color: "#b45309" }}>
                        El cliente ya pagó. No vuelvas a mandar el cobro a la terminal: solo hay que reintentar el registro de la venta.
                    </p>
                )}
            </div>

            <div className="ui-modal-foot" style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                {puedeCancelar && (
                    <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => void pago.cancelarPagoTerminalEnCurso()}
                        disabled={pt.cancelando}
                        style={{ minHeight: 42, padding: "9px 16px" }}
                    >
                        {pt.cancelando ? "Cancelando…" : "Cancelar cobro"}
                    </button>
                )}
                {aprobadoConError && (
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={pago.reintentarFinalizarPagoTerminal}
                        style={{ minHeight: 42, padding: "9px 16px" }}
                    >
                        Reintentar registro
                    </button>
                )}
                {esFallo && (
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={pago.cerrarModalPagoTerminal}
                        style={{ minHeight: 42, padding: "9px 16px" }}
                    >
                        Volver al cobro
                    </button>
                )}
            </div>
        </Modal>
    )
}
