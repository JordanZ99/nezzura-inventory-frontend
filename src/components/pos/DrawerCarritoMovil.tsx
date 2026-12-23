"use client"
// ==============================================================================
// src/components/pos/DrawerCarritoMovil.tsx
// Bottom sheet del ticket (móvil / tablet <1024px) sobre <dialog> nativo:
// cabecera y footer fijos, lista con scroll propio. "Cobrar" cierra el sheet
// y abre el diálogo de cobro (CobroDialog) para no perder el ticket de vista.
// ==============================================================================

import { useId, useState, useEffect } from "react"
import Icon from "@/components/ui/Icon"
import { Modal } from "@/components/ui/Modal"
import { ModalConfirmar } from "@/components/ui/ModalConfirmar"
import { fmtMoneda } from "@/lib/formato"
import { ListaTicket } from "./ListaTicket"
import type { PosPago } from "./tipos"
import type { Producto } from "@/lib/api"

interface Props {
    pago: PosPago
    productos: Producto[]
    setCarritoAbierto: (abierto: boolean) => void
}

export function DrawerCarritoMovil({ pago, productos, setCarritoAbierto }: Props) {
    const [confirmarVaciar, setConfirmarVaciar] = useState(false)
    const idTitulo = useId()
    const hayItems = pago.carrito.length > 0

    // Si la ventana cruza a escritorio (≥1024px) con el sheet abierto, se
    // cierra: ahí el ticket ya vive en el riel lateral y un modal flotante
    // sobraría (además mantendría el fondo inerte).
    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1024px)")
        const cerrarEnEscritorio = () => {
            if (mq.matches) setCarritoAbierto(false)
        }
        cerrarEnEscritorio()
        mq.addEventListener?.("change", cerrarEnEscritorio)
        return () => mq.removeEventListener?.("change", cerrarEnEscritorio)
    }, [setCarritoAbierto])

    function cerrar() {
        setCarritoAbierto(false)
    }

    function irACobrar() {
        // Cierra el sheet y abre el cobro: el diálogo de cobro queda encima
        // del catálogo (no dentro del sheet) para que Escape/backdrop vuelvan
        // al POS y no a una lista tapada.
        setCarritoAbierto(false)
        pago.togglePanelCobro()
    }

    return (
        <>
            <Modal
                open
                onClose={cerrar}
                labelledBy={idTitulo}
                sheet
                maxWidth={520}
                className="pos-ticket-sheet"
            >
                <div className="ui-modal-head">
                    <h2 id={idTitulo} className="pos-ticket-title">
                        <Icon name="ShoppingCart" size={18} />
                        Ticket
                        {pago.totalItems > 0 && (
                            <span className="pos-ticket-count">{pago.totalItems}</span>
                        )}
                    </h2>
                    <button
                        type="button"
                        className="ui-modal-close"
                        onClick={cerrar}
                        aria-label="Cerrar ticket"
                    >
                        <Icon name="X" size={18} />
                    </button>
                </div>

                <div className="ui-modal-body pos-ticket-body">
                    <ListaTicket pago={pago} productos={productos} variante="movil" />
                </div>

                {/* Mismo pie siempre visible que el riel de escritorio: con el
                    ticket vacío muestra $0.00 y Cobrar deshabilitado. */}
                <div className="ui-modal-foot">
                    <div className="pos-ticket-total">
                        <span className="pos-ticket-total-label">Total</span>
                        <span className="pos-ticket-total-value">{fmtMoneda(pago.totalCarrito)}</span>
                    </div>
                    <button type="button" className="pos-btn-cobrar" onClick={irACobrar} disabled={!hayItems}>
                        <Icon name="CreditCard" size={18} />
                        Cobrar {fmtMoneda(pago.totalCarrito)}
                    </button>
                    {hayItems && (
                        <button
                            type="button"
                            className="pos-vaciar"
                            onClick={() => setConfirmarVaciar(true)}
                        >
                            Vaciar ticket
                        </button>
                    )}
                </div>
            </Modal>

            {confirmarVaciar && (
                <ModalConfirmar
                    open
                    titulo="¿Vaciar el ticket?"
                    mensaje="Se quitarán todos los artículos del ticket actual. Esta acción no se puede deshacer."
                    textoConfirmar="Sí, vaciar"
                    peligro
                    onConfirmar={() => {
                        setConfirmarVaciar(false)
                        pago.vaciarCarrito()
                    }}
                    onCancelar={() => setConfirmarVaciar(false)}
                />
            )}
        </>
    )
}
