// ==============================================================================
// src/lib/local/demo/constantes.ts
// Constantes de identidad del catálogo de la demo (sin dependencias pesadas:
// las usan tanto demo/catalogo.ts como el espejo local de inventario).
// ==============================================================================

/** Tema visual por defecto del catálogo de demostración. */
export const TEMA_CATALOGO_DEMO = "coffe-brown"

/** Título visible del catálogo de demostración (y del <title> de la página). */
export const TITULO_CATALOGO_DEMO = "Tostadora Cumbre (Catálogo Demo)"

/** Subtítulo que acompaña al título en el catálogo. */
export const SUBTITULO_CATALOGO_DEMO = "Café de origen, repostería y accesorios para preparar en casa"

/** Titular del catálogo de la demo con la plantilla Editorial (mockup). */
export const TITULO_EDITORIAL_DEMO = "Café con altura."

/** Sección "Sobre el negocio" de la demo Editorial (mig 117). */
export const EDITORIAL_SOBRE_DEMO = {
    mostrar: true,
    titulo: "Tostamos en lotes pequeños",
    texto: "Elegimos granos de origen mexicano y los tostamos cada semana en lotes de 15 kilos. Así cada taza llega con el dulzor y la acidez en su punto, recién molida para tu casa o tu barra.",
    imagen: "",
} as const
