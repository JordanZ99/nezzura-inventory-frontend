"use client"
// ==============================================================================
// src/components/pos/ModalVentaLibre.tsx
// Mini-form de la Venta libre (migración 036): se abre desde el botón de la
// barra del catálogo. Cobra algo que NO está registrado en inventario:
// descripción opcional (aparece en el ticket y en el historial), costo
// opcional (0 = la ganancia del renglón es el precio completo) y precio
// requerido. Migración 060: además puede llevar la CATEGORÍA del tenant —
// contablemente el renglón sigue siendo la línea única 'Venta libre', la
// categoría solo clasifica la venta (chips en historial y mesa/cocina).
// El renglón entra al carrito como el producto genérico 'Venta libre'.
// ==============================================================================

import { useEffect, useId, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import { Modal } from "@/components/ui/Modal"

interface Props {
    categorias?: string[]
    onAgregar: (descripcion: string, precio: number, costo: number, categoria?: string) => void
    onCancelar: () => void
}

function aNumero(texto: string): number {
    const n = parseFloat(texto.replace(",", "."))
    return isNaN(n) ? 0 : n
}

export function ModalVentaLibre({ categorias = [], onAgregar, onCancelar }: Props) {
    const [descripcion, setDescripcion] = useState("")
    const [precio, setPrecio] = useState("")
    const [costo, setCosto] = useState("")
    const [categoria, setCategoria] = useState("")
    const [error, setError] = useState("")
    const refDescripcion = useRef<HTMLInputElement>(null)
    const idTitulo = useId()

    // Autofocus al abrir (el cierre con Escape/backdrop y el foco atrapado los
    // gestiona el <dialog> nativo de Modal).
    useEffect(() => {
        refDescripcion.current?.focus()
    }, [])

    function agregar() {
        const precioNum = aNumero(precio)
        if (precioNum <= 0) {
            setError("Captura el precio de lo que estás cobrando")
            return
        }
        setError("")
        onAgregar(descripcion, precioNum, aNumero(costo), categoria || undefined)
    }

    return (
        <Modal open onClose={onCancelar} labelledBy={idTitulo} maxWidth={420} sheet>
            <div className="ui-modal-head">
                <h3 id={idTitulo} className="pos-modal-title">Venta libre</h3>
                <button type="button" className="ui-modal-close" onClick={onCancelar} aria-label="Cerrar">
                    <Icon name="X" size={18} />
                </button>
            </div>
            <div className="ui-modal-body">
                <p className="pos-modal-sub" style={{ marginTop: 0 }}>
                    Cobra algo que no está en tu inventario (ej. cereal, un platillo sin registrar o un artículo usado).
                </p>

                <div className="pos-modal-stack">
                    <label className="pos-field">
                        <span className="pos-field-label">¿Qué es? (opcional)</span>
                        <input
                            ref={refDescripcion}
                            className="pos-input"
                            type="text"
                            value={descripcion}
                            onChange={e => setDescripcion(e.target.value)}
                            onKeyDown={e => e.key === "Enter" && agregar()}
                            placeholder="Ej. Cereal, silla usada…"
                            maxLength={80}
                        />
                    </label>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                        {/* Costo a la izquierda (opcional), precio a la derecha (requerido) */}
                        <label className="pos-field">
                            <span className="pos-field-label">Costo (opcional)</span>
                            <input
                                className="pos-input"
                                type="text"
                                inputMode="decimal"
                                value={costo}
                                onChange={e => setCosto(e.target.value)}
                                onKeyDown={e => e.key === "Enter" && agregar()}
                                placeholder="0.00"
                                style={{ textAlign: "right" }}
                            />
                        </label>
                        <label className="pos-field">
                            <span className="pos-field-label">Precio *</span>
                            <input
                                className="pos-input"
                                type="text"
                                inputMode="decimal"
                                value={precio}
                                onChange={e => setPrecio(e.target.value)}
                                onKeyDown={e => e.key === "Enter" && agregar()}
                                placeholder="0.00"
                                style={{ textAlign: "right" }}
                                aria-required="true"
                            />
                        </label>
                    </div>
                    {categorias.length > 0 && (
                        <label className="pos-field">
                            <span className="pos-field-label">Categoría (opcional)</span>
                            <select
                                className="pos-input"
                                value={categoria}
                                onChange={e => setCategoria(e.target.value)}
                            >
                                <option value="">Sin categoría</option>
                                {categorias.map(c => (
                                    <option key={c} value={c}>{c}</option>
                                ))}
                            </select>
                        </label>
                    )}
                    {error && (
                        <p className="pos-hint pos-hint--error" role="alert">{error}</p>
                    )}
                </div>
            </div>
            <div className="ui-modal-foot" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <button type="button" className="btn-primary" onClick={agregar} style={{ width: "100%" }}>
                    Agregar al ticket
                </button>
                <button type="button" className="btn-ghost" onClick={onCancelar} style={{ width: "100%" }}>
                    Cancelar
                </button>
            </div>
        </Modal>
    )
}
