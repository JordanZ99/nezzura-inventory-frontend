"use client"
// ==============================================================================
// src/components/pos/PosTopbar.tsx
// Barra superior fina compartida por los POS (clásico y restaurante):
// logo + "Punto de venta" + negocio en móvil; en escritorio (≥1024px) la
// sidebar ya muestra la marca, así que queda solo la etiqueta de la sección
// (lo resuelve globals.css con `.pos-topbar`).
// A la derecha viven TurnoPos (se autooculta sin permiso `turnos`), la venta
// libre opcional del POS clásico y el empleado activo. El cierre de sesión del
// empleado ya NO está aquí: vive en la sección Configuración (/configuracion).
// ==============================================================================

import Icon from "@/components/ui/Icon"
import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import TurnoPos from "@/components/pos/TurnoPos"

interface Props {
    /** Título de la barra; por defecto "Punto de venta". */
    titulo?: string
    /**
     * Acción de Venta libre visible solo en escritorio (POS clásico). En
     * restaurante la venta libre vive dentro del menú de la mesa/catálogo.
     */
    onVentaLibre?: () => void
}

export default function PosTopbar({ titulo = "Punto de venta", onVentaLibre }: Props) {
    const { tenant } = useTenant()
    const { empleado } = useEmpleado()
    const logoSrc = tenant?.logo || "/logo.png"
    const empresa = tenant?.empresa || "Nezzura Digital"

    return (
        <header className="pos-topbar">
            <div className="pos-topbar-brand">
                <img src={logoSrc} alt="" className="pos-topbar-logo" />
                <div style={{ minWidth: 0 }}>
                    <h1 className="pos-topbar-title">{titulo}</h1>
                    <p className="pos-topbar-sub">{empresa}</p>
                </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                {/* Turno de caja visible y accesible desde el POS: evita que el
                    cajero olvide abrirlo al iniciar una venta. */}
                <TurnoPos />
                {onVentaLibre && (
                    <button
                        type="button"
                        className="pos-venta-libre-topbar"
                        title="Cobrar algo que no está registrado en inventario"
                        onClick={onVentaLibre}
                    >
                        <Icon name="Plus" size={15} /> Venta libre
                    </button>
                )}
                {empleado?.nombre && (
                    <span className="pos-topbar-meta" title={`Sesión de ${empleado.nombre}`}>
                        <Icon name="UserRound" size={13} />
                        {empleado.nombre}
                    </span>
                )}
            </div>
        </header>
    )
}
