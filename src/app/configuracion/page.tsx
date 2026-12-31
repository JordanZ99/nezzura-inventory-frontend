"use client"
// ==============================================================================
// src/app/configuracion/page.tsx
// Sección "Mi sesión" exclusiva de la sesión de empleado. Su única acción es
// cerrar sesión y volver a /empleado para que el siguiente turno entre con
// su passkey. Se llama "Mi sesión" para no chocar con "Ajustes".
// No expone ajustes del negocio: eso vive en Ajustes (/personalizacion) y
// depende de los permisos del rol.
// ==============================================================================

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import Icon from "@/components/ui/Icon"
import PosTopbar from "@/components/pos/PosTopbar"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useTenant } from "@/contexts/TenantContext"

export default function ConfiguracionPage() {
    const router = useRouter()
    const { empleado, modoEmpleados, cargando, salir } = useEmpleado()
    const { tenant } = useTenant()

    // Ruta auxiliar (no es una sección de rol): si un dueño/admin entra por
    // URL directa, lo regresamos al POS en vez de mostrarle una pantalla de
    // empleado.
    useEffect(() => {
        if (!cargando && !modoEmpleados) router.replace("/")
    }, [cargando, modoEmpleados, router])

    async function cerrarSesion() {
        await salir()
        // Recarga completa para resolver el modo anónimo y aterrizar en el
        // acceso por passkey del siguiente empleado.
        window.location.assign("/empleado")
    }

    if (!modoEmpleados || !empleado) return null

    const rol = empleado.rol_nombre || empleado.rol_clave || (empleado.es_propietario ? "Dueño" : "Empleado")

    return (
        <div style={{ minHeight: "100vh", background: "var(--surface-page)" }}>
            <PosTopbar titulo="Mi sesión" />

            <div style={{ padding: "16px 16px 24px", maxWidth: 560, margin: "0 auto" }}>
                <div className="card fade-up" style={{ padding: 20 }}>
                    {/* Identidad de la sesión activa */}
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
                        <div style={{
                            width: 48, height: 48, borderRadius: "50%", flexShrink: 0,
                            background: "var(--primary-soft)",
                            display: "grid", placeItems: "center",
                        }}>
                            <Icon name="UserRound" size={22} color="var(--text-brand)" />
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <p style={{ margin: 0, fontWeight: 800, fontSize: "1rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {empleado.nombre}
                            </p>
                            <p style={{ margin: "2px 0 0", fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                                {rol}{tenant?.empresa ? ` · ${tenant.empresa}` : ""}
                            </p>
                        </div>
                    </div>

                    {/* Única acción de esta sección para el empleado */}
                    <button
                        type="button"
                        onClick={() => void cerrarSesion()}
                        style={{
                            width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                            padding: "13px 16px", borderRadius: 12, border: "none",
                            background: "var(--accent-fill)", color: "var(--text-on-brand)",
                            fontWeight: 800, fontSize: "0.9rem", cursor: "pointer",
                            transition: "background 0.15s",
                        }}
                        onMouseEnter={e => (e.currentTarget.style.background = "var(--action-primary-bg-hover)")}
                        onMouseLeave={e => (e.currentTarget.style.background = "var(--accent-fill)")}
                    >
                        <Icon name="LogOut" size={16} color="var(--text-on-brand)" />
                        Cerrar sesión
                    </button>
                    <p style={{ margin: "10px 0 0", fontSize: "0.74rem", color: "var(--text-secondary)", textAlign: "center", lineHeight: 1.45 }}>
                        Al cerrar sesión, el siguiente empleado entra con su passkey en este teléfono.
                    </p>
                </div>
            </div>
        </div>
    )
}
