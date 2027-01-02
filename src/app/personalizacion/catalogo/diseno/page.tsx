"use client"
// ==============================================================================
// src/app/personalizacion/catalogo/diseno/page.tsx
// Ajustes → Catálogo → Diseño: plantilla, paleta del catálogo, tipografía,
// portada/hero, banners y fondo. Los banners conservan su recorte y subida con
// limpieza de la imagen anterior (useBanners).
// ==============================================================================

import CatalogoAjustesPagina, {
    propsSeccion,
    type ConfigCatalogoHook,
} from "@/components/personalizacion/CatalogoAjustesPagina"
import { SeccionPlantilla } from "@/components/personalizacion/SeccionPlantilla"
import { SeccionEditorial } from "@/components/personalizacion/SeccionEditorial"
import { SeccionApariencia } from "@/components/personalizacion/SeccionApariencia"
import ImageCropperModal from "@/components/ui/ImageCropperModal"
import { useBanners, RELACION_CROP } from "@/hooks/useBanners"
import { useTenant } from "@/contexts/TenantContext"

function DisenoContenido({ config }: { config: ConfigCatalogoHook }) {
    const { tenant } = useTenant()
    const banners = useBanners({
        tenant,
        catalogoConfig: config.catalogoConfig,
        setCatalogoConfig: config.setCatalogoConfig,
        ejecutarGuardado: config.ejecutarGuardado,
    })
    const seccion = propsSeccion(config)

    return (
        <>
            <div className="ajustes-seccion">
                <SeccionPlantilla {...seccion} categoriasCatalogo={config.categoriasCatalogo} />
            </div>

            {config.catalogoConfig?.template === "editorial" && (
                <div className="ajustes-seccion">
                    <SeccionEditorial
                        {...seccion}
                        sobreInputRef={banners.sobreInputRef}
                        subiendoSobre={banners.subiendoSobre}
                        handleBannerFile={banners.handleBannerFile}
                        quitarBanner={banners.quitarBanner}
                    />
                </div>
            )}

            <div className="ajustes-seccion">
                <SeccionApariencia
                    {...seccion}
                    bannerInputRef={banners.bannerInputRef}
                    bannerMovilInputRef={banners.bannerMovilInputRef}
                    fondoInputRef={banners.fondoInputRef}
                    heroInputRef={banners.heroInputRef}
                    heroMovilInputRef={banners.heroMovilInputRef}
                    portadaLogoInputRef={banners.portadaLogoInputRef}
                    subiendoBanner={banners.subiendoBanner}
                    subiendoBannerMovil={banners.subiendoBannerMovil}
                    subiendoFondo={banners.subiendoFondo}
                    subiendoHero={banners.subiendoHero}
                    subiendoHeroMovil={banners.subiendoHeroMovil}
                    subiendoPortadaLogo={banners.subiendoPortadaLogo}
                    handleBannerFile={banners.handleBannerFile}
                    quitarBanner={banners.quitarBanner}
                />
            </div>

            {banners.bannerCrop && (
                <ImageCropperModal
                    imageUrl={banners.bannerCrop.url}
                    aspectRatio={RELACION_CROP[banners.bannerCrop.target].ratio}
                    dimensionLabel={RELACION_CROP[banners.bannerCrop.target].etiqueta}
                    onCropComplete={banners.handleBannerCropComplete}
                    onCancel={banners.cancelarCrop}
                />
            )}
        </>
    )
}

export default function DisenoCatalogoAjustesPage() {
    return (
        <CatalogoAjustesPagina
            titulo="Diseño del catálogo"
            descripcion="Cómo se ve tu catálogo público: plantilla, paleta, tipografía, portada, banners y fondo."
            render={config => <DisenoContenido config={config} />}
        />
    )
}
