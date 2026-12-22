// ==============================================================================
// src/components/pos/tipos.ts
// Tipos compartidos por los componentes del Punto de Venta. El estado y los
// handlers del carrito viven en usePosCarrito; los componentes reciben el
// objeto completo (PosPago) en vez de decenas de props sueltas.
// ==============================================================================

import type { ItemCarrito, Producto } from "@/lib/api"
import type { usePosCarrito } from "@/hooks/usePosCarrito"

/** Objeto que devuelve usePosCarrito (estado + derivados + handlers). */
export type PosPago = ReturnType<typeof usePosCarrito>

export interface PropsItemCarrito {
    item: ItemCarrito
    prod: Producto | undefined
    /** "desktop" = riel lateral, "movil" = bottom sheet. */
    variante: "desktop" | "movil"
    pago: PosPago
}
