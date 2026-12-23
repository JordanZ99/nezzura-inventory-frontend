"use client"
// ==============================================================================
// src/hooks/useNavCategorias.ts
// Navegación sticky por categorías del catálogo público (grid-card y menú):
// mide qué sección está activa, si la barra de chips ya se "pegó" al viewport y
// salta a la sección con el offset correcto (barra de anuncios + chips).
//
// Vivía duplicado casi línea por línea en CatalogoGridCard y CatalogoMenu.
// El listener de scroll usa una clave estable de categorías: antes dependía de
// `categoriasOrdenadas`, que se recrea en cada render y lo re-suscribía siempre.
// ==============================================================================

import { useCallback, useEffect, useRef, useState } from "react"

/** Alto de la barra de anuncios sticky (CatalogoView) y de la barra de chips. */
const ALTO_ANUNCIO = 40
const ALTO_CHIPS = 56

export interface UseNavCategoriasArgs {
    /** Categorías en el orden en que se dibujan las secciones */
    categorias: string[]
    /** conChips && productos.length > 0: sin secciones no hay listener */
    habilitada: boolean
    anuncioTexto?: string
}

export function useNavCategorias({ categorias, habilitada, anuncioTexto }: UseNavCategoriasArgs) {
    const seccionesRef = useRef<Record<string, HTMLElement | null>>({})
    const sentinelRef = useRef<HTMLDivElement | null>(null)
    const [catActiva, setCatActiva] = useState<string | null>(null)
    const [pegada, setPegada] = useState(false)

    // La barra de anuncios (sticky top:0, ~40px) desplaza el punto donde pegan los chips
    const topSticky = habilitada && anuncioTexto ? ALTO_ANUNCIO : 0
    const offsetAnclas = topSticky + ALTO_CHIPS

    // `categorias` se recrea en cada render del consumidor: se lee por ref y el
    // efecto depende de una clave estable → un solo listener durante toda la vida.
    const categoriasRef = useRef(categorias)
    categoriasRef.current = categorias
    const claveCategorias = categorias.join("\u0000")

    useEffect(() => {
        if (!habilitada) return
        const onScroll = () => {
            // Cuando el centinela supera el topSticky, la barra ha empezado a seguir al viewport
            if (sentinelRef.current) {
                const estaPegada = sentinelRef.current.getBoundingClientRect().top <= topSticky
                setPegada(prev => (prev !== estaPegada ? estaPegada : prev))
            }
            // En el Hero aún no hay ninguna sección bajo la línea de lectura:
            // la primera categoría queda activa por defecto (no null) para que
            // la pill tenga botón real que medir, incluso al cambiar de idioma.
            let activa: string | null = categoriasRef.current[0] ?? null
            for (const cat of categoriasRef.current) {
                const el = seccionesRef.current[cat]
                if (el && el.getBoundingClientRect().top <= offsetAnclas + 20) activa = cat
            }
            // Al tope del final de la página, la última sección puede ser más
            // corta que el viewport y nunca alcanzar el umbral superior; aun así
            // es la que se está viendo → debe quedar iluminada en la pill.
            const alFinal = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
            if (alFinal && categoriasRef.current.length > 0) {
                activa = categoriasRef.current[categoriasRef.current.length - 1]
            }
            setCatActiva(prev => (prev !== activa ? activa : prev))
        }
        window.addEventListener("scroll", onScroll, { passive: true })
        onScroll()
        return () => window.removeEventListener("scroll", onScroll)
    }, [habilitada, claveCategorias, offsetAnclas, topSticky])

    const saltarA = useCallback((cat: string) => {
        const el = seccionesRef.current[cat]
        if (!el) return
        // Sin salto optimista de catActiva: durante el scroll suave, onScroll es
        // la única fuente de verdad y la pill recorre las secciones conforme se
        // van viendo. Antes se fijaba el destino aquí y el primer evento de
        // scroll la devolvía a la sección actual antes de iniciar el recorrido.
        const top = el.getBoundingClientRect().top + window.scrollY - offsetAnclas
        window.scrollTo({ top, behavior: "smooth" })
    }, [offsetAnclas])

    return { habilitada, seccionesRef, sentinelRef, catActiva, pegada, topSticky, saltarA }
}
