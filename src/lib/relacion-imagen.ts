// ==============================================================================
// src/lib/relacion-imagen.ts
// Relación de aspecto universal de las fotos de producto (migración 116).
// Fuente única en frontend para convertir el valor guardado en
// catalogo_config.relacion_imagen ('1:1' | '4:5' | '4:3') a:
//   - CSS aspect-ratio (contenedores)
//   - número para recortadores (react-easy-crop)
//   - dimensiones de recorte Cloudinary
// ==============================================================================

export type RelacionImagenValor = "1:1" | "4:5" | "4:3"

export const OPCIONES_RELACION_IMAGEN: ReadonlyArray<{ valor: RelacionImagenValor; etiqueta: string }> = [
    { valor: "1:1", etiqueta: "1:1 — Cuadrada" },
    { valor: "4:5", etiqueta: "4:5 — Vertical" },
    { valor: "4:3", etiqueta: "4:3 — Horizontal" },
]

/** Acepta el formato guardado ('4:5') o el CSS interno ('4 / 5'). */
export function normalizarRelacionImagen(valor?: string | null): RelacionImagenValor {
    const compacto = String(valor || "").replace(/\s+/g, "")
    if (compacto === "4:5" || compacto === "4/5") return "4:5"
    if (compacto === "4:3" || compacto === "4/3") return "4:3"
    return "1:1"
}

/** Valor listo para `style={{ aspectRatio }}` o CSS custom property. */
export function relacionImagenCss(valor?: string | null): string {
    const relacion = normalizarRelacionImagen(valor)
    if (relacion === "4:5") return "4 / 5"
    if (relacion === "4:3") return "4 / 3"
    return "1 / 1"
}

/** Relación ancho/alto numérica para react-easy-crop y cálculos de tamaño. */
export function relacionImagenNumero(valor?: string | null): number {
    const relacion = normalizarRelacionImagen(valor)
    if (relacion === "4:5") return 4 / 5
    if (relacion === "4:3") return 4 / 3
    return 1
}

/** Dimensiones proporcionales para pedir el recorte a Cloudinary. */
export function dimensionesRecorteImagen(
    valor: string | null | undefined,
    ancho = 800,
): { ancho: number; alto: number } {
    return { ancho, alto: Math.round(ancho / relacionImagenNumero(valor)) }
}
