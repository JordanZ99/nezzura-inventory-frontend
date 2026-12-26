"use client"
// ==============================================================================
// src/app/personalizacion/conexiones/ia/page.tsx
// Ajustes → Conexiones → Conectar mi IA: página propia para gestionar las
// claves del servidor MCP, conexiones OAuth, roles del agente, límites y
// fotos por comando. Antes vivía como una tarjeta dentro de Negocio.
// ==============================================================================

import AjustesPagina from "@/components/ajustes/AjustesPagina"
import { CardConectarMuse } from "@/components/personalizacion/CardConectarMuse"
import { CargandoBloque } from "@/components/ui/Loader"
import { useModoApp } from "@/hooks/useModoApp"

export default function IaAjustesPage() {
    const { cargando, modoLocal } = useModoApp()

    return (
        <AjustesPagina
            titulo="Conectar mi IA"
            descripcion="Conecta tu agente IA (ChatGPT, Claude, Muse, Cursor u OpenClaw) y elige qué trabajo hace activando sus roles: publicar en redes, analizar el negocio, cuidar las fotos, crear productos y recetas, cobrar o atender mesas. El agente solo ve las herramientas de los roles activos y nunca ve tus costos unitarios salvo el permiso explícito «ver costos»."
        >
            {cargando ? (
                <div className="ajustes-seccion">
                    <CargandoBloque mensaje="Cargando…" tamano="md" />
                </div>
            ) : modoLocal ? (
                <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
                    <p className="ajustes-ayuda">
                        Conectar mi IA necesita conexión con la nube (el servidor MCP vive en el backend);
                        no está disponible en modo offline ni en la demo.
                    </p>
                </div>
            ) : (
                <CardConectarMuse />
            )}
        </AjustesPagina>
    )
}
