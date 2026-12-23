"use client"
// ==============================================================================
// src/components/pos/CarritoDesktop.tsx
// Riel lateral del ticket (desktop ≥1024px): cabecera con contador, lista con
// scroll propio y footer siempre visible con total + "Cobrar". El cobro se
// abre como diálogo (CobroDialog) sin ocultar los artículos del ticket.
// ==============================================================================

import { useId, useState } from "react"
import Icon from "@/components/ui/Icon"
import { ModalConfirmar } from "@/components/ui/ModalConfirmar"
import { fmtMoneda } from "@/lib/formato"
import { ListaTicket } from "./ListaTicket"
import type { PosPago } from "./tipos"
import type { Producto } from "@/lib/api"

interface Props {
    pago: PosPago
    productos: Producto[]
}

export function CarritoDesktop({ pago, productos }: Props) {
    const [confirmarVaciar, setConfirmarVaciar] = useState(false)
    const idTitulo = useId()
    const hayItems = pago.carrito.length > 0

    return (
        <aside className="card pos-ticket-rail" aria-labelledby={idTitulo}>
            <div className="pos-ticket-head">
                <h2 id={idTitulo} className="pos-ticket-title">
                    <Icon name="ShoppingCart" size={18} />
                    Ticket
                    {pago.totalItems > 0 && (
                        <span className="pos-ticket-count">{pago.totalItems}</span>
                    )}
                </h2>
            </div>

            <div className="pos-ticket-body">
                <ListaTicket pago={pago} productos={productos} variante="desktop" />
            </div>

            {/* El pie queda visible desde el inicio: total en $0.00 y Cobrar
                deshabilitado dejan claro el estado del ticket sin que el
                cajero tenga que agregar un artículo para descubrir el botón. */}
            <div className="pos-ticket-foot">
                <div className="pos-ticket-total">
                    <span className="pos-ticket-total-label">Total</span>
                    <span className="pos-ticket-total-value">{fmtMoneda(pago.totalCarrito)}</span>
                </div>
                <button
                    type="button"
                    className="pos-btn-cobrar"
                    onClick={pago.togglePanelCobro}
                    disabled={!hayItems}
                >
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
        </aside>
    )
}
