"use client"
// ==============================================================================
// src/hooks/useRevealCatalogo.ts
// Reveals de scroll compartidos por las plantillas full-page (Vitrina, Carta,
// Comic): en navegadores con scroll-driven animations el CSS hace todo
// (animation-timeline: view() bajo @supports); sin soporte, este hook añade
// `.cat-motion-io` al root y `.is-dentro` a cada [data-reveal]. Nunca oculta
// contenido si no hay IntersectionObserver o el usuario pidió reducir motion.
// ==============================================================================

import { useEffect, type RefObject } from "react"

export function useRevealCatalogo(
    rootRef: RefObject<HTMLElement | null>,
    deps: unknown[],
) {
    useEffect(() => {
        if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") return
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
        const soportaScrollDriven = typeof CSS !== "undefined" &&
            typeof CSS.supports === "function" &&
            CSS.supports("(animation-timeline: view()) and (animation-range: entry)")
        if (soportaScrollDriven) return
        const root = rootRef.current
        if (!root) return
        root.classList.add("cat-motion-io")
        const nodos = root.querySelectorAll<HTMLElement>("[data-reveal]")
        const observador = new IntersectionObserver((entradas) => {
            entradas.forEach(entrada => {
                if (!entrada.isIntersecting) return
                entrada.target.classList.add("is-dentro")
                observador.unobserve(entrada.target)
            })
        }, { threshold: 0.06, rootMargin: "0px 0px -6% 0px" })
        nodos.forEach(nodo => observador.observe(nodo))
        return () => observador.disconnect()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps)
}
