// ==============================================================================
// src/lib/local/demo/catalogo-editable.ts
// Config del catálogo de la demo en el formato editable que consumen las
// pantallas de Ajustes → Catálogo (Diseño, Contenido, Secciones...).
//
// Toma los defaults reales del catálogo demo (coffe-brown, grilla clásica,
// Fraunces, textos de Tostadora Cumbre) y encima los cambios guardados por el
// usuario en `perfil.catalogo_config`. Así el editor muestra lo que de verdad
// se pinta en /catalogo/demo.
// ==============================================================================

import type { CatalogoConfig } from "@/types"
import type { PerfilLocal } from "../db"
import {
    EDITORIAL_SOBRE_DEMO,
    SUBTITULO_CATALOGO_DEMO,
    TEMA_CATALOGO_DEMO,
    TITULO_EDITORIAL_DEMO,
} from "./constantes"

export function configCatalogoDemoEditable(
    perfil: Pick<PerfilLocal, "empresa" | "logo" | "telefono" | "correo" | "instagram" | "facebook" | "tiktok" | "maps" | "controlar_inventario">,
    guardado: Record<string, unknown>,
): CatalogoConfig {
    const base = {
        id: 1,
        slug: "demo",
        activo: false,
        tema: TEMA_CATALOGO_DEMO,
        template: "editorial",
        titulo: TITULO_EDITORIAL_DEMO,
        subtitulo: SUBTITULO_CATALOGO_DEMO,
        frase_hero: TITULO_EDITORIAL_DEMO,
        editorial_titulo_catalogo: "La cosecha",
        editorial_guia: {},
        editorial_sobre: { ...EDITORIAL_SOBRE_DEMO },
        fuente: "fraunces",
        mostrar_precios: true,
        mostrar_stock: true,
        mostrar_categorias: true,
        agrupar_por_categoria: null,
        columnas_movil: 2,
        permitir_descarga: false,
        ocultar_agotados: true,
        controlar_inventario: perfil.controlar_inventario !== false,
        relacion_imagen: "1:1",
        hero_estilo: "gradiente",
        banner_url: "",
        banner_url_movil: "",
        banner_texto_color: "#ffffff",
        banner_mostrar_texto: true,
        banner_mostrar_logo: true,
        banner_mostrar_redes: true,
        anuncio_texto: "Envíos gratis desde $500 · Tostado artesanal",
        fondo_url: "",
        fondo_modo: "cover",
        fondo_opacidad: 100,
        fondo_color: "",
        hero_url: "",
        hero_url_movil: "",
        hero_color: "",
        hero_opacidad: 40,
        hero_layout: {},
        canasta_activada: true,
        canasta_destino: "whatsapp",
        canasta_mensaje: "",
        seccion_destacada: "",
        mensaje_cierre: "",
        portada_logo_url: "",
        logo: perfil.logo || "",
        empresa: perfil.empresa || "",
        telefono: perfil.telefono || "",
        correo: perfil.correo || "",
        instagram: perfil.instagram || "",
        facebook: perfil.facebook || "",
        tiktok: perfil.tiktok || "",
        maps: perfil.maps || "",
        ...guardado,
    }
    return base as unknown as CatalogoConfig
}
