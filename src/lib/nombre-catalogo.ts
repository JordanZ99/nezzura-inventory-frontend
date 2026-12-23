// ==============================================================================
// src/lib/nombre-catalogo.ts
// Nombre visible del catálogo según el giro del negocio: en restaurante se llama
// "Menú" (también para los clientes en el menú público); en tienda/servicios
// conserva "Catálogo". Solo cambia texto de interfaz: rutas, APIs y campos de
// base de datos siguen llamándose catalogo.
// ==============================================================================

export type NombreCatalogo = "Menú" | "Catálogo"
export type NombreCatalogoMin = "menú" | "catálogo"

/** ¿El giro usa la palabra "Menú" en lugar de "Catálogo"? */
export function esGiroRestaurante(giro?: string | null): boolean {
    return giro === "restaurante"
}

/** Nombre visible con mayúscula inicial: "Menú" | "Catálogo". */
export function nombreCatalogo(giro?: string | null): NombreCatalogo {
    return esGiroRestaurante(giro) ? "Menú" : "Catálogo"
}

/** Nombre visible en minúsculas para texto corrido: "menú" | "catálogo". */
export function nombreCatalogoMin(giro?: string | null): NombreCatalogoMin {
    return esGiroRestaurante(giro) ? "menú" : "catálogo"
}

/**
 * Título visible del catálogo/menú: respeta el título personalizado del
 * negocio, pero si quedó el genérico "Catálogo" (valor por defecto) en un
 * restaurante lo muestra como "Menú".
 */
export function tituloCatalogo(titulo: string | null | undefined, giro?: string | null): string {
    const limpio = (titulo || "").trim()
    if (!limpio) return nombreCatalogo(giro)
    if (esGiroRestaurante(giro) && limpio.toLowerCase() === "catálogo") return "Menú"
    return limpio
}
