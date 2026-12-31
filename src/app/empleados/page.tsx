"use client"
// ==============================================================================
// src/app/empleados/page.tsx
// Ruta histórica /empleados: conserva acceso directo (enlaces viejos) y
// reutiliza GestionEmpleados, la misma UI embebida en Mi negocio.
// La gestión vive en Ajustes → Negocio → Empleados y roles.
// ==============================================================================

import PageHeader from "@/components/ui/PageHeader"
import { GestionEmpleados } from "@/components/empleados/GestionEmpleados"

export default function EmpleadosPage() {
    return (
        <div style={{ minHeight: "100vh", background: "var(--surface-page)" }}>
            <PageHeader
                gradiente="var(--gradient-1)"
                agColor="var(--ag-color-1)"
                paddingBottom="80px"
                subtitulo="EQUIPO Y ROLES DEL NEGOCIO"
                subtituloClase="hidden md:block"
                subtituloStyle={{ color: "rgba(255,255,255,0.7)", fontSize: "0.75rem", fontWeight: 700, letterSpacing: 1.2, marginBottom: 4 }}
                titulo="Empleados"
                icono="Users"
                iconoColor="#fff"
                tituloClase="hidden md:flex"
                tituloStyle={{ color: "#fff", fontSize: "1.7rem", fontWeight: 800, margin: "0 0 6px", alignItems: "center", gap: 10 }}
                extra={(
                    <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "0.875rem", margin: 0 }}>
                        Cada persona entra desde su teléfono con passkey y su rol decide qué ve.
                    </p>
                )}
            />

            <div style={{ padding: "0 16px", marginTop: -16, position: "relative", zIndex: 2 }}>
                <div className="card fade-up" style={{ padding: "22px 24px" }}>
                    <GestionEmpleados />
                </div>
            </div>
        </div>
    )
}
