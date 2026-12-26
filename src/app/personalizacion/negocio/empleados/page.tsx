"use client"
// ==============================================================================
// src/app/personalizacion/negocio/empleados/page.tsx
// Ajustes → Empleados y roles: la gestión completa (GestionEmpleados) vive en
// su propia subpágina, sin desplegarse dentro de una tarjeta del índice.
// ==============================================================================

import AjustesPagina from "@/components/ajustes/AjustesPagina"
import { GestionEmpleados } from "@/components/empleados/GestionEmpleados"
import { CargandoBloque } from "@/components/ui/Loader"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useModoApp } from "@/hooks/useModoApp"

export default function EmpleadosAjustesPage() {
    const { puede } = useEmpleado()
    const { cargando, modoLocal } = useModoApp()
    const puedeEmpleados = puede("empleados")
    const puedeAjustes = puede("ajustes")

    return (
        <AjustesPagina
            titulo="Empleados y roles"
            descripcion="Da de alta a tu equipo, define roles y permisos, vincula cada teléfono con un código QR y revoca dispositivos perdidos. Cada empleado entra con passkey, sin PIN ni contraseña."
            volverHref={puedeAjustes ? "/personalizacion" : "/configuracion"}
            volverLabel={puedeAjustes ? "Volver a Ajustes" : "Volver a Mi sesión"}
        >
            {cargando ? (
                <div className="ajustes-seccion">
                    <CargandoBloque mensaje="Cargando…" tamano="md" />
                </div>
            ) : modoLocal ? (
                <div className="ajustes-seccion">
                    <p className="ajustes-ayuda">
                        Empleados y roles necesita conexión con la nube (passkeys y dispositivos vinculados). No está disponible en modo offline ni en la demo.
                    </p>
                </div>
            ) : puedeEmpleados ? (
                <GestionEmpleados />
            ) : (
                <div className="ajustes-seccion">
                    <p className="ajustes-fila-titulo" style={{ margin: 0 }}>Tu rol no tiene permiso para gestionar empleados</p>
                    <p className="ajustes-ayuda">Pide al dueño que active el permiso «Empleados» en tu rol o que te asigne uno con acceso.</p>
                </div>
            )}
        </AjustesPagina>
    )
}
