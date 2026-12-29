// ==============================================================================
// src/lib/catalogo-idioma.ts
// Persistencia de la preferencia de idioma del catálogo público.
//
// El idioma se guarda en localStorage (fuente principal) y se espeja en una
// cookie para que el Server Component sepa, desde el primer HTML, si debe
// mostrar el selector de idioma (primera visita) o cargar directo el menú.
// Se guarda también "es" explícitamente: así el cliente que elige español no
// vuelve a ver el selector en la siguiente visita.
// ==============================================================================

import type { IdiomaDisponible } from "@/types"
import {
    normalizarIdiomaCatalogo,
    type IdiomaCatalogo,
} from "@/lib/i18n/catalogo"

const PREFIJO_COOKIE = "catalogo_idioma_"
const DURACION_COOKIE_SEGUNDOS = 60 * 60 * 24 * 365

/** Clave de localStorage por catálogo (compatible con la ya existente). */
export function claveLocalIdioma(slug: string): string {
    return `catalogo_idioma:${slug}`
}

/** Nombre de cookie seguro por slug (solo caracteres válidos de cookie). */
export function nombreCookieIdioma(slug: string): string {
    return `${PREFIJO_COOKIE}${slug.replace(/[^a-zA-Z0-9_-]/g, "_")}`
}

/** Devuelve el idioma normalizado si está entre los disponibles; si no, null. */
export function idiomaValidoEn(
    idiomas: IdiomaDisponible[],
    codigo?: string | null,
): IdiomaCatalogo | null {
    if (!codigo) return null
    const normalizado = normalizarIdiomaCatalogo(codigo)
    return idiomas.some(i => i.codigo === normalizado) ? normalizado : null
}

/** Lee la preferencia desde localStorage (null si no existe o está bloqueado). */
export function leerPreferenciaIdiomaLocal(slug: string): string | null {
    try {
        return localStorage.getItem(claveLocalIdioma(slug))
    } catch {
        return null
    }
}

/** Guarda la preferencia en localStorage y en cookie espejo. Nunca lanza. */
export function guardarPreferenciaIdioma(slug: string, codigo: IdiomaCatalogo): void {
    try {
        localStorage.setItem(claveLocalIdioma(slug), codigo)
    } catch { /* almacenamiento deshabilitado: la cookie sigue siendo respaldo */ }
    try {
        if (typeof document === "undefined") return
        const seguro = typeof location !== "undefined" && location.protocol === "https:" ? "; secure" : ""
        document.cookie = `${nombreCookieIdioma(slug)}=${codigo}; path=/; max-age=${DURACION_COOKIE_SEGUNDOS}; samesite=lax${seguro}`
    } catch { /* cookies deshabilitadas: la preferencia vive solo en memoria */ }
}
