// ==============================================================================
// src/components/pos/ListaTicket.tsx
// Lista de renglones del ticket compartida por el riel desktop y el sheet
// móvil, con su estado vacío. Busca el producto de cada renglón para mostrar
// variaciones/lotes disponibles.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import { ItemCarrito } from "./ItemCarrito"
import type { PosPago } from "./tipos"
import type { Producto } from "@/lib/api"

interface Props {
    pago: PosPago
    productos: Producto[]
    variante: "desktop" | "movil"
}

export function ListaTicket({ pago, productos, variante }: Props) {
    if (pago.carrito.length === 0) {
        return (
            <div className="pos-ticket-empty">
                <span className="pos-ticket-empty-icon" aria-hidden="true">
                    <Icon name="ShoppingCart" size={24} />
                </span>
                <span>Toca un producto para agregarlo al ticket</span>
            </div>
        )
    }

    return (
        <>
            {pago.carrito.map(item => (
                <ItemCarrito
                    key={pago.keyCarrito(item)}
                    item={item}
                    prod={productos.find(p => p.producto === item.producto)}
                    variante={variante}
                    pago={pago}
                />
            ))}
        </>
    )
}
