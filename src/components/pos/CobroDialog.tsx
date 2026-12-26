"use client"
// ==============================================================================
// src/components/pos/CobroDialog.tsx
// Diálogo de cobro del POS sobre <dialog> nativo: se abre ENCIMA del ticket
// sin reemplazar los artículos. Cabecera fija, cuerpo con scroll (PanelCobro)
// y footer fijo con la acción única "Confirmar cobro · $X". En móvil se
// presenta como bottom sheet.
// ==============================================================================

import { useId } from "react"
import Icon from "@/components/ui/Icon"
import { Modal } from "@/components/ui/Modal"
import { fmtMoneda } from "@/lib/formato"
import { PanelCobro } from "./PanelCobro"
import type { PosPago } from "./tipos"
import type { Terminal } from "@/lib/api"

interface Props {
    pago: PosPago
    terminales: Terminal[]
}

export function CobroDialog({ pago, terminales }: Props) {
    const idTitulo = useId()
    const montoFinal = pago.totalAPagarDinero ?? pago.totalAPagar
    const etiquetaMonto = pago.valorCanje > 0 ? "A pagar en dinero" : "Total a pagar"
    const cobraEnTerminal = pago.debeCobrarEnTerminal

    return (
        <Modal
            open
            onClose={pago.togglePanelCobro}
            labelledBy={idTitulo}
            sheet
            maxWidth={560}
            className="pos-cobro-dialog"
        >
            <div className="ui-modal-head">
                <div style={{ minWidth: 0 }}>
                    <h2 id={idTitulo} className="pos-ticket-title">Cobro</h2>
                    <p className="pos-cobro-head-sub">
                        {pago.totalItems} artículo{pago.totalItems === 1 ? "" : "s"} · {etiquetaMonto} {fmtMoneda(montoFinal)}
                    </p>
                </div>
                <button
                    type="button"
                    className="ui-modal-close"
                    onClick={pago.togglePanelCobro}
                    aria-label="Cerrar cobro y volver al ticket"
                >
                    <Icon name="X" size={18} />
                </button>
            </div>

            <div className="ui-modal-body">
                <PanelCobro pago={pago} terminales={terminales} />
            </div>

            <div className="ui-modal-foot">
                <button
                    type="button"
                    className="pos-btn-cobrar"
                    onClick={pago.cobrarConAdvertencia}
                    disabled={pago.cobrando}
                >
                    <Icon name={cobraEnTerminal ? "CreditCard" : "Check"} size={18} />
                    {pago.cobrando
                        ? "Procesando…"
                        : cobraEnTerminal
                            ? `Cobrar en terminal · ${fmtMoneda(montoFinal)}`
                            : `Confirmar cobro · ${fmtMoneda(montoFinal)}`}
                </button>
            </div>
        </Modal>
    )
}
