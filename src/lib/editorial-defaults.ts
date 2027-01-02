// ==============================================================================
// src/lib/editorial-defaults.ts
// Defaults y normalización de la configuración flexible de la plantilla
// Editorial (migración 115). Se usan en el catálogo público, en el editor de
// Diseño y en la demo para que un tenant sin configurar conserve la esencia
// del mockup (test de molienda) y pueda reemplazarla o apagarla.
// ==============================================================================

import type { EditorialGuia, EditorialGuiaOpcion, EditorialSobre } from "@/types"

export const EDITORIAL_GUIA_RESULTADOS_DEFAULT = ["MEDIA", "FINA", "GRUESA"]

export const EDITORIAL_GUIA_OPCIONES_DEFAULT: EditorialGuiaOpcion[] = [
    {
        nombre: "Espresso",
        resultado: "FINA",
        descripcion: "Como harina fina: alta presión y extracción corta para un cuerpo intenso.",
    },
    {
        nombre: "Moka",
        resultado: "FINA",
        descripcion: "Un poco más fina que la de filtro: agua caliente a presión suave en la greca.",
    },
    {
        nombre: "V60",
        resultado: "MEDIA",
        descripcion: "Como arena: deja pasar el agua a un ritmo parejo y da una taza limpia.",
    },
    {
        nombre: "Prensa francesa",
        resultado: "GRUESA",
        descripcion: "Como sal gruesa: inmersión total de 4 minutos y filtrado por malla.",
    },
]

export const EDITORIAL_GUIA_DEFAULTS = {
    mostrar: true,
    nav: "Tu molienda",
    titulo: "¿Cómo lo preparas?",
    etiqueta: "Molienda recomendada",
} as const

export interface EditorialGuiaResuelta {
    mostrar: boolean
    nav: string
    titulo: string
    etiqueta: string
    resultados: string[]
    opciones: EditorialGuiaOpcion[]
}

function limpiarTexto(valor: unknown, max: number, fallback: string): string {
    if (typeof valor !== "string") return fallback
    const limpio = valor.trim().slice(0, max)
    return limpio || fallback
}

function limpiarOpciones(opciones: unknown): EditorialGuiaOpcion[] | null {
    if (!Array.isArray(opciones)) return null
    return opciones
        .filter((op): op is Record<string, unknown> => Boolean(op && typeof op === "object"))
        .slice(0, 12)
        .map(op => ({
            nombre: typeof op.nombre === "string" ? op.nombre.trim().slice(0, 80) : "",
            resultado: typeof op.resultado === "string" ? op.resultado.trim().slice(0, 40) : "",
            descripcion: typeof op.descripcion === "string" ? op.descripcion.trim().slice(0, 300) : "",
        }))
        .filter(op => op.nombre.length > 0)
}

/**
 * Resuelve la guía con defaults seguros:
 * - Si `guia` no existe (undefined/null) se muestra el test de molienda del mockup.
 * - Si existe, respeta `mostrar:false`, listas vacías y textos personalizados.
 */
export function normalizarEditorialGuia(guia?: EditorialGuia | null): EditorialGuiaResuelta {
    const base = guia && typeof guia === "object" ? guia : null
    const resultadosRaw = Array.isArray(base?.resultados)
        ? base!.resultados
            .filter((r): r is string => typeof r === "string")
            .map(r => r.trim().slice(0, 30))
            .filter(Boolean)
            .slice(0, 8)
        : []
    const opcionesLimpias = limpiarOpciones(base?.opciones)
    return {
        mostrar: base?.mostrar !== false,
        nav: limpiarTexto(base?.nav, 40, EDITORIAL_GUIA_DEFAULTS.nav),
        titulo: limpiarTexto(base?.titulo, 80, EDITORIAL_GUIA_DEFAULTS.titulo),
        etiqueta: limpiarTexto(base?.etiqueta, 60, EDITORIAL_GUIA_DEFAULTS.etiqueta),
        resultados: resultadosRaw.length ? resultadosRaw : [...EDITORIAL_GUIA_RESULTADOS_DEFAULT],
        opciones: opcionesLimpias === null
            ? EDITORIAL_GUIA_OPCIONES_DEFAULT.map(op => ({ ...op }))
            : opcionesLimpias,
    }
}

// ── "Sobre el negocio" (migración 117) ──────────────────────────────────────
// A diferencia de la guía, esta sección no trae contenido de ejemplo: nace
// vacía y solo se pinta cuando el negocio escribió título o texto. Así un
// tenant existente no ve una banda inventada por nosotros.

export const EDITORIAL_SOBRE_DEFAULTS = {
    mostrar: true,
    titulo: "",
    texto: "",
    imagen: "",
} as const

export interface EditorialSobreResuelta {
    mostrar: boolean
    titulo: string
    texto: string
    imagen: string
}

/** Normaliza la sección con topes de longitud y default mostrar=true. */
export function normalizarEditorialSobre(sobre?: EditorialSobre | null): EditorialSobreResuelta {
    const base = sobre && typeof sobre === "object" ? sobre : null
    return {
        mostrar: base?.mostrar !== false,
        titulo: limpiarTexto(base?.titulo, 80, ""),
        texto: limpiarTexto(base?.texto, 1200, ""),
        imagen: typeof base?.imagen === "string" ? base.imagen.trim() : "",
    }
}
