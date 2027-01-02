// ==============================================================================
// src/lib/catalogo-portada.ts
// Estilo de portada de las plantillas full-page (migración 120).
//
// Las plantillas full-page (Editorial, Vitrina, Carta y Comic) dibujan su
// propia portada y NO consumen el sistema legado de `hero_estilo`. Este módulo
// traduce `config.portada_estilo` al estilo efectivo que renderizan todas:
//   auto       → portada de firma de la plantilla (default; sin cambio visual)
//   topografia → curvas de nivel (SVG de Editorial) como fondo
//   gradiente  → degradado del tema activo
//   imagen     → foto del tenant (hero_url/banner_url) con velo
//   compacta   → sin portada a pantalla completa (cabecera mínima)
// Mantener la lista sincronizada con PORTADA_ESTILOS del backend
// (database/catalogo_reglas.py).
// ==============================================================================

export type PortadaEstilo = "auto" | "topografia" | "gradiente" | "imagen" | "compacta"

export const PORTADA_ESTILOS: PortadaEstilo[] = ["auto", "topografia", "gradiente", "imagen", "compacta"]

export function normalizarPortadaEstilo(valor?: string | null): PortadaEstilo {
    return (PORTADA_ESTILOS as string[]).includes(String(valor || ""))
        ? (valor as PortadaEstilo)
        : "auto"
}

/** ¿El tenant tiene alguna foto candidata para la portada 'imagen'? */
export function tieneImagenPortada(config: {
    hero_url?: string
    hero_url_movil?: string
    banner_url?: string
    banner_url_movil?: string
}): boolean {
    return [config.hero_url, config.hero_url_movil, config.banner_url, config.banner_url_movil]
        .some(v => Boolean((v || "").trim()))
}

/**
 * Estilo efectivo que debe pintar la plantilla.
 * - 'auto' en Editorial es su portada de firma (topografía); en el resto,
 *   'auto' significa "mi portada de siempre" y no se toca nada.
 * - 'imagen' sin ninguna foto guardada cae a 'gradiente' para no dejar un
 *   hueco vacío donde debería ir la portada.
 */
export function resolverPortadaEstilo(
    config: { portada_estilo?: string; hero_url?: string; hero_url_movil?: string; banner_url?: string; banner_url_movil?: string },
    template: string,
): PortadaEstilo {
    const elegido = normalizarPortadaEstilo(config.portada_estilo)
    if (elegido === "imagen" && !tieneImagenPortada(config)) return "gradiente"
    if (elegido !== "auto") return elegido
    return template === "editorial" ? "topografia" : "auto"
}

/** ¿El modo pinta fondo oscuro y obliga a texto claro en portadas claras? */
export function portadaEsOscura(estilo: PortadaEstilo): boolean {
    return estilo === "gradiente" || estilo === "imagen"
}
