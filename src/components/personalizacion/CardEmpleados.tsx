"use client"
// ==============================================================================
// src/components/personalizacion/CardEmpleados.tsx
// "Empleados y roles" como configuración de Mi negocio (Ajustes → Negocio).
// Muestra un resumen y despliega la misma gestión de empleados/roles sin salir
// de la página. Solo aparece para quien puede gestionar empleados.
// ==============================================================================

import { useState } from "react"
import Icon from "@/components/ui/Icon"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { GestionEmpleados } from "@/components/empleados/GestionEmpleados"

export function CardEmpleados() {
    const { puede } = useEmpleado()
    const [abierto, setAbierto] = useState(false)
    if (!puede("empleados")) return null

    return (
        <div className="card fade-up" style={{ padding: "24px 28px", flex: "1 1 100%", maxWidth: 980 }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14, flexWrap: "wrap" }}>
                <div style={{
                    width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                    background: "var(--primary-mid)", color: "#fff",
                    display: "flex", alignItems: "center", justifyContent: "center",
                }}>
                    <Icon name="Users" size={22} />
                </div>
                <div style={{ flex: 1, minWidth: 220 }}>
                    <h2 style={{ margin: "0 0 4px", fontSize: "1.05rem", fontWeight: 800, color: "var(--text-main)" }}>
                        Empleados y roles
                    </h2>
                    <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--text-muted)", fontWeight: 500, lineHeight: 1.5 }}>
                        Da de alta a tu equipo, define roles y permisos, vincula cada teléfono con un código QR y
                        revoca dispositivos perdidos. Cada empleado entra con passkey, sin PIN ni contraseña.
                    </p>
                </div>
                <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setAbierto(v => !v)}
                    aria-expanded={abierto}
                    style={{ display: "inline-flex", alignItems: "center", gap: 7, alignSelf: "center" }}
                >
                    <Icon name={abierto ? "ChevronUp" : "Users"} size={16} color="#fff" />
                    {abierto ? "Ocultar empleados" : "Administrar empleados y roles"}
                </button>
            </div>

            {abierto && (
                <div style={{ marginTop: 20, paddingTop: 18, borderTop: "1px solid var(--border-light)" }}>
                    <GestionEmpleados />
                </div>
            )}
        </div>
    )
}
