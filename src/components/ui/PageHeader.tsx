"use client"
// ==============================================================================
// src/components/ui/PageHeader.tsx
// Hero de página: fondo con gradiente + partículas Antigravity + subtítulo +
// título con ícono. Reemplaza el bloque hero (con Antigravity) que se repetía
// en las 6 páginas del gestor (POS, inventario, gastos, gastos programados,
// estadísticas y personalización).
// ==============================================================================

import dynamic from "next/dynamic"
import { useEffect, useState, type CSSProperties, type ReactNode } from "react"
import Icon from "@/components/ui/Icon"

const Antigravity = dynamic(() => import("@/components/Antigravity"), { ssr: false })

interface AntigravityOpciones {
    count?: number
    magnetRadius?: number
    ringRadius?: number
    waveSpeed?: number
    waveAmplitude?: number
    particleSize?: number
    lerpSpeed?: number
    color?: string
    autoAnimate?: boolean
    particleVariance?: number
    rotationSpeed?: number
    depthFactor?: number
    pulseSpeed?: number
    particleShape?: "capsule" | "sphere" | "box" | "tetrahedron"
    fieldStrength?: number
}

/** Tono visual del hero: enlaza degradado, tinta y partículas del tema. */
export type HeroTono = 1 | 2 | 4 | 5

interface PageHeaderProps {
    /**
     * Tono del hero (1, 2, 4 o 5). Resuelve en CSS los tokens del tema:
     * --hero-gradient-N, --hero-fg-N y --hero-fg-muted-N. El color de las
     * partículas sale de --ag-hero-N. Así los 7 temas mantienen contraste AA
     * y ninguna página necesita colores fijos.
     */
    tono: HeroTono
    /** Overrides del Antigravity (default = configuración estándar de 400 partículas) */
    agOpciones?: AntigravityOpciones
    /** Padding inferior del hero (por defecto "90px"; el POS usa "80px") */
    paddingBottom?: string
    /**
     * Versión baja: recorta el alto a una banda (~161 px en escritorio y
     * ~126 px en móvil) y aligera las partículas para que los controles
     * funcionales se superpongan al borde inferior sin que el hero ocupe
     * media pantalla. Ignora paddingBottom.
     */
    compacto?: boolean
    subtitulo?: string
    subtituloClase?: string
    subtituloStyle?: CSSProperties
    titulo: string
    icono?: string
    /** Envuelve el ícono en un div con marginLeft -5px (patrón de gastos/personalización) */
    iconoEncerrado?: boolean
    /** Por defecto hereda --hero-fg; solo se pasa si hace falta un acento puntual. */
    iconoColor?: string
    tituloClase?: string
    tituloStyle?: CSSProperties
    /** Contenido adicional bajo el título (p. ej. el h1 móvil y el párrafo del POS) */
    extra?: ReactNode
    /**
     * Controles a la derecha del título (p. ej. el chip de turno y la sesión del
     * empleado en el POS). Se colocan en una fila flexible que se pasa debajo
     * del título en pantallas estrechas para no comprimir el encabezado.
     */
    acciones?: ReactNode
}

/**
 * Tope de partículas en pantallas táctiles pequeñas: Antigravity renderiza a
 * 60 fps con WebGL y 400+ partículas castigan batería/GPU en un teléfono.
 * El coste de red es el mismo (la librería ya se descargó), así que se limita
 * por rendimiento y se compensa con partículas un poco más grandes.
 */
const PARTICULAS_MAX_MOVIL = 150
const PARTICULA_TAMANO_MIN_MOVIL = 1.9

const ANTIGRAVITY_DEFAULT: AntigravityOpciones = {
    count: 400,
    magnetRadius: 12,
    ringRadius: 8,
    waveSpeed: 0.5,
    waveAmplitude: 1.2,
    particleSize: 1.5,
    lerpSpeed: 0.08,
    autoAnimate: true,
    particleVariance: 0.8,
    rotationSpeed: 0.3,
    depthFactor: 0.5,
    pulseSpeed: 2,
    particleShape: "capsule",
    fieldStrength: 8,
}

const ANTIGRAVITY_COMPACTO: AntigravityOpciones = {
    ...ANTIGRAVITY_DEFAULT,
    // Misma densidad visual en menos área: ~55 % de las partículas del hero
    // estándar. El tope móvil de abajo se aplica igual sobre estas opciones.
    count: 220,
    particleSize: 1.3,
    waveAmplitude: 1,
}

export default function PageHeader({
    tono,
    agOpciones,
    paddingBottom = "90px",
    compacto = false,
    subtitulo,
    subtituloClase,
    subtituloStyle,
    titulo,
    icono,
    iconoEncerrado,
    iconoColor,
    tituloClase,
    tituloStyle,
    extra,
    acciones,
}: PageHeaderProps) {
    // Detección SSR-safe: en el servidor siempre es escritorio; al montar se
    // ajusta si el dispositivo es táctil (pointer: coarse) o ventana estrecha.
    const [esMovil, setEsMovil] = useState(false)
    useEffect(() => {
        const mq = window.matchMedia("(pointer: coarse)")
        const actualizar = () => setEsMovil(mq.matches || window.innerWidth < 768)
        actualizar()
        mq.addEventListener?.("change", actualizar)
        window.addEventListener("resize", actualizar)
        return () => {
            mq.removeEventListener?.("change", actualizar)
            window.removeEventListener("resize", actualizar)
        }
    }, [])

    // El tope aplica DESPUÉS de las opciones por página para que también
    // proteja los overrides (p. ej. Estadísticas pide 800 partículas).
    const ag = {
        ...(compacto ? ANTIGRAVITY_COMPACTO : ANTIGRAVITY_DEFAULT),
        color: `var(--ag-hero-${tono})`,
        ...agOpciones,
    }
    if (esMovil) {
        ag.count = Math.min(ag.count ?? ANTIGRAVITY_DEFAULT.count ?? PARTICULAS_MAX_MOVIL, PARTICULAS_MAX_MOVIL)
        ag.particleSize = Math.max(ag.particleSize ?? ANTIGRAVITY_DEFAULT.particleSize ?? 1.5, PARTICULA_TAMANO_MIN_MOVIL)
    }

    const claseSubtitulo = ["ui-pagehero-subtitulo", subtituloClase].filter(Boolean).join(" ")
    const claseTitulo = ["ui-pagehero-titulo", tituloClase].filter(Boolean).join(" ")
    const colorIcono = iconoColor ?? "var(--hero-fg)"

    // El título ya no se oculta en móvil: el h1 debe existir siempre para que
    // el usuario sepa en qué sección está (antes varias páginas lo escondían
    // con `hidden md:flex` y el hero quedaba como una banda vacía).
    const encabezado = (
        <>
            {subtitulo && (
                <p className={claseSubtitulo} style={subtituloStyle}>{subtitulo}</p>
            )}
            <h1 className={claseTitulo} style={tituloStyle}>
                {icono && (iconoEncerrado ? (
                    <div style={{ marginLeft: -5 }}>
                        <Icon name={icono as any} size={32} color={colorIcono} />
                    </div>
                ) : (
                    <Icon name={icono as any} size={32} color={colorIcono} />
                ))}
                {titulo}
            </h1>
            {extra}
        </>
    )

    const clasesHero = [
        "ui-pagehero",
        `ui-pagehero--tono-${tono}`,
        compacto ? "ui-pagehero--compacto" : "",
    ].filter(Boolean).join(" ")

    return (
        <div
            className={clasesHero}
            style={{
                // El fondo sale de --hero-bg (clase de tono); el padding se
                // conserva inline porque cada página ajusta su corte inferior.
                ...(compacto ? {} : { padding: `32px 24px ${paddingBottom}` }),
            }}
        >
            <div style={{ position: "absolute", inset: 0, zIndex: 0, pointerEvents: "auto" }}>
                <Antigravity {...ag} />
            </div>
            <div
                style={{
                    position: "relative",
                    zIndex: 1,
                    pointerEvents: "none",
                    ...(acciones ? {
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "8px 16px",
                    } : null),
                }}
            >
                {acciones ? (
                    <>
                        <div style={{ minWidth: 0, flex: "1 1 auto" }}>{encabezado}</div>
                        <div className="ui-pagehero-acciones">{acciones}</div>
                    </>
                ) : encabezado}
            </div>
        </div>
    )
}
