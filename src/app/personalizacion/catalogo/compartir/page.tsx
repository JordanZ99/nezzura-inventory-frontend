"use client"
// ==============================================================================
// src/app/personalizacion/catalogo/compartir/page.tsx
// Ajustes → Catálogo → Publicar y compartir:
//   - Nube: switch activo/inactivo + enlace, QR, compartir y abrir.
//   - Demo: enlace fijo al catálogo público de ejemplo (/catalogo/demo) con QR.
//   - Local (offline): publicar el delta del catálogo local a la nube.
// ==============================================================================

import AjustesPagina from "@/components/ajustes/AjustesPagina"
import { CargandoBloque } from "@/components/ui/Loader"
import Icon from "@/components/ui/Icon"
import { CardCompartir } from "@/components/personalizacion/CardCompartir"
import { CardCompartirDemo } from "@/components/personalizacion/CardCompartirDemo"
import { CardPublicarCatalogo } from "@/components/personalizacion/CardPublicarCatalogo"
import { SeccionEstado } from "@/components/personalizacion/SeccionEstado"
import { propsSeccion } from "@/components/personalizacion/CatalogoAjustesPagina"
import { useCatalogoAjustes } from "@/components/personalizacion/CatalogoAjustesContext"
import { useModoApp } from "@/hooks/useModoApp"
import { useTenant } from "@/contexts/TenantContext"
import { nombreCatalogoMin } from "@/lib/nombre-catalogo"

export default function CompartirCatalogoAjustesPage() {
    const { cargando: cargandoModo, modoLocal, esDemo } = useModoApp()
    const { tenant } = useTenant()
    const config = useCatalogoAjustes()
    const nombreMin = nombreCatalogoMin(tenant?.giro)
    const titulo = "Publicar y compartir"

    if (cargandoModo) {
        return (
            <AjustesPagina titulo={titulo} descripcion={`Estado, enlace y código QR de tu ${nombreMin} público.`}>
                <div className="ajustes-seccion">
                    <CargandoBloque mensaje="Cargando…" tamano="md" />
                </div>
            </AjustesPagina>
        )
    }

    if (modoLocal) {
        if (esDemo) {
            return (
                <AjustesPagina
                    titulo={titulo}
                    descripcion={`Comparte el ${nombreMin} público de ejemplo con un enlace y su código QR.`}
                >
                    <CardCompartirDemo />
                </AjustesPagina>
            )
        }
        return (
            <AjustesPagina
                titulo={titulo}
                descripcion={`Publica los cambios de tu ${nombreMin} local en la nube para compartirlo con un enlace.`}
            >
                <CardPublicarCatalogo />
            </AjustesPagina>
        )
    }

    if (config.errorCatalogo) {
        return (
            <AjustesPagina titulo={titulo} descripcion={`Estado, enlace y código QR de tu ${nombreMin} público.`}>
                <div className="ajustes-seccion" style={{ alignItems: "center", textAlign: "center", marginBottom: 0 }}>
                    <Icon name="Lock" size={30} color="var(--text-secondary)" />
                    <p style={{ margin: 0, fontWeight: 800, color: "var(--text-primary)" }}>
                        No se pudo cargar la configuración del {nombreMin}
                    </p>
                    <p className="ajustes-ayuda">{config.errorCatalogo}</p>
                    <button
                        type="button"
                        className="btn-primary"
                        onClick={config.reintentarCatalogo}
                        style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.82rem", padding: "9px 16px" }}
                    >
                        <Icon name="RefreshCw" size={15} color="var(--text-on-brand)" /> Reintentar
                    </button>
                </div>
            </AjustesPagina>
        )
    }

    if (!config.catalogoConfig) {
        return (
            <AjustesPagina titulo={titulo} descripcion={`Estado, enlace y código QR de tu ${nombreMin} público.`}>
                <div className="ajustes-seccion">
                    <CargandoBloque mensaje={`Cargando configuración del ${nombreMin}…`} tamano="md" />
                </div>
            </AjustesPagina>
        )
    }

    return (
        <AjustesPagina
            titulo={titulo}
            descripcion={`Activa tu ${nombreMin} público, comparte su enlace y descarga su código QR.`}
        >
            <div className="ajustes-seccion">
                <SeccionEstado {...propsSeccion(config)} />
            </div>
            <CardCompartir
                catalogoConfig={config.catalogoConfig}
                CATALOGO_LINK={config.CATALOGO_LINK}
                qrCanvasRef={config.qrCanvasRef}
                qrDescargado={config.qrDescargado}
                descargarQR={config.descargarQR}
                compartirLink={config.compartirLink}
                linkCopiado={config.linkCopiado}
                copiarLink={config.copiarLink}
                cambiarSlug={config.cambiarSlug}
            />
        </AjustesPagina>
    )
}
