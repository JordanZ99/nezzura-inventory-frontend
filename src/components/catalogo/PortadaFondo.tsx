"use client"
// ==============================================================================
// src/components/catalogo/PortadaFondo.tsx
// Fondo de portada compartido por las plantillas full-page (migración 120).
//
// Cada plantilla dibuja su propia portada (titular, pieza destacada, etc.) y
// este componente solo pinta DEBAJO el fondo elegido con `portada_estilo`:
//   topografia → curvas de nivel (el SVG de Editorial, reutilizado)
//   gradiente  → degradado del tema activo + velo oscuro para texto claro
//   imagen     → foto del tenant (hero_url/banner_url) con el velo del hero
//                legado (hero_color/hero_opacidad). Usa <picture> para servir
//                el crop móvil (hero_url_movil) y una <img> real con
//                fetchpriority="high" para que sea el LCP (guía de prioridad
//                de imágenes de Modern Web Guidance).
// El modo 'auto' y 'compacta' no pintan fondo: los resuelve la plantilla.
// ==============================================================================

import type { CSSProperties } from "react"
import HeroTopografia from "./HeroTopografia"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import type { PortadaEstilo } from "@/lib/catalogo-portada"
import type { CatalogoConfigPublico } from "@/types"

interface Props {
    estilo: PortadaEstilo
    config: CatalogoConfigPublico
}

export default function PortadaFondo({ estilo, config }: Props) {
    if (estilo === "topografia") {
        return (
            <div className="portada-fondo portada-fondo--topografia" aria-hidden="true">
                <HeroTopografia />
            </div>
        )
    }

    if (estilo === "gradiente") {
        return <div className="portada-fondo portada-fondo--gradiente" aria-hidden="true" />
    }

    if (estilo === "imagen") {
        // Prioriza la foto subida para el hero; si el tenant solo tiene el
        // banner legado, se reutiliza como respaldo (mismo crop).
        const escritorioCrudo = (config.hero_url || config.banner_url || "").trim()
        const movilCrudo = (config.hero_url_movil || config.banner_url_movil || "").trim()
        if (!escritorioCrudo) return null
        const urlEscritorio = optimizarImagenCloudinary(escritorioCrudo, 1920)
        const urlMovil = optimizarImagenCloudinary(movilCrudo || escritorioCrudo, 900)
        // Mismo velo que el modo Hero legado: color del tenant o degradado
        // oscuro, con la opacidad configurada (default 40%).
        const opacidad = Math.max(0, Math.min(100, config.hero_opacidad ?? 40)) / 100
        const color = (config.hero_color || "").trim()
        const velo: CSSProperties = color
            ? { background: color, opacity: opacidad }
            : { background: "linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0.25))", opacity: opacidad }
        return (
            <div className="portada-fondo portada-fondo--imagen" aria-hidden="true">
                <picture>
                    {movilCrudo && <source media="(max-width: 899px)" srcSet={urlMovil} />}
                    <img src={urlEscritorio} alt="" fetchPriority="high" decoding="async" />
                </picture>
                <span className="portada-velo" style={velo} />
            </div>
        )
    }

    return null
}
