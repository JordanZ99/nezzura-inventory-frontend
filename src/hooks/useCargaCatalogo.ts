"use client"
// ==============================================================================
// src/hooks/useCargaCatalogo.ts
// Progreso REAL de entrada del catálogo público (migración UI de carga).
//
// Solo avanza con hitos que de verdad terminaron:
//   1. Datos del catálogo disponibles (SSR o fetch de respaldo).
//   2. Idioma inicial restaurado y, si no es español, su traducción lista.
//   3. Imágenes: fondos críticos del hero/banner/fondo/portada + las <img>
//      visibles del primer viewport del menú (ya montado detrás del overlay).
//   4. Fuentes: CSS inyectado por el catálogo + document.fonts.ready.
//   5. Primer frame del menú pintado (doble requestAnimationFrame).
//
// Las imágenes/fuentes que fallan o tardan demasiado cuentan como resueltas
// (con timeout de seguridad): el cliente nunca se queda atrapado en la carga.
// ==============================================================================

import { useEffect, useMemo, useRef, useState } from "react"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import type { IdiomaCatalogo } from "@/lib/i18n/catalogo"
import type {
    CatalogoConfigPublico,
    RespuestaCatalogo,
    TraduccionCatalogo,
} from "@/types"

const ESPERA_IMAGEN_MS = 7000
const ESPERA_FUENTE_MS = 3500
const ESPERA_TOTAL_MS = 15000

function esperarMs(ms: number): Promise<void> {
    return new Promise(resolve => {
        window.setTimeout(resolve, ms)
    })
}

/** Precarga una URL de fondo (misma URL optimizada que usa el menú). */
function esperarImagenUrl(url: string): Promise<void> {
    return new Promise(resolve => {
        if (!url) {
            resolve()
            return
        }
        let hecho = false
        const fin = () => {
            if (hecho) return
            hecho = true
            window.clearTimeout(timer)
            resolve()
        }
        const timer = window.setTimeout(fin, ESPERA_IMAGEN_MS)
        const img = new Image()
        img.onload = () => {
            if (typeof img.decode === "function") img.decode().then(fin).catch(fin)
            else fin()
        }
        img.onerror = fin
        img.src = url
    })
}

/** Espera una <img> ya montada en el DOM (respeta el srcset/currentSrc real). */
function esperarImagenElemento(img: HTMLImageElement): Promise<void> {
    return new Promise(resolve => {
        let hecho = false
        const fin = () => {
            if (hecho) return
            hecho = true
            window.clearTimeout(timer)
            img.removeEventListener("load", fin)
            img.removeEventListener("error", fin)
            resolve()
        }
        const timer = window.setTimeout(fin, ESPERA_IMAGEN_MS)

        const completar = () => {
            img.removeEventListener("load", completar)
            if (img.naturalWidth > 0 && typeof img.decode === "function") {
                img.decode().then(fin).catch(fin)
            } else {
                fin()
            }
        }
        if (img.complete) {
            completar()
            return
        }
        img.addEventListener("load", completar)
        img.addEventListener("error", fin)
    })
}

/** Espera el stylesheet de Google Fonts recién inyectado (Si ya cargó, resuelve). */
function esperarLinkFuente(link: HTMLLinkElement): Promise<void> {
    return new Promise(resolve => {
        const estado = link.dataset.catalogoFontEstado
        if (estado === "ok" || estado === "error" || link.sheet) {
            resolve()
            return
        }
        let hecho = false
        const fin = () => {
            if (hecho) return
            hecho = true
            window.clearTimeout(timer)
            link.removeEventListener("load", fin)
            link.removeEventListener("error", fin)
            resolve()
        }
        const timer = window.setTimeout(fin, ESPERA_FUENTE_MS)
        link.addEventListener("load", fin)
        link.addEventListener("error", fin)
    })
}

/** Fondos/branding que el menú pinta por CSS (no aparecen como <img>). */
function urlsFondoCriticas(config: CatalogoConfigPublico, esMovil: boolean): string[] {
    const urls: string[] = []
    const agregar = (url?: string) => {
        const limpia = (url || "").trim()
        if (limpia) urls.push(limpia)
    }
    if (config.fondo_url) {
        agregar(optimizarImagenCloudinary(
            config.fondo_url,
            config.fondo_modo === "repeat" ? 640 : 1600,
        ))
    }
    const estilo = config.hero_estilo || "gradiente"
    if (estilo === "portada") {
        const portada = config.portada_logo_url || config.logo
        if (portada) agregar(optimizarImagenCloudinary(portada, 900))
    } else if (estilo === "hero") {
        const hero = esMovil && config.hero_url_movil ? config.hero_url_movil : config.hero_url
        if (hero) agregar(optimizarImagenCloudinary(hero, esMovil ? 900 : 1920))
    } else if (estilo === "imagen") {
        const banner = esMovil && config.banner_url_movil ? config.banner_url_movil : config.banner_url
        if (banner) agregar(optimizarImagenCloudinary(banner, esMovil ? 800 : 1920))
    }
    return urls
}

interface Args {
    slug: string
    datosBase: RespuestaCatalogo | null
    idioma: IdiomaCatalogo
    idiomaRestaurado: boolean
    traduccion: TraduccionCatalogo | null
    cargandoIdioma: boolean
    esMovil: boolean
    contenedorRef: React.RefObject<HTMLElement | null>
}

export interface CargaCatalogoEstado {
    /** 0–100 real; undefined mientras no hay datos (barra indeterminada). */
    progreso: number | undefined
    /** true cuando el menú ya está pintado y se puede retirar el overlay. */
    listo: boolean
}

export function useCargaCatalogo({
    slug,
    datosBase,
    idioma,
    idiomaRestaurado,
    traduccion,
    cargandoIdioma,
    esMovil,
    contenedorRef,
}: Args): CargaCatalogoEstado {
    const [estadoImagenes, setEstadoImagenes] = useState({ medido: false, total: 0, listas: 0 })
    const [fuentesListas, setFuentesListas] = useState(false)
    const [frameListo, setFrameListo] = useState(false)
    const [completado, setCompletado] = useState(false)

    const medidoRef = useRef(false)
    const fuentesRef = useRef(false)
    const frameRef = useRef(false)
    const completadoRef = useRef(false)
    completadoRef.current = completado
    const esMovilRef = useRef(esMovil)
    esMovilRef.current = esMovil

    const datosListos = Boolean(datosBase)
    const traduccionLista = idioma === "es" || (!cargandoIdioma && traduccion !== null)
    const contenidoListo = datosListos && idiomaRestaurado && traduccionLista

    // Si el slug cambia sin remontar el componente, se reinicia la carga.
    useEffect(() => {
        medidoRef.current = false
        fuentesRef.current = false
        frameRef.current = false
        completadoRef.current = false
        setEstadoImagenes({ medido: false, total: 0, listas: 0 })
        setFuentesListas(false)
        setFrameListo(false)
        setCompletado(false)
    }, [slug])

    // 1) Imágenes: fondos críticos + <img> visibles del primer viewport.
    useEffect(() => {
        if (!datosBase || !contenidoListo || medidoRef.current) return
        medidoRef.current = true
        let cancelado = false
        let raf1 = 0
        let raf2 = 0

        const iniciar = () => {
            if (cancelado) return
            const caja = contenedorRef.current
            const tareas: Promise<void>[] = []
            for (const url of urlsFondoCriticas(datosBase.config, esMovilRef.current)) {
                tareas.push(esperarImagenUrl(url))
            }
            if (caja) {
                const limiteVista = window.innerHeight + 140
                const imgs = Array.from(caja.querySelectorAll("img"))
                for (const img of imgs) {
                    const r = img.getBoundingClientRect()
                    if (r.width <= 0 || r.height <= 0) continue
                    if (r.top > limiteVista || r.bottom < -140) continue
                    tareas.push(esperarImagenElemento(img))
                }
            }
            const total = tareas.length
            setEstadoImagenes({ medido: true, total, listas: 0 })
            if (total === 0) return
            let listas = 0
            for (const tarea of tareas) {
                void tarea.then(() => {
                    if (cancelado) return
                    listas += 1
                    setEstadoImagenes(prev => ({ ...prev, medido: true, total, listas }))
                })
            }
        }

        raf1 = window.requestAnimationFrame(() => {
            raf2 = window.requestAnimationFrame(iniciar)
        })
        return () => {
            cancelado = true
            window.cancelAnimationFrame(raf1)
            window.cancelAnimationFrame(raf2)
            // Permite reintentar en StrictMode / si cambian las deps antes de medir.
            medidoRef.current = false
        }
    }, [slug, datosBase, contenidoListo, contenedorRef])

    // 2) Fuentes: enlaces inyectados por el catálogo + document.fonts.ready.
    useEffect(() => {
        if (!datosBase || !contenidoListo || fuentesRef.current) return
        fuentesRef.current = true
        let cancelado = false
        const esperar = async () => {
            const links = Array.from(document.querySelectorAll<HTMLLinkElement>("link[data-catalogo-font]"))
            await Promise.all(links.map(esperarLinkFuente))
            const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
            if (fonts?.ready) await Promise.race([fonts.ready, esperarMs(ESPERA_FUENTE_MS)])
            await new Promise<void>(resolve => {
                window.requestAnimationFrame(() => resolve())
            })
            if (!cancelado) setFuentesListas(true)
        }
        void esperar()
        return () => {
            cancelado = true
            fuentesRef.current = false
        }
    }, [slug, datosBase, contenidoListo])

    // 3) Primer frame pintado del menú: recién aquí se revela.
    useEffect(() => {
        if (completadoRef.current || frameRef.current || !contenidoListo || !fuentesListas) return
        if (!estadoImagenes.medido) return
        if (estadoImagenes.total > 0 && estadoImagenes.listas < estadoImagenes.total) return
        frameRef.current = true
        let cancelado = false
        let raf1 = 0
        let raf2 = 0
        let timer = 0

        const mostrar = () => {
            if (cancelado) return
            cancelado = true
            window.cancelAnimationFrame(raf1)
            window.cancelAnimationFrame(raf2)
            window.clearTimeout(timer)
            completadoRef.current = true
            setFrameListo(true)
            setCompletado(true)
        }
        raf1 = window.requestAnimationFrame(() => {
            raf2 = window.requestAnimationFrame(mostrar)
        })
        // Respaldo cuando la pestaña está en segundo plano y rAF se pausa.
        timer = window.setTimeout(mostrar, 350)
        return () => {
            cancelado = true
            window.cancelAnimationFrame(raf1)
            window.cancelAnimationFrame(raf2)
            window.clearTimeout(timer)
            if (!completadoRef.current) frameRef.current = false
        }
    }, [slug, contenidoListo, estadoImagenes.medido, estadoImagenes.total, estadoImagenes.listas, fuentesListas])

    // Red de seguridad global: nunca dejar al cliente atrapado en el overlay.
    // No corre mientras el selector de idioma está esperando la primera
    // elección: si el usuario tarda, el loader recién empieza al elegir.
    useEffect(() => {
        if (!datosBase || !idiomaRestaurado || completado) return
        const timer = window.setTimeout(() => {
            frameRef.current = true
            completadoRef.current = true
            setCompletado(true)
        }, ESPERA_TOTAL_MS)
        return () => window.clearTimeout(timer)
    }, [datosBase, idiomaRestaurado, completado])

    const progreso = useMemo<number | undefined>(() => {
        if (completado) return 100
        if (!datosBase) return undefined
        let p = 15 // datos cargados
        if (contenidoListo) p += 15
        if (estadoImagenes.medido) {
            if (estadoImagenes.total > 0) {
                p += 50 * (estadoImagenes.listas / estadoImagenes.total)
            } else {
                p += 50 // no hay imágenes pendientes
            }
        }
        if (fuentesListas) p += 10
        if (frameListo) p += 10
        return Math.max(0, Math.min(100, p))
    }, [completado, datosBase, contenidoListo, estadoImagenes, fuentesListas, frameListo])

    return { progreso, listo: completado }
}
