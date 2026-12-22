"use client"
// ==============================================================================
// src/components/ui/ModalConfirmar.tsx
// Confirmación reutilizable sobre Modal (p. ej. vaciar el ticket del POS).
// ==============================================================================

import { useId } from "react"
import { Modal } from "@/components/ui/Modal"
import Icon from "@/components/ui/Icon"

interface Props {
    open: boolean
    titulo: string
    mensaje: string
    textoConfirmar: string
    textoCancelar?: string
    peligro?: boolean
    onConfirmar: () => void
    onCancelar: () => void
}

export function ModalConfirmar({
    open,
    titulo,
    mensaje,
    textoConfirmar,
    textoCancelar = "Cancelar",
    peligro = false,
    onConfirmar,
    onCancelar,
}: Props) {
    const idTitulo = useId()
    return (
        <Modal open={open} onClose={onCancelar} labelledBy={idTitulo} maxWidth={380}>
            <div className="ui-modal-head">
                <h2 id={idTitulo} className="pos-modal-title">{titulo}</h2>
                <button type="button" className="ui-modal-close" onClick={onCancelar} aria-label="Cerrar">
                    <Icon name="X" size={18} />
                </button>
            </div>
            <div className="ui-modal-body">
                <p className="pos-modal-sub" style={{ marginTop: 0 }}>{mensaje}</p>
            </div>
            <div className="ui-modal-foot">
                <div className="pos-confirm-actions" style={{ marginTop: 0 }}>
                    <button type="button" className="btn-ghost" onClick={onCancelar}>
                        {textoCancelar}
                    </button>
                    <button type="button" className={peligro ? "btn-danger" : "btn-primary"} onClick={onConfirmar}>
                        {textoConfirmar}
                    </button>
                </div>
            </div>
        </Modal>
    )
}
