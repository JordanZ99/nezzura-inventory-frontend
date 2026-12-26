// ==============================================================================
// src/lib/estadoMesa.ts
// Etiquetas visibles del estado de una mesa. El backend y el modo offline
// guardan "Libre" | "Ocupada" | "Cuenta"; en pantalla "Libre" se muestra como
// "Disponible" (el término que usa el salón) sin tocar el valor interno, que
// validan la API y los repositorios locales.
// ==============================================================================

import type { Mesa } from "@/types"

export const ETIQUETA_ESTADO_MESA: Record<Mesa["estado"], string> = {
    Libre: "Disponible",
    Ocupada: "Ocupada",
    Cuenta: "Cuenta",
}

/** Etiqueta legible del estado; cae al valor crudo si llegara uno desconocido. */
export function etiquetaEstadoMesa(estado: Mesa["estado"]): string {
    return ETIQUETA_ESTADO_MESA[estado] ?? estado
}
