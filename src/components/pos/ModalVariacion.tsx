// ==============================================================================
// src/components/pos/ModalVariacion.tsx
// Modal de selección de variación: se abre al agregar un producto con
// presentaciones (cada una con su precio propio). Las agotadas NO bloquean:
// el vendedor puede añadirlas y la advertencia de stock aparece al cobrar.
// ==============================================================================

import { useId } from "react"
import Icon from "@/components/ui/Icon"
import { Modal } from "@/components/ui/Modal"
import { useTenant } from "@/contexts/TenantContext"
import type { Producto } from "@/lib/api"
import { fmtMoneda } from "@/lib/formato"

interface Props {
    prod: Producto
    onSeleccionar: (prod: Producto, nombre: string, precio: number) => void
    onCancelar: () => void
}

export function ModalVariacion({ prod, onSeleccionar, onCancelar }: Props) {
    const idTitulo = useId()
    const { tenant } = useTenant()
    // Modo sin inventario (migración 109): sin "Agotado" ni unidades.
    const controlarInventario = tenant?.controlar_inventario !== false
    return (
        <Modal open onClose={onCancelar} labelledBy={idTitulo} maxWidth={420} sheet>
            <div className="ui-modal-head">
                <h3 id={idTitulo} className="pos-modal-title">{prod.producto}</h3>
                <button type="button" className="ui-modal-close" onClick={onCancelar} aria-label="Cerrar">
                    <Icon name="X" size={18} />
                </button>
            </div>
            <div className="ui-modal-body">
                <p className="pos-modal-sub" style={{ marginTop: 0 }}>
                    Elige la variación (cada una tiene su propio precio):
                </p>
                <div className="pos-modal-stack">
                    {(prod.variaciones || []).map(v => {
                        // Si el producto tiene variaciones, cada una lleva su propio
                        // inventario: las agotadas se marcan pero no bloquean.
                        const stockPorVar = controlarInventario && (prod.variaciones?.length ?? 0) > 0
                        const agotada = stockPorVar && (v.stock ?? 0) <= 0
                        return (
                            <button
                                key={v.id}
                                type="button"
                                className="pos-var-option"
                                // Agotada NO bloquea: el vendedor puede añadirla igual (ej.
                                // cuando el conteo físico no cuadra y quiere vender ya). Al
                                // cobrar, la advertencia de stock insuficiente pide confirmar
                                // y el backend descuenta a negativo, igual que los normales.
                                onClick={() => onSeleccionar(prod, v.nombre, v.precio)}
                            >
                                <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, minWidth: 0 }}>
                                    <span>{v.nombre}</span>
                                    {stockPorVar && !agotada && (
                                        <span className="pos-var-option-stock">{v.stock} uds</span>
                                    )}
                                    {stockPorVar && agotada && (
                                        <span className="pos-var-option-agotado">Agotado</span>
                                    )}
                                </span>
                                <span className="pos-var-option-price">{fmtMoneda(v.precio)}</span>
                            </button>
                        )
                    })}
                </div>
            </div>
            <div className="ui-modal-foot">
                <button type="button" className="btn-ghost" style={{ width: "100%" }} onClick={onCancelar}>
                    Cancelar
                </button>
            </div>
        </Modal>
    )
}
