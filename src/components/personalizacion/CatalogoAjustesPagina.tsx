"use client"
// ==============================================================================
// src/components/personalizacion/CatalogoAjustesPagina.tsx
// Marco común de las subpáginas de configuración del catálogo público:
//   - Resuelve el modo (nube/local) sin parpadeo de contenido.
//   - Carga la configuración con useConfigCatalogo("catalogo") una vez.
//   - Muestra carga, error con reintento, o aviso en modo local (donde el
//     catálogo público no existe).
//   - Entrega la instancia del hook mediante render prop para no duplicar el
//     cableado de props en cada página.
// ==============================================================================

import type { ReactNode } from "react"
import AjustesPagina from "@/components/ajustes/AjustesPagina"
import { CargandoBloque } from "@/components/ui/Loader"
import Icon from "@/components/ui/Icon"
import { useModoApp } from "@/hooks/useModoApp"
import { useCatalogoAjustes, type ConfigCatalogoHook } from "./CatalogoAjustesContext"
import { useTenant } from "@/contexts/TenantContext"
import { nombreCatalogoMin } from "@/lib/nombre-catalogo"
import type { PropsSeccionConfig } from "./tipos"

export type { ConfigCatalogoHook } from "./CatalogoAjustesContext"

/** Props que consumen las secciones existentes (SeccionContenido, etc.). */
export function propsSeccion(config: ConfigCatalogoHook): PropsSeccionConfig {
    return {
        catalogoConfig: config.catalogoConfig,
        setCatalogoConfig: config.setCatalogoConfig,
        autoguardar: config.autoguardar,
        autoguardarDebounce: config.autoguardarDebounce,
        campoGuardando: config.campoGuardando,
        renderGuardado: config.renderGuardado,
    }
}

interface Props {
    titulo: string
    descripcion?: ReactNode
    render: (config: ConfigCatalogoHook) => ReactNode
}

export default function CatalogoAjustesPagina({ titulo, descripcion, render }: Props) {
    const { cargando: cargandoModo, modoLocal, esDemo } = useModoApp()
    const { tenant } = useTenant()
    const config = useCatalogoAjustes()
    const nombreMin = nombreCatalogoMin(tenant?.giro)

    if (cargandoModo) {
        return (
            <AjustesPagina titulo={titulo} descripcion={descripcion}>
                <div className="ajustes-seccion">
                    <CargandoBloque mensaje="Cargando…" tamano="md" />
                </div>
            </AjustesPagina>
        )
    }

    if (modoLocal) {
        return (
            <AjustesPagina titulo={titulo} descripcion={descripcion}>
                <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
                    <p className="ajustes-ayuda">
                        {esDemo
                            ? `En la demo el ${nombreMin} público usa el diseño de ejemplo; puedes verlo y compartirlo desde Ajustes → ${nombreMin} → Catálogo público.`
                            : `Esta opción de diseño del ${nombreMin} público solo está disponible en modo nube. En modo offline puedes publicar tu ${nombreMin} desde Publicar en línea.`}
                    </p>
                </div>
            </AjustesPagina>
        )
    }

    if (config.errorCatalogo) {
        return (
            <AjustesPagina titulo={titulo} descripcion={descripcion}>
                <div className="ajustes-seccion" style={{ alignItems: "center", textAlign: "center", marginBottom: 0 }}>
                    <Icon name="Lock" size={30} color="var(--text-muted)" />
                    <p style={{ margin: 0, fontWeight: 800, color: "var(--text-main)" }}>
                        No se pudo cargar la configuración del {nombreMin}
                    </p>
                    <p className="ajustes-ayuda">{config.errorCatalogo}</p>
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={config.reintentarCatalogo}
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.82rem", padding: "9px 16px" }}
                    >
                        <Icon name="RefreshCw" size={15} color="var(--on-primary)" /> Reintentar
                    </button>
                </div>
            </AjustesPagina>
        )
    }

    // Mientras la config no llegue (o el efecto de carga aún no arranca),
    // mostramos loader en vez de secciones vacías.
    if (config.cargandoCatalogo || !config.catalogoConfig) {
        return (
            <AjustesPagina titulo={titulo} descripcion={descripcion}>
                <div className="ajustes-seccion">
                    <CargandoBloque
                        mensaje={`Cargando configuración del ${nombreMin}…`}
                        detalle="Trayendo tema, plantilla y secciones."
                        tamano="md"
                    />
                </div>
            </AjustesPagina>
        )
    }

    return (
        <AjustesPagina titulo={titulo} descripcion={descripcion}>
            {render(config)}
        </AjustesPagina>
    )
}
