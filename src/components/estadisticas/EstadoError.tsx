"use client"
// ==============================================================================
// src/components/estadisticas/EstadoError.tsx
// Estado de error reutilizable para listas y paneles de la sección: dice en
// lenguaje llano qué pasó y ofrece "Reintentar". Antes un fallo de query caía
// en el estado vacío ("No hay gastos registrados") y se confundía con "no hay
// datos"; el error crudo solo salía en toasts.
// ==============================================================================

import Icon from "@/components/ui/Icon"

interface Props {
    mensaje?: string
    onReintentar?: () => void
}

export default function EstadoError({
    mensaje = "No pudimos cargar esta información.",
    onReintentar,
}: Props) {
    return (
        <div className="est-error" role="alert">
            <Icon name="TriangleAlert" size={22} color="var(--status-error-main)" />
            <p>{mensaje}</p>
            {onReintentar && (
                <button
                    type="button"
                    className="btn-ghost"
                    onClick={onReintentar}
                    style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.8rem", padding: "7px 12px" }}
                >
                    <Icon name="RefreshCw" size={14} /> Reintentar
                </button>
            )}
        </div>
    )
}
