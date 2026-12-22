// ==============================================================================
// src/components/pos/BarraCarritoMovil.tsx
// Barra fija inferior del ticket (móvil / tablet <1024px): muestra cantidad,
// "Ver ticket" y total; abre el DrawerCarritoMovil. Reemplaza al botón
// flotante, que tapaba productos del grid y no indicaba la acción.
// ==============================================================================

import { fmtMoneda } from "@/lib/formato"

interface Props {
    totalItems: number
    totalCarrito: number
    onClick: () => void
}

export function BarraCarritoMovil({ totalItems, totalCarrito, onClick }: Props) {
    return (
        <button type="button" className="pos-mobile-bar" onClick={onClick}>
            <span className="pos-mobile-bar-count">{totalItems}</span>
            <span className="pos-mobile-bar-label">Ver ticket</span>
            <span className="pos-mobile-bar-total">{fmtMoneda(totalCarrito)}</span>
        </button>
    )
}
