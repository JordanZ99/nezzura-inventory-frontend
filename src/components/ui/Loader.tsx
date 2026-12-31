"use client"
// ==============================================================================
// src/components/ui/Loader.tsx
// Sistema único de estados de carga del gestor y del catálogo público.
//
// Por qué existe: cada pantalla venía resolviendo su carga con un <p>Cargando…
// </p> distinto (o con un spinner copiado), lo que hacía que el usuario no
// supiera si la app seguía trabajando. Aquí se centralizan las piezas visuales
// para que todas las pantallas comuniquen lo mismo:
//   - BarraProgreso: indeterminada por defecto (una petición no informa avance
//     real y no se debe inventar un porcentaje); determinada solo si hay valor.
//   - CargandoPantalla: carga inicial a pantalla completa.
//   - CargandoBloque: carga dentro de una tarjeta, tabla o sección.
//   - Skeleton: placeholder con la forma del contenido que va a llegar.
//   - LoaderInline: indicador pequeño para botones y celdas.
//
// Los estilos y animaciones viven en globals.css (.carga-*) y respetan
// `prefers-reduced-motion`; los colores salen de los tokens del tema activo.
// ==============================================================================

import type { CSSProperties } from "react"
import Icon from "@/components/ui/Icon"

interface BarraProgresoProps {
    /**
     * Porcentaje real 0–100. Si se omite, la barra es indeterminada: es lo
     * correcto para un fetch normal que no reporta progreso.
     */
    valor?: number
    altura?: number
    color?: string
    fondo?: string
    etiqueta?: string
    style?: CSSProperties
}

/** Barra de progreso reutilizable (indeterminada por defecto). */
export function BarraProgreso({
    valor,
    altura = 6,
    color,
    fondo,
    etiqueta = "Cargando",
    style,
}: BarraProgresoProps) {
    const determinado = typeof valor === "number" && Number.isFinite(valor)
    const porcentaje = determinado ? Math.max(0, Math.min(100, valor as number)) : undefined
    // Variables locales: permiten adaptar la barra al tema del catálogo público
    // sin duplicar el componente.
    const variables = {
        ...(color ? { "--carga-color": color } : {}),
        ...(fondo ? { "--carga-fondo": fondo } : {}),
        ...style,
    } as CSSProperties

    return (
        <div
            className={determinado ? "carga-barra" : "carga-barra carga-barra-indeterminada"}
            style={{ height: altura, ...variables }}
            role="progressbar"
            aria-label={etiqueta}
            aria-valuemin={determinado ? 0 : undefined}
            aria-valuemax={determinado ? 100 : undefined}
            aria-valuenow={determinado ? Math.round(porcentaje as number) : undefined}
            aria-valuetext={determinado ? `${Math.round(porcentaje as number)}%` : "Cargando"}
        >
            <span
                className="carga-barra-relleno"
                style={determinado ? { width: `${porcentaje}%` } : undefined}
            />
        </div>
    )
}

interface CargandoPantallaProps {
    mensaje?: string
    detalle?: string
    /** Fondo del contenedor (ej. var(--gradient-1) en los gates de sesión). */
    fondo?: string
    colorTexto?: string
    colorBarra?: string
    fondoBarra?: string
    minHeight?: string | number
    logo?: string
}

/** Estado de carga a pantalla completa para la entrada a una ruta o gate. */
export function CargandoPantalla({
    mensaje = "Cargando…",
    detalle,
    fondo = "var(--surface-page)",
    colorTexto = "var(--text-primary)",
    colorBarra,
    fondoBarra,
    minHeight = "100vh",
    logo,
}: CargandoPantallaProps) {
    return (
        <div
            role="status"
            aria-live="polite"
            aria-busy="true"
            className="carga-aparecer"
            style={{
                minHeight,
                width: "100%",
                boxSizing: "border-box",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 14,
                padding: 24,
                background: fondo,
                color: colorTexto,
            }}
        >
            {logo && (
                <img
                    src={logo}
                    alt=""
                    style={{
                        width: 64,
                        height: 64,
                        borderRadius: "50%",
                        objectFit: "cover",
                        background: "#fff",
                        boxShadow: "0 6px 20px rgba(0,0,0,0.18)",
                    }}
                />
            )}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center" }}>
                <span style={{ fontSize: "0.9rem", fontWeight: 700 }}>{mensaje}</span>
                {detalle && (
                    <span style={{ fontSize: "0.78rem", fontWeight: 500, opacity: 0.8 }}>{detalle}</span>
                )}
                <div style={{ width: 220, maxWidth: "60vw", marginTop: 4 }}>
                    <BarraProgreso etiqueta={mensaje} color={colorBarra} fondo={fondoBarra} />
                </div>
            </div>
        </div>
    )
}

interface CargandoBloqueProps {
    mensaje?: string
    detalle?: string
    tamano?: "sm" | "md" | "lg"
    anchoBarra?: number
    minHeight?: number | string
    compacto?: boolean
    style?: CSSProperties
}

/**
 * Carga acotada a una tarjeta, tabla o sección. Usa el color de texto del
 * contenedor para integrarse tanto en fondos claros como oscuros.
 */
export function CargandoBloque({
    mensaje = "Cargando…",
    detalle,
    tamano = "md",
    anchoBarra,
    minHeight,
    compacto = false,
    style,
}: CargandoBloqueProps) {
    const fuente = tamano === "sm" ? "0.75rem" : tamano === "lg" ? "0.9rem" : "0.82rem"
    const ancho = anchoBarra ?? (tamano === "sm" ? 110 : tamano === "lg" ? 220 : 160)

    return (
        <div
            role="status"
            aria-live="polite"
            aria-busy="true"
            className="carga-aparecer"
            style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                width: "100%",
                minHeight,
                padding: compacto ? "8px 0" : "28px 16px",
                boxSizing: "border-box",
                textAlign: "center",
                color: "var(--text-secondary)",
                ...style,
            }}
        >
            <span style={{ fontSize: fuente, fontWeight: 700, lineHeight: 1.3 }}>{mensaje}</span>
            {detalle && (
                <span style={{ fontSize: "0.72rem", fontWeight: 500, opacity: 0.85, lineHeight: 1.4 }}>{detalle}</span>
            )}
            <div style={{ width: ancho, maxWidth: "100%", marginTop: 2 }}>
                <BarraProgreso etiqueta={mensaje} altura={5} />
            </div>
        </div>
    )
}

interface SkeletonProps {
    ancho?: number | string
    alto?: number | string
    radio?: number | string
    style?: CSSProperties
}

/** Placeholder animado con la forma del contenido que está por llegar. */
export function Skeleton({ ancho = "100%", alto = 14, radio = 8, style }: SkeletonProps) {
    return (
        <span
            aria-hidden
            className="carga-esqueleto"
            style={{ display: "block", width: ancho, height: alto, borderRadius: radio, ...style }}
        />
    )
}

interface LoaderInlineProps {
    mensaje?: string
    size?: number
}

/** Indicador compacto para botones y celdas que están ejecutando una acción. */
export function LoaderInline({ mensaje, size = 14 }: LoaderInlineProps) {
    return (
        <span
            role="status"
            aria-live="polite"
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}
        >
            <Icon name="Loader" size={size} className="carga-girar" />
            {mensaje && <span>{mensaje}</span>}
        </span>
    )
}
