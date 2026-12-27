"use client"
// ==============================================================================
// src/app/personalizacion/catalogo/compartir/page.tsx
// Ajustes → Catálogo → Publicar y compartir:
//   - Nube: switch activo/inactivo + enlace, QR, compartir y abrir.
//   - Local: publicar el delta del catálogo a la nube (si no es demo) o
//     imprimirlo en PDF (si es demo).
// ==============================================================================

import Link from "next/link"
import AjustesPagina from "@/components/ajustes/AjustesPagina"
import { CargandoBloque } from "@/components/ui/Loader"
import Icon from "@/components/ui/Icon"
import { CardCompartir } from "@/components/personalizacion/CardCompartir"
import { CardPublicarCatalogo } from "@/components/personalizacion/CardPublicarCatalogo"
import { SeccionEstado } from "@/components/personalizacion/SeccionEstado"
import { propsSeccion } from "@/components/personalizacion/CatalogoAjustesPagina"
import { useCatalogoAjustes } from "@/components/personalizacion/CatalogoAjustesContext"
import { useModoApp } from "@/hooks/useModoApp"
import { useTenant } from "@/contexts/TenantContext"
import { nombreCatalogo, nombreCatalogoMin } from "@/lib/nombre-catalogo"

export default function CompartirCatalogoAjustesPage() {
    const { cargando: cargandoModo, modoLocal, esDemo } = useModoApp()
    const { tenant } = useTenant()
    const config = useCatalogoAjustes()
    const Nombre = nombreCatalogo(tenant?.giro)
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
        return (
            <AjustesPagina
                titulo={titulo}
                descripcion={esDemo
                    ? `En la demo el ${nombreMin} no se publica en línea; puedes usar el ${nombreMin} imprimible.`
                    : `Publica los cambios de tu ${nombreMin} local en la nube para compartirlo con un enlace.`}
            >
                {!esDemo && <CardPublicarCatalogo />}
                <div className="ajustes-seccion" style={{ marginBottom: 0 }}>
                    <h2 className="ajustes-seccion-titulo">¿Prefieres papel?</h2>
                    <p className="ajustes-ayuda">
                        Genera tu {nombreMin} imprimible con fotos, precios y categorías visibles, sin necesitar internet.
                    </p>
                    <Link
                        href="/catalogo/impresion"
                        className="btn-primary"
                        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, textDecoration: "none" }}
                    >
                        <Icon name="Printer" size={16} color="var(--on-primary)" /> Abrir {nombreMin} imprimible
                    </Link>
                </div>
            </AjustesPagina>
        )
    }

    if (config.errorCatalogo) {
        return (
            <AjustesPagina titulo={titulo} descripcion={`Estado, enlace y código QR de tu ${nombreMin} público.`}>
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
