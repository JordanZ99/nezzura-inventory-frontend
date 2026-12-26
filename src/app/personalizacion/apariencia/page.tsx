"use client"
// ==============================================================================
// src/app/personalizacion/apariencia/page.tsx
// Ajustes → Apariencia: tema visual del GESTOR (no del catálogo público).
// Reemplaza la antigua franja de círculos sin nombre ni estado activo.
// ==============================================================================

import { useEffect, useState } from "react"
import AjustesPagina from "@/components/ajustes/AjustesPagina"
import Icon from "@/components/ui/Icon"
import { useNombreCatalogo } from "@/hooks/useNombreCatalogo"
import { TEMAS_INFO, obtenerTemaGestor } from "@/lib/temas"

export default function AparienciaAjustesPage() {
    const { Nombre } = useNombreCatalogo()
    const [tema, setTema] = useState("default")

    // El tema vive en localStorage/cookie: se lee tras montar para no romper
    // la hidratación (en el servidor siempre sería "default").
    useEffect(() => { setTema(obtenerTemaGestor()) }, [])

    function cambiarTema(clave: string) {
        document.documentElement.setAttribute("data-theme", clave)
        localStorage.setItem("tema", clave)
        // Cookie para que el servidor renderice data-theme sin flash.
        document.cookie = `tema=${clave};path=/;max-age=31536000;samesite=lax`
        setTema(clave)
    }

    return (
        <AjustesPagina
            titulo="Apariencia"
            descripcion="Elige el tema visual del gestor. Se aplica al instante en este dispositivo y no cambia el aspecto de tu catálogo público."
        >
            <div className="ajustes-seccion">
                <h2 className="ajustes-seccion-titulo">Tema de la app</h2>
                <div className="ajustes-temas" role="group" aria-label="Temas del gestor">
                    {TEMAS_INFO.map(t => {
                        const activo = t.clave === tema
                        return (
                            <button
                                key={t.clave}
                                type="button"
                                className="ajustes-tema"
                                aria-pressed={activo}
                                onClick={() => cambiarTema(t.clave)}
                            >
                                <span className="ajustes-tema-muestra" style={{ background: t.gradiente }} aria-hidden>
                                    {activo && <Icon name="Check" size={16} />}
                                </span>
                                <span className="ajustes-tema-nombre">{t.nombre}</span>
                            </button>
                        )
                    })}
                </div>
                <p className="ajustes-ayuda">
                    Para la paleta, plantilla y portada de tu catálogo público ve a {""}
                    <strong>{Nombre} → Diseño</strong>.
                </p>
            </div>
        </AjustesPagina>
    )
}
