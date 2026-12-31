"use client"
// ==============================================================================
// src/app/personalizacion/cuenta/page.tsx
// Ajustes → Tu cuenta: correo/sesión activa. El cierre de sesión vive como
// acción única al final del índice de Ajustes (patrón apps sociales); el
// respaldo y el almacenamiento tienen su propia fila.
// ==============================================================================

import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useEmailCuenta } from "@/hooks/useCuentaSesion"
import AjustesPagina from "@/components/ajustes/AjustesPagina"
import { LoaderInline } from "@/components/ui/Loader"

export default function CuentaAjustesPage() {
    const { cargando: cargandoEmail, userEmail } = useEmailCuenta()
    const { empleado, modoEmpleados } = useEmpleado()

    const esSesionEmpleado = modoEmpleados && Boolean(empleado)
    const rol = empleado?.rol_nombre || empleado?.rol_clave || (empleado?.es_propietario ? "Dueño" : "Empleado")

    return (
        <AjustesPagina
            titulo="Tu cuenta"
            descripcion="Identidad con la que entras al gestor en este dispositivo."
        >
            <div className="ajustes-seccion">
                <div className="ajustes-campo">
                    <span className="ajustes-etiqueta">
                        {esSesionEmpleado ? "Sesión de empleado" : "Correo electrónico"}
                    </span>
                    <span style={{ fontSize: "0.9rem", fontWeight: 600, color: "var(--text-primary)", wordBreak: "break-word" }}>
                        {esSesionEmpleado ? (
                            <>{empleado?.nombre} <span style={{ color: "var(--text-secondary)", fontWeight: 500 }}>· {rol}</span></>
                        ) : cargandoEmail ? (
                            <LoaderInline mensaje="Cargando…" size={12} />
                        ) : (
                            userEmail || "Sesión activa"
                        )}
                    </span>
                    <p className="ajustes-ayuda">
                        {esSesionEmpleado
                            ? "Entraste con la passkey de tu teléfono vinculado. El siguiente empleado entra desde /empleado."
                            : "Este correo identifica a la cuenta administradora del negocio."}
                    </p>
                </div>
            </div>

            <p className="ajustes-ayuda">
                Para cerrar sesión o finalizar la demo, usa la opción al final de Ajustes.
            </p>
        </AjustesPagina>
    )
}
