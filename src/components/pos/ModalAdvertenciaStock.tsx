// ==============================================================================
// src/components/pos/ModalAdvertenciaStock.tsx
// Modal de advertencia por stock insuficiente: se muestra antes de cobrar
// cuando hay productos sin stock suficiente; el vendedor decide si procede
// (el inventario quedará en negativo).
// ==============================================================================

import { useId } from "react"
import Icon from "@/components/ui/Icon"
import { Modal } from "@/components/ui/Modal"

interface Props {
    nombres: string
    onConfirmar: () => void
    onCancelar: () => void
}

export function ModalAdvertenciaStock({ nombres, onConfirmar, onCancelar }: Props) {
    const idTitulo = useId()
    return (
        <Modal open onClose={onCancelar} labelledBy={idTitulo} maxWidth={400} sheet>
            <div className="ui-modal-head">
                <h3 id={idTitulo} className="pos-modal-title">Stock insuficiente</h3>
                <button type="button" className="ui-modal-close" onClick={onCancelar} aria-label="Cerrar">
                    <Icon name="X" size={18} />
                </button>
            </div>
            <div className="ui-modal-body">
                <div className="pos-advertencia-icon">
                    <Icon name="TriangleAlert" size={30} color="var(--status-error-text)" />
                </div>
                <p className="pos-hint" style={{ textAlign: "center", fontWeight: 700 }}>
                    No hay stock suficiente de:
                </p>
                <p className="pos-advertencia-names">{nombres}</p>
                <p className="pos-hint" style={{ textAlign: "center" }}>
                    ¿Deseas proceder con la venta de todas formas?
                    El inventario quedará en <strong style={{ color: "var(--status-error-text)" }}>negativo</strong>.
                </p>
            </div>
            <div className="ui-modal-foot">
                <div className="pos-confirm-actions" style={{ marginTop: 0 }}>
                    <button type="button" className="btn-ghost" onClick={onCancelar}>Cancelar</button>
                    <button type="button" className="btn-primary" onClick={onConfirmar}>Sí, cobrar</button>
                </div>
            </div>
        </Modal>
    )
}
