"use client"
// ==============================================================================
// src/components/catalogo/PantallaCargaCatalogo.tsx
// Pantalla de carga PROPIA del catálogo público.
//
// No reutiliza CargandoPantalla (el loader del gestor/POS): aquí solo hay una
// barra de progreso centrada, con los colores del tema que el tenant eligió
// para SU catálogo (los tokens CSS ya vienen aplicados por data-theme desde el
// HTML inicial de la página pública). El progreso es real: lo controla
// useCargaCatalogo conforme terminan datos, imágenes, fuentes y el primer
// frame del menú.
// ==============================================================================

interface Props {
    /** 0–100 real. Si se omite (aún sin datos), la barra es indeterminada. */
    valor?: number
    etiqueta: string
    /** true mientras se hace el fade de salida con el menú ya listo detrás. */
    saliendo?: boolean
}

export default function PantallaCargaCatalogo({ valor, etiqueta, saliendo = false }: Props) {
    const determinado = typeof valor === "number" && Number.isFinite(valor)
    const porcentaje = determinado ? Math.max(0, Math.min(100, valor as number)) : undefined

    return (
        <div
            className={`cat-carga${saliendo ? " cat-carga-saliendo" : ""}`}
            role="status"
            aria-live="polite"
            aria-busy={!saliendo}
        >
            <div className="cat-carga-barra-caja">
                <progress
                    className="cat-carga-progreso"
                    max={100}
                    {...(determinado ? { value: porcentaje } : {})}
                    aria-label={etiqueta}
                />
            </div>
        </div>
    )
}
