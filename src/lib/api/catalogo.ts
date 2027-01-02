import { request, BASE_URL, getAuthHeaders, ApiError } from "./client"
import { invalidarUsoAlmacenamiento } from "@/lib/query-client"
import type { CatalogoConfig } from "@/types"

export interface DisponibilidadSlug {
    disponible: boolean
    slug_normalizado: string
    mismo?: boolean
    sugerencia?: string | null
    mensaje?: string
}

export const catalogoApi = {
    // Configuración general del catálogo (gestión privada)
    getConfigCatalogo: () => request<CatalogoConfig>("/catalogo_gestion"),
    /** Normaliza y verifica si un slug legible está libre (migración 112). */
    verificarSlugCatalogo: (slug: string) =>
        request<DisponibilidadSlug>(
            `/catalogo_gestion/slug/disponible?slug=${encodeURIComponent(slug)}`
        ),
    actualizarConfigCatalogo: (data: {
        slug?: string
        activo?: boolean
        tema?: string
        template?: string
        titulo?: string
        subtitulo?: string
        mostrar_precios?: boolean
        mostrar_stock?: boolean
        mostrar_categorias?: boolean
        agrupar_por_categoria?: boolean
        columnas_movil?: number
        permitir_descarga?: boolean
        ocultar_agotados?: boolean
        relacion_imagen?: string
        /** Fuente display (migración 044) */
        fuente?: string
        banner_url?: string
        banner_url_movil?: string
        hero_estilo?: string
        banner_texto_color?: string
        banner_mostrar_texto?: boolean
        banner_mostrar_logo?: boolean
        /** Iconos de redes sobre el banner (migración 059) */
        banner_mostrar_redes?: boolean
        anuncio_texto?: string
        /** Fondo del catálogo con imagen (migración 045) */
        fondo_url?: string
        fondo_modo?: string
        fondo_opacidad?: number
        fondo_color?: string
        /** Categoría destacada con panel marmoleado en la plantilla Menú (mig 100) */
        seccion_destacada?: string
        /** Mensaje de cierre del menú (mig 101) */
        mensaje_cierre?: string
        /** Logo transparente de la portada editorial (mig 102) */
        portada_logo_url?: string
        /** Configuración flexible de la plantilla Editorial (mig 115) */
        frase_hero?: string
        editorial_titulo_catalogo?: string
        editorial_guia?: import("@/types").EditorialGuia
        /** Sección "Sobre el negocio" de la plantilla Editorial (mig 117) */
        editorial_sobre?: import("@/types").EditorialSobre
        /** Diseño a medida (mig 118) */
        personalizado_id?: string
        carta_fotos?: boolean
        /** Portada Hero (migración 047) */
        hero_url?: string
        hero_url_movil?: string
        hero_color?: string
        hero_opacidad?: number
        /** Layout del hero (migración 049): parche parcial sobre el jsonb.
         *  elementos: mini-canva (Fase 2) — el editor manda el array COMPLETO. */
        hero_layout?: import("@/types").HeroLayout
    }) =>
        request<{ ok: boolean; mensaje: string; slug?: string }>("/catalogo_gestion", {
            method: "PUT",
            body: JSON.stringify(data),
        }),
}

// ============================================================================
// Publish del catálogo desde el MODO OFFLINE (híbrido)
//
// Autenticación normal con la sesión Supabase: el tenant_id sale del JWT en el
// backend (get_tenant_id). El delta usa request(); la foto es multipart, así
// que arma el fetch con los mismos headers de sesión.
// ============================================================================

/** Una fila del delta: '__config__' o un producto. data=null ⇒ borrar. */
export interface FilaDelta {
    clave: string
    hash: string
    data?: Record<string, unknown> | null
    orden?: number
}

export interface RespuestaDelta {
    ok: boolean
    aplicadas: number
    eliminadas: number
    omitidas?: number
    slug: string
}

/** Envía el delta del catálogo local (filas + borrados) al backend. */
export async function publicarDeltaCatalogo(filas: FilaDelta[]): Promise<RespuestaDelta> {
    return request<RespuestaDelta>("/catalogo-publicado/delta", {
        method: "POST",
        body: JSON.stringify({ filas }),
    })
}

/** Sube UNA foto (dataURL→Blob) del catálogo local a Cloudinary. */
export async function publicarFotoCatalogo(nombre: string, foto: Blob): Promise<{ ok: boolean; ruta: string }> {
    const authHeaders = await getAuthHeaders()
    const formData = new FormData()
    formData.append("foto", foto, "foto.jpg")
    formData.append("nombre", nombre)
    let res: Response
    try {
        res = await fetch(`${BASE_URL}/catalogo-publicado/foto`, {
            method: "POST",
            headers: authHeaders,
            body: formData,
        })
    } catch {
        throw new ApiError(
            "No se pudo conectar con el servidor — espera unos segundos e intenta de nuevo",
            { status: 0 },
        )
    }
    if (!res.ok) {
        const cuerpo = await res.json().catch(() => null)
        const detalle = typeof cuerpo?.detail === "string" ? cuerpo.detail : undefined
        throw new ApiError(detalle || `Error subiendo la foto (${res.status}).`, { status: res.status })
    }
    invalidarUsoAlmacenamiento()  // el peso del tenant acaba de cambiar
    return res.json() as Promise<{ ok: boolean; ruta: string }>
}
