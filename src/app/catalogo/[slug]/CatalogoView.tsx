"use client"
// ==============================================================================
// src/app/catalogo/[slug]/CatalogoView.tsx
// Catálogo público de productos — vista para clientes (Client Component).
//
// Esta página NO es parte del gestor. Es una vista pública, elegante y
// minimalista que cualquier persona puede ver mediante un link o QR.
// No requiere autenticación. No carga el contexto de auth, ni Antigravity,
// ni el sidebar, ni los temas del gestor.
//
// El diseño usa los mismos temas del gestor A TRAVÉS de sus variables CSS:
// el tema del tenant se aplica como atributo data-theme en <html> y todos los
// colores se leen de var(--...) definidas en globals.css. Editar un tema del
// gestor (globals.css) actualiza el catálogo público automáticamente.
//
// Sistema de templates: el backend devuelve config.template y la página
// renderiza el componente correspondiente (grid-clasico, grid-card, menu, etc.)
// ==============================================================================

import { useState, useEffect, useCallback, useMemo, useRef, Fragment } from "react"
import { fetchCatalogoPublico, fetchTraduccionCatalogo } from "@/lib/api"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import { FUENTES_CATALOGO as FUENTES_HERO, resolverTipografia } from "@/lib/catalogo-fuentes"
import { normalizarTema } from "@/lib/temas"
import Icon from "@/components/ui/Icon"
import SlidingPills from "@/components/ui/SlidingPills"
import CatalogoGridClasico from "@/components/CatalogoGridClasico"
import CatalogoGridCard from "@/components/CatalogoGridCard"
import CatalogoMenu from "@/components/CatalogoMenu"
import CatalogoEditorial from "@/components/CatalogoEditorial"
import CatalogoVitrina from "@/components/CatalogoVitrina"
import CatalogoCarta from "@/components/CatalogoCarta"
import CatalogoComic from "@/components/CatalogoComic"
import { obtenerPersonalizado } from "@/components/catalogo/personalizados"
import CatalogoModalProducto from "@/components/CatalogoModalProducto"
import CatalogoCanasta from "@/components/CatalogoCanasta"
import BotonIdiomas from "@/components/catalogo/BotonIdiomas"
import PantallaCargaCatalogo from "@/components/catalogo/PantallaCargaCatalogo"
import SelectorIdiomaCatalogo from "@/components/catalogo/SelectorIdiomaCatalogo"
import { CanastaCatalogoProvider, useCanasta } from "@/hooks/useCanastaCatalogo"
import { useCierreConAtras } from "@/hooks/useCierreConAtras"
import { useCargaCatalogo } from "@/hooks/useCargaCatalogo"
import {
    guardarPreferenciaIdioma,
    idiomaValidoEn,
    leerPreferenciaIdiomaLocal,
} from "@/lib/catalogo-idioma"
import { ProveedorIdiomaCatalogo, useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"
import {
    aplicarTraduccionCatalogo,
    idiomasVisibles,
    normalizarIdiomaCatalogo,
    tCatalogo,
    type ClaveTextoCatalogo,
    type IdiomaCatalogo,
} from "@/lib/i18n/catalogo"
import { construirSeccionesCatalogo, ordenarDisponiblesPrimero } from "@/lib/catalogo-utils"
import { esGiroRestaurante, tituloCatalogo } from "@/lib/nombre-catalogo"
import type {
    CatalogoPlantillaProps,
    ContactoNegocio,
    PaletaTema,
    ProductoPublico,
    RespuestaCatalogo,
    RespuestaTraduccionCatalogo,
    TraduccionCatalogo,
} from "@/types"

// ── Paleta ligada a las variables CSS de globals.css ──
// Cada propiedad es una referencia var(--...): el valor real lo decide el
// tema activo ([data-theme] en <html>, aplicado según config.tema más abajo).
// Así el catálogo y el gestor comparten la MISMA fuente de verdad (globals.css).

const TEMA_VARIABLES: PaletaTema = {
    bg: "var(--surface-page)",
    bgCard: "var(--surface-card)",
    text: "var(--text-primary)",
    textMuted: "var(--text-secondary)",
    primary: "var(--text-accent)",
    primaryDark: "var(--text-brand)",
    border: "var(--border-default)",
    gradient: "var(--gradient-1)",
}

/**
 * Capa decorativa del FONDO con imagen (migración 045) + FADE-IN suave.
 *
 * Predecarga la URL antes de pintarla: la capa arranca en opacidad 0 y, cuando
 * el navegador tiene los bits completos (Image.decode()), transiciona al nivel
 * de opacidad elegido por el tenant. Así el fondo "aparece" en vez de saltar
 * — siempre queda el color por debajo (background del contenedor raíz) y si la
 * imagen falla simplemente no aparece: nadie percibe un error.
 *
 * zIndex -1 pinta ARRIBA del color de fondo del contenedor y DEBAJO de todo el
 * contenido (cabecera, tarjetas, pie). Textura → capa desplazable con el scroll
 * (el patrón fluye con la página); foto 'cover' → fija al viewport sin estirarse
 * por toda la altura del catálogo. pointer-events none: es decorativa.
 */
function CapaFondoCatalogo({ url, textura, opacidad }: { url: string; textura: boolean; opacidad: number }) {
    const [lista, setLista] = useState(false)
    useEffect(() => {
        setLista(false)
        if (!url) return
        let activo = true
        const img = new Image()
        img.src = url
        if (typeof img.decode === "function") {
            img.decode().then(() => { if (activo) setLista(true) }).catch(() => { /* falló la carga: el color queda en paz */ })
        } else {
            img.onload = () => { if (activo) setLista(true) }
        }
        return () => { activo = false }
    }, [url])
    if (!url) return null
    return (
        <div aria-hidden="true" style={{
            position: textura ? "absolute" : "fixed",
            inset: 0,
            zIndex: -1,
            pointerEvents: "none",
            backgroundImage: `url(${url})`,
            backgroundRepeat: textura ? "repeat" : "no-repeat",
            backgroundSize: textura ? "auto" : "cover",
            backgroundPosition: "center",
            opacity: lista ? opacidad : 0,
            transition: "opacity 1s ease",
        }} />
    )
}

// ── Mapa de templates ──
// Asocia cada nombre de template con su componente React.
// Si el backend devuelve un template no registrado, usa grid-clasico como fallback.
const TEMPLATES: Record<string, React.FC<CatalogoPlantillaProps>> = {
    // Legados (siguen renderizando para los tenants que ya los tenían)
    "grid-clasico": CatalogoGridClasico,
    "grid-card": CatalogoGridCard,
    "menu": CatalogoMenu,
    "menu-fotos": CatalogoMenu,
}

/** Plantillas full-page: pintan su propio nav, hero, catálogo y footer. */
const PLANTILLAS_FULL_PAGE: Record<string, React.FC<React.ComponentProps<typeof CatalogoEditorial>>> = {
    editorial: CatalogoEditorial,
    vitrina: CatalogoVitrina,
    carta: CatalogoCarta,
    comic: CatalogoComic,
    // Alias de snapshots locales previos al renombre (mig 119)
    bazar: CatalogoComic,
}

/**
 * Sombra del texto sobre el banner (modo imagen).
 * Si el color elegido es claro → sombra oscura (legibilidad sobre fotos claras);
 * si es oscuro → sombra clara y sutil (no ensucia las fotos oscuras).
 */
function sombraTexto(hex?: string): string {
    if (!hex) return "0 2px 12px rgba(0,0,0,0.4)"
    const c = hex.replace("#", "")
    if (c.length < 6) return "0 2px 12px rgba(0,0,0,0.4)"
    const r = parseInt(c.slice(0, 2), 16)
    const g = parseInt(c.slice(2, 4), 16)
    const b = parseInt(c.slice(4, 6), 16)
    const luminancia = (r * 299 + g * 587 + b * 114) / 1000
    return luminancia > 150 ? "0 2px 12px rgba(0,0,0,0.35)" : "0 1px 6px rgba(255,255,255,0.45)"
}

/**
 * Rango de páginas visible con truncado inteligente (…).
 * Siempre incluye la primera y la última página.
 */
function rangoPaginas(actual: number, total: number): (number | "…")[] {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
    const rango: (number | "…")[] = [1]
    if (actual > 3) rango.push("…")
    const desde = Math.max(2, actual - 1)
    const hasta = Math.min(total - 1, actual + 1)
    for (let p = desde; p <= hasta; p++) rango.push(p)
    if (actual < total - 2) rango.push("…")
    rango.push(total)
    return rango
}

/**
 * Íconos de marcas (lucide-react ya no incluye Instagram/Facebook): SVG inline
 * estándar, aceptan color para heredar el tema del footer.
 */
function IconoRedSocial({ red, size = 19, color }: { red: "instagram" | "facebook" | "tiktok" | "whatsapp"; size?: number; color: string }) {
    if (red === "instagram") {
        return (
            <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
                <circle cx="12" cy="12" r="4.2" />
                <circle cx="17.4" cy="6.6" r="1.1" fill={color} stroke="none" />
            </svg>
        )
    }
    if (red === "tiktok") {
        return (
            <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
                <path d="M12.53.02C13.84 0 15.14.01 16.44 0c.09 1.9.73 3.77 1.98 5.19a7.8 7.8 0 0 0 4.55 2.4v3.92a11.86 11.86 0 0 1-5.2-1.2 6.83 6.83 0 0 1-2.47-1.67v9.76c0 3.02-2.03 5.7-4.95 6.6-2.92.9-6.12-.12-7.94-2.57A8.84 8.84 0 0 1 .5 9.79a8.7 8.7 0 0 1 9.28-4.72v3.95a5.6 5.6 0 0 0-4.26.62 4.94 4.94 0 0 0-.86 7.5 4.9 4.9 0 0 0 6.9.3c.98-.93 1.46-2.27 1.46-3.61L12.53.02z" />
            </svg>
        )
    }
    if (red === "whatsapp") {
        return (
            <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.297-.497.1-.198.05-.371-.025-.52-.074-.149-.668-1.612-.916-2.207-.24-.595-.482-.51-.669-.51-.173 0-.371-.025-.57-.025-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.999-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
            </svg>
        )
    }
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
    )
}

/**
 * Fila de iconos de redes sociales del negocio (migración 059).
 * - modo 'esquina': chips flotantes en la esquina inferior derecha del
 *   banner (modo imagen) — zona secundaria, no compite con el título central.
 * - modo 'flujo': fila centrada bajo el contenido del header (modo gradiente).
 * ESTILO idéntico a la barra de anuncios: disco sólido en el COLOR DEL TEMA
 * (accent = var(--accent-fill), el mismo fondo del anuncio) y glifo en el
 * color de su texto (var(--text-on-brand)) para contrasear en CUALQUIER tema
 * (dark/light). Solo dibuja redes con URL real (heroRedesVisibles ya filtra
 * las vacías); hover scale como el hero.
 */
function RedesBanner({
    redes, esMovil, modo, accent,
}: {
    redes: { red: "instagram" | "facebook" | "tiktok" | "whatsapp"; url: string }[]
    esMovil: boolean
    modo: "esquina" | "flujo"
    accent: string
}) {
    if (redes.length === 0) return null
    const disco = esMovil ? 28 : 34
    const baseFondo = accent
    // Hover: el disco se aclara un toque (mezcla con blanco) para dar vida al
    // acento; el glifo NO cambia — el contraste on-primary queda intacto.
    const hoverFondo = `color-mix(in srgb, ${accent} 82%, white)`
    return (
        <div style={{
            ...(modo === "esquina"
                ? { position: "absolute" as const, right: esMovil ? 12 : 16, bottom: esMovil ? 10 : 14 }
                : { justifyContent: "center" as const, marginTop: 18 }),
            display: "flex", gap: esMovil ? 8 : 10, zIndex: 2,
        }}>
            {redes.map(r => (
                <a
                    key={r.red}
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={r.red}
                    title={r.red}
                    style={{
                        width: disco, height: disco, borderRadius: "50%",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        background: baseFondo,
                        backdropFilter: "blur(6px)",
                        transition: "transform 0.15s, background 0.15s",
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = hoverFondo; e.currentTarget.style.transform = "scale(1.1)" }}
                    onMouseLeave={e => { e.currentTarget.style.background = baseFondo; e.currentTarget.style.transform = "none" }}
                >
                    <IconoRedSocial red={r.red} size={esMovil ? 13 : 16} color="var(--text-on-accent)" />
                </a>
            ))}
        </div>
    )
}

/**
 * Links del footer de contacto (migración 043).
 * Acepta que el dueño escriba @usuario, nombre, plus code o link completo:
 * - Redes: si trae http lo usamos tal cual; si no, construimos el perfil.
 * - Teléfono: se normaliza a dígitos para wa.me (WhatsApp).
 * - Maps: si trae http va directo; si no, búsqueda de Google Maps con el
 *   plus code + nombre del negocio.
 */
function construirLinksContacto(c: ContactoNegocio) {
    const esHttp = (v: string) => /^https?:\/\//i.test(v)
    const limpiarArroba = (v: string) => v.replace(/^@/, "").trim()

    const whatsapp = (() => {
        const digits = (c.telefono || "").replace(/[^\d]/g, "")
        return digits.length >= 8 ? `https://wa.me/${digits}` : ""
    })()

    const instagram = c.instagram
        ? (esHttp(c.instagram) ? c.instagram : `https://instagram.com/${limpiarArroba(c.instagram)}`)
        : ""
    const facebook = c.facebook
        ? (esHttp(c.facebook) ? c.facebook : `https://facebook.com/${c.facebook.replace(/^\/+/, "").trim()}`)
        : ""
    const tiktok = c.tiktok
        ? (esHttp(c.tiktok) ? c.tiktok : `https://tiktok.com/@${c.tiktok.replace(/^@/, "").trim()}`)
        : ""
    const web = c.sitio_web
        ? (esHttp(c.sitio_web) ? c.sitio_web : `https://${c.sitio_web.trim()}`)
        : ""
    const maps = c.maps
        ? (esHttp(c.maps) ? c.maps : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.maps)}`)
        : ""
    const correo = c.correo ? `mailto:${c.correo.trim()}` : ""

    return { whatsapp, instagram, facebook, tiktok, web, maps, correo }
}

// ── FAB + drawer de la canasta (migración 083) ──
// Vive DENTRO del CanastaCatalogoProvider: lee el conteo para el badge y
// monta el drawer al abrirse. El botón flotante se ve siempre que la canasta
// esté activada (para descubrirla); el badge de items solo aparece con canasta llena.
function FlotadorCanasta({ titulo, contacto, destino, mensaje, productos, giro }: {
    titulo: string
    contacto: { telefono: string; instagram: string }
    destino: string
    mensaje: string
    productos: ProductoPublico[]
    giro?: string
}) {
    const { totalItems, abierta, setAbierta } = useCanasta()
    const { t } = useCatalogoI18n()
    // El botón "atrás" del teléfono cierra el drawer antes de abandonar el menú.
    const cerrarCanasta = useCallback(() => setAbierta(false), [setAbierta])
    useCierreConAtras(abierta, cerrarCanasta)
    // Mapa producto → sus variaciones disponibles (data pública viva): el
    // drawer lo usa para dejar al cliente CAMBIAR la variación de cada línea.
    const variacionesPorProducto: Record<string, { id: number; nombre: string; precio: number; stock?: number }[]> = {}
    productos.forEach(p => { if ((p.variaciones || []).length > 0) variacionesPorProducto[p.producto] = p.variaciones! })
    return (
        <>
            <button
                onClick={() => setAbierta(true)}
                aria-label={t("canasta.abrir")}
                style={{
                    position: "fixed", bottom: 20, right: 20, zIndex: 9000,
                    width: 56, height: 56, borderRadius: "50%",
                    border: "none", cursor: "pointer",
                    /* --primary-mid: la variable --primary NO existe en ningún
                       tema; la declaración se invalidaba y el botón quedaba con
                       el gris del navegador → icono blanco sobre blanco sobre
                       fondo crema = invisible */
                    background: "var(--accent-fill)",
                    color: "var(--text-on-brand)",
                    boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                }}
            >
                <Icon name="ShoppingBasket" size={26} />
                {totalItems > 0 && (
                    <span style={{
                        position: "absolute", top: -4, right: -4,
                        minWidth: 20, height: 20, borderRadius: 10,
                        background: "#ef4444", color: "#fff",
                        fontSize: "0.66rem", fontWeight: 800,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        padding: "0 5px", border: "2px solid var(--surface-card)",
                    }}>
                        {totalItems > 99 ? "99+" : totalItems}
                    </span>
                )}
            </button>
            {abierta && (
                <CatalogoCanasta
                    titulo={titulo}
                    contacto={contacto}
                    destino={destino}
                    mensaje={mensaje}
                    variacionesPorProducto={variacionesPorProducto}
                    giro={giro}
                    onClose={cerrarCanasta}
                />
            )}
        </>
    )
}

// Drawer de canasta para las plantillas full-page (que dibujan su propio botón
// de pedido dentro del nav en vez del FAB). Vive dentro del provider.
function CajonCanasta({ titulo, contacto, destino, mensaje, productos, giro }: {
    titulo: string
    contacto: { telefono: string; instagram: string }
    destino: string
    mensaje: string
    productos: ProductoPublico[]
    giro?: string
}) {
    const { abierta, setAbierta } = useCanasta()
    const cerrarCanasta = useCallback(() => setAbierta(false), [setAbierta])
    useCierreConAtras(abierta, cerrarCanasta)
    if (!abierta) return null
    const variacionesPorProducto: Record<string, { id: number; nombre: string; precio: number; stock?: number }[]> = {}
    productos.forEach(p => { if ((p.variaciones || []).length > 0) variacionesPorProducto[p.producto] = p.variaciones! })
    return (
        <CatalogoCanasta
            titulo={titulo}
            contacto={contacto}
            destino={destino}
            mensaje={mensaje}
            variacionesPorProducto={variacionesPorProducto}
            giro={giro}
            onClose={cerrarCanasta}
        />
    )
}

export default function CatalogoView({
    slug,
    giro,
    datosIniciales,
    idiomaInicial,
    selectorIdiomaInicial = false,
}: {
    slug: string
    giro?: string
    /** Catálogo ya resuelto por el Server Component; evita un fetch extra en el cliente. */
    datosIniciales?: RespuestaCatalogo | null
    /** Idioma guardado en cookie (null = no hay preferencia válida todavía). */
    idiomaInicial?: IdiomaCatalogo | null
    /** true si en el HTML inicial ya debe mostrarse el selector de idioma. */
    selectorIdiomaInicial?: boolean
}) {
    const esRestaurante = esGiroRestaurante(giro)
    const [datosBase, setDatosBase] = useState<RespuestaCatalogo | null>(datosIniciales ?? null)
    const [error, setError] = useState<string | null>(null)
    // Idioma de la interfaz (es base; en se carga del JSON de traducciones).
    const [idioma, setIdioma] = useState<IdiomaCatalogo>(idiomaInicial ?? "es")
    const [traduccion, setTraduccion] = useState<TraduccionCatalogo | null>(null)
    const [cargandoIdioma, setCargandoIdioma] = useState(false)
    const [idiomaRestaurado, setIdiomaRestaurado] = useState(!selectorIdiomaInicial)
    const [mostrarSelectorIdioma, setMostrarSelectorIdioma] = useState(selectorIdiomaInicial)
    const idiomaInicializado = useRef<string | null>(null)
    const contenedorRef = useRef<HTMLDivElement>(null)
    const [busqueda, setBusqueda] = useState("")
    const [catFiltro, setCatFiltro] = useState("Todas")
    const ITEMS_POR_PAGINA = 24
    const [paginaActual, setPaginaActual] = useState(1)
    const [productoActivo, setProductoActivo] = useState<ProductoPublico | null>(null)
    // Identidad estable para evitar que el efecto del modal (scroll-lock + Escape) se re-ejecute en cada render
    const cerrarProducto = useCallback(() => setProductoActivo(null), [])
    // Enlaza la ficha/foto del producto con el historial: "atrás" la cierra y
    // mantiene al visitante en el menú público (no abandona la página).
    useCierreConAtras(productoActivo !== null, cerrarProducto)
    // Detecta móvil (<=899px) para usar la paginación compacta (Anterior/Página/Siguiente)
    const [esMovil, setEsMovil] = useState<boolean>(() =>
        typeof window !== "undefined" && window.matchMedia("(max-width: 899px)").matches)

    // ── Idioma y traducciones (migración 104) ──
    // Los textos fijos salen del diccionario; el contenido del negocio se
    // descarga bajo demanda y se superpone a datosBase sin mutar la respuesta.
    const idiomasDisponibles = useMemo(() => idiomasVisibles(datosBase?.idiomas), [datosBase])
    const datos = useMemo(() => {
        if (!datosBase) return null
        const base = aplicarTraduccionCatalogo(datosBase, idioma === "es" ? null : traduccion)
        // Modo sin inventario (migración 109): el menú público no muestra
        // agotados ni existencias; todo se considera disponible. Se normaliza
        // aquí (fuente única) para todas las plantillas, modal y canasta.
        if (base.config.controlar_inventario !== false) return base
        return {
            ...base,
            config: { ...base.config, mostrar_stock: false, ocultar_agotados: false },
            productos: base.productos.map(p => ({
                ...p,
                stock_total: 1,
                variaciones: (p.variaciones || []).map(v => {
                    const { stock: _stock, ...sinStock } = v
                    return sinStock
                }),
                precios: (p.precios || []).map(x => ({ ...x, stock: 1 })),
            })),
        }
    }, [datosBase, traduccion, idioma])
    const t = useCallback(
        (clave: ClaveTextoCatalogo, vars?: Record<string, string | number>) => tCatalogo(idioma, clave, vars),
        [idioma],
    )
    const tCategoria = useCallback(
        (cat: string) => {
            if (cat === "Otros") return t("comun.otros")
            const tr = traduccion?.categorias?.[cat]
            return tr?.nombre || tr?.titulo || datos?.categorias_meta?.[cat]?.titulo || cat
        },
        [traduccion, datos, t],
    )
    const nombre = esRestaurante ? t("view.nombre_menu") : t("view.nombre_catalogo")
    const nombreMin = esRestaurante ? t("view.nombre_min_menu") : t("view.nombre_min_catalogo")

    const aplicarIdioma = useCallback((codigo: string, guardar: boolean): boolean => {
        const normalizado = normalizarIdiomaCatalogo(codigo)
        if (!idiomasDisponibles.some(i => i.codigo === normalizado)) return false
        setIdioma(normalizado)
        if (guardar) guardarPreferenciaIdioma(slug, normalizado)
        return true
    }, [idiomasDisponibles, slug])

    /** Cambio posterior desde el botón flotante de idiomas: actualiza la preferencia. */
    const cambiarIdioma = useCallback((codigo: string) => {
        aplicarIdioma(codigo, true)
    }, [aplicarIdioma])

    /** Elección de la primera visita en el selector de idioma. */
    const elegirIdiomaInicial = useCallback((codigo: string) => {
        if (!aplicarIdioma(codigo, true)) return
        idiomaInicializado.current = slug
        setMostrarSelectorIdioma(false)
        setIdiomaRestaurado(true)
    }, [aplicarIdioma, slug])

    // Resolver el idioma inicial una sola vez por slug:
    //   1) localStorage manda (fuente principal de la preferencia).
    //   2) Si no hay local, la cookie que envió el servidor sirve como respaldo.
    //   3) Si hay varios idiomas y ninguno válido, se muestra el selector
    //      (solo la primera vez; al elegir se guarda también español).
    useEffect(() => {
        if (!datosBase || idiomaInicializado.current === slug) return
        idiomaInicializado.current = slug
        const disponibles = idiomasVisibles(datosBase.idiomas)
        const localValido = idiomaValidoEn(disponibles, leerPreferenciaIdiomaLocal(slug))
        if (localValido) {
            if (localValido !== idioma) setIdioma(localValido)
            // Sincroniza cookie para que la próxima carga SSR ya no muestre el selector.
            guardarPreferenciaIdioma(slug, localValido)
            setMostrarSelectorIdioma(false)
            setIdiomaRestaurado(true)
            return
        }
        const servidorValido = idiomaValidoEn(disponibles, idiomaInicial)
        if (servidorValido) {
            if (servidorValido !== idioma) setIdioma(servidorValido)
            // Pasa la cookie a localStorage para futuras visitas sin SSR.
            guardarPreferenciaIdioma(slug, servidorValido)
            setMostrarSelectorIdioma(false)
            setIdiomaRestaurado(true)
            return
        }
        if (disponibles.length > 1) {
            setMostrarSelectorIdioma(true)
            setIdiomaRestaurado(false)
            return
        }
        setIdioma("es")
        setMostrarSelectorIdioma(false)
        setIdiomaRestaurado(true)
    }, [datosBase, slug, idiomaInicial, idioma])

    // Descargar el JSON de contenido cuando el idioma no es español
    useEffect(() => {
        if (idioma === "es") {
            setTraduccion(null)
            setCargandoIdioma(false)
            return
        }
        if (!datosBase) return
        let cancelado = false
        setCargandoIdioma(true)
        fetchTraduccionCatalogo<RespuestaTraduccionCatalogo>(slug, idioma)
            .then(res => {
                if (cancelado) return
                setTraduccion(res?.contenido || null)
            })
            .catch(() => {
                if (cancelado) return
                // Si la traducción no se pudo descargar, volver a español antes
                // que mostrar una interfaz mezclada. La preferencia guardada se
                // conserva para reintentar el idioma en la próxima visita.
                setTraduccion(null)
                setIdioma("es")
            })
            .finally(() => {
                if (!cancelado) setCargandoIdioma(false)
            })
        return () => { cancelado = true }
    }, [idioma, slug, datosBase])

    // Reflejar el idioma activo en <html lang> (lectores de pantalla y fuentes)
    useEffect(() => {
        document.documentElement.lang = idioma
    }, [idioma])

    const valorIdioma = useMemo(() => ({
        idioma,
        idiomas: idiomasDisponibles,
        cargandoIdioma,
        cambiarIdioma,
        t,
        tCategoria,
    }), [idioma, idiomasDisponibles, cargandoIdioma, cambiarIdioma, t, tCategoria])

    // ── Cargar datos del catálogo/menú ──
    // Si el Server Component ya entregó el catálogo completo, no se repite el
    // fetch en el cliente; el respaldo cubre cargas/errores sin datos SSR.
    useEffect(() => {
        if (datosIniciales) return
        let cancelado = false
        fetchCatalogoPublico<RespuestaCatalogo>(slug)
            .then(d => { if (!cancelado) setDatosBase(d) })
            .catch(() => { if (!cancelado) setError(esRestaurante ? "menu" : "catalogo") })
        return () => { cancelado = true }
    }, [slug, esRestaurante, datosIniciales])

    // ── Aplicar el tema del tenant al <html> ──
    // globals.css define los colores de cada tema bajo [data-theme="..."];
    // al poner el atributo con el tema del catálogo, todas las var(--...) de
    // TEMA_VARIABLES resuelven a ese tema. Al desmontar se restaura el tema
    // previo del visitante (el que dejó el script inline del layout).
    const temaPrevio = useRef<string | null>(null)
    useEffect(() => {
        if (!datosBase) return
        if (temaPrevio.current === null) {
            temaPrevio.current = document.documentElement.getAttribute("data-theme")
        }
        document.documentElement.setAttribute("data-theme", normalizarTema(datosBase.config.tema))
        return () => {
            if (temaPrevio.current !== null) {
                document.documentElement.setAttribute("data-theme", temaPrevio.current)
            }
        }
    }, [datosBase])

    // ── Tipografía (migración 044 + direcciones 2026) ──
    // `resolverTipografia` decide la pareja activa: preset `par-*`, pareja
    // curada de la plantilla full-page o la fuente legada del shell/Santa Fe.
    // Las variables CSS se aplican en el root del catálogo (inline style, sin
    // parpadeo y sin filtrar al resto de la app) y aquí solo se inyecta el CSS
    // de Google Fonts que corresponda. La portada usa Cinzel aparte.
    useEffect(() => {
        if (!datosBase) return
        const tip = resolverTipografia(datosBase.config)
        const fuentes: { id: string; css?: string }[] = [
            { id: "catalogo-fuente-css", css: tip.googleCss || undefined },
            {
                id: "catalogo-fuente-portada-css",
                css: datosBase.config.hero_estilo === "portada" ? FUENTES_HERO.cinzel?.googleCss : undefined,
            },
        ]
        for (const fuente of fuentes) {
            if (!fuente.css) continue
            let link = document.getElementById(fuente.id) as HTMLLinkElement | null
            if (!link) {
                link = document.createElement("link")
                link.id = fuente.id
                link.rel = "stylesheet"
                link.dataset.catalogoFont = "1"
                link.addEventListener("load", () => { if (link) link.dataset.catalogoFontEstado = "ok" })
                link.addEventListener("error", () => { if (link) link.dataset.catalogoFontEstado = "error" })
                document.head.appendChild(link)
            }
            link.dataset.catalogoFont = "1"
            link.href = fuente.css
        }
    }, [datosBase?.config.fuente, datosBase?.config.template, datosBase?.config.hero_estilo])

    // ── Fuentes de los ELEMENTOS del hero (mini canva, migración 049) ──
    // Cada caja de texto puede elegir su propia tipografía display: se inyecta
    // el CSS de Google Fonts de todas las usadas por los elementos.
    useEffect(() => {
        if (!datosBase) return
        const sets = [
            ...(datosBase.config.hero_layout?.elementos || []),
            ...(datosBase.config.hero_layout?.elementos_movil || []),
        ]
        const usadas = sets
            .map(e => e.fuente)
            .filter(Boolean) as string[]
        const cssUrls = Array.from(new Set(usadas))
            .map(k => FUENTES_HERO[k]?.googleCss)
            .filter(Boolean) as string[]
        if (!cssUrls.length) return
        for (const url of cssUrls) {
            const id = `hero-fuente-css-${url}`
            if (document.getElementById(id)) continue
            const link = document.createElement("link")
            link.id = id
            link.rel = "stylesheet"
            link.dataset.catalogoFont = "1"
            link.addEventListener("load", () => { link.dataset.catalogoFontEstado = "ok" })
            link.addEventListener("error", () => { link.dataset.catalogoFontEstado = "error" })
            link.href = url
            document.head.appendChild(link)
        }
    }, [datosBase?.config.hero_layout?.elementos, datosBase?.config.hero_layout?.elementos_movil])

    // ── Favicon dinámico: usa el logo del tenant ──
    useEffect(() => {
        const logoUrl = datosBase?.config?.logo
        if (!logoUrl) return

        // Buscar o crear el elemento link del favicon
        let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement
        if (!link) {
            link = document.createElement('link')
            link.rel = 'icon'
            document.head.appendChild(link)
        }
        link.href = logoUrl
    }, [datosBase?.config?.logo])

    // Reiniciar paginación cuando cambian los filtros
    useEffect(() => {
        setPaginaActual(1)
    }, [busqueda, catFiltro])

    useEffect(() => {
        const mq = window.matchMedia("(max-width: 899px)")
        setEsMovil(mq.matches)
        const handler = (e: MediaQueryListEvent) => setEsMovil(e.matches)
        mq.addEventListener("change", handler)
        return () => mq.removeEventListener("change", handler)
    }, [])

    // ── Carga real del catálogo público ──
    // El progreso avanza con hitos reales (datos, idioma/traducción, imágenes
    // visibles, fuentes y primer frame). El menú se monta debajo del overlay
    // para que, al retirarlo, ya esté pintado completo.
    const { progreso: progresoCarga, listo: menuListo } = useCargaCatalogo({
        slug,
        datosBase,
        idioma,
        idiomaRestaurado,
        traduccion,
        cargandoIdioma,
        esMovil,
        contenedorRef,
    })
    const [loaderVisible, setLoaderVisible] = useState(true)
    const [loaderSaliendo, setLoaderSaliendo] = useState(false)

    useEffect(() => {
        if (!menuListo || !loaderVisible) return
        setLoaderSaliendo(true)
        const timer = window.setTimeout(() => setLoaderVisible(false), 180)
        return () => window.clearTimeout(timer)
    }, [menuListo, loaderVisible])

    // Bloquear scroll/foco del menú mientras el overlay tapa la pantalla.
    useEffect(() => {
        const el = contenedorRef.current as (HTMLElement & { inert?: boolean }) | null
        const bloquear = loaderVisible && Boolean(datosBase)
        if (!bloquear) {
            if (el) el.inert = false
            return
        }
        const overflowPrevio = document.body.style.overflow
        document.body.style.overflow = "hidden"
        if (el) el.inert = true
        return () => {
            document.body.style.overflow = overflowPrevio
            const actual = contenedorRef.current as (HTMLElement & { inert?: boolean }) | null
            if (actual) actual.inert = false
        }
    }, [loaderVisible, datosBase, contenedorRef])

    const etiquetaCarga = esRestaurante ? t("view.cargando_menu") : t("view.cargando_catalogo")

    if (!datos) {
        if (error) {
            return (
                <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--surface-page)" }}>
                    <div style={{ textAlign: "center", maxWidth: 400, padding: 40 }}>
                        <Icon name="Store" size={48} color="var(--text-brand)" />
                        <h1 style={{ fontSize: "1.3rem", fontWeight: 800, color: "var(--text-primary)", margin: "0 0 8px" }}>{t("view.no_disponible", { nombre })}</h1>
                        <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.6 }}>
                            {t(error === "menu" ? "view.menu_no_disponible" : "view.catalogo_no_disponible")}
                        </p>
                    </div>
                </div>
            )
        }
        return <PantallaCargaCatalogo valor={progresoCarga} etiqueta={etiquetaCarga} />
    }

    // Primera visita a un catálogo multi-idioma: el selector va antes que el
    // menú y que el loader. Al elegir se guarda en localStorage/cookie y ya no
    // vuelve a preguntarse en este navegador.
    if (mostrarSelectorIdioma) {
        return (
            <SelectorIdiomaCatalogo
                idiomas={idiomasDisponibles}
                empresa={datos.config.empresa}
                titulo={tituloCatalogo(datos.config.titulo, giro)}
                logo={datos.config.logo}
                onSeleccionar={elegirIdiomaInicial}
            />
        )
    }

    // ── Aplicar tema ──
    // La paleta es única (referencias var(--...)); el tema del tenant ya fue
    // aplicado como data-theme en <html> por el efecto de arriba.
    const tema = TEMA_VARIABLES
    const { config } = datos
    const tituloVisible = tituloCatalogo(config.titulo, giro)

    // ── Banner según viewport: en móvil se prefiere banner_url_movil si existe ──
    // Se optimiza en Cloudinary (w_ + f_auto + q_auto) para no descargar el
    // banner a resolución completa: w_1920 en escritorio, w_800 en móvil.
    const bannerUrl = optimizarImagenCloudinary(
        esMovil && config.banner_url_movil ? config.banner_url_movil : config.banner_url,
        esMovil ? 800 : 1920
    )

    // ── Modo Hero (migración 047): imagen a pantalla completa con velo ──
    // En móvil se prefiere el crop retrato (hero_url_movil) si existe. El velo
    // delimita contraste sobre la foto: hex del tenant o gradiente oscuro.
    const heroUrl = optimizarImagenCloudinary(
        (esMovil && config.hero_url_movil) ? config.hero_url_movil : config.hero_url,
        esMovil ? 900 : 1920
    )
    const heroOpacidad = Math.max(0, Math.min(100, config.hero_opacidad ?? 40)) / 100
    const overlayVelo: React.CSSProperties = config.hero_color
        ? { background: config.hero_color, opacity: heroOpacidad }
        : { background: "linear-gradient(to top, rgba(0,0,0,0.85), rgba(0,0,0,0.25))", opacity: heroOpacidad }
    // ── Layout del hero (migración 049, Fase 1) ──
    // Reglas PARCIALES configuradas desde Ajustes; lo ausente usa defaults.
    const heroLayout = config.hero_layout || {}
    const heroTextoPos = heroLayout.texto_posicion || "centro"
    const heroMostrarLogo = heroLayout.mostrar_logo ?? (config.banner_mostrar_logo !== false)
    const heroMostrarRedes = heroLayout.mostrar_redes === true
    const heroMostrarBoton = heroLayout.mostrar_boton ?? true
    const heroContacto = datos?.contacto || { telefono: "", correo: "", instagram: "", facebook: "", tiktok: "", sitio_web: "", maps: "" }
    const heroRedes = construirLinksContacto(heroContacto)
    const heroRedesVisibles = (["instagram", "facebook", "tiktok", "whatsapp"] as const)
        .map(red => ({ red, url: heroRedes[red] }))
        .filter(r => r.url)
    // Alineación del bloque central según texto_posicion: centro (default),
    // arriba-izquierda o abajo-izquierda (mismo criterio en móvil, compacto).
    const heroAlineacion: React.CSSProperties = esMovil
        ? heroTextoPos === "centro"
            ? { alignItems: "center", justifyContent: "center", textAlign: "center", padding: "20px" }
            : heroTextoPos === "arriba-izq"
                ? { alignItems: "flex-start", justifyContent: "flex-start", textAlign: "left", padding: "72px 24px 20px" }
                : { alignItems: "flex-start", justifyContent: "flex-end", textAlign: "left", padding: "20px 24px 96px" }
        : heroTextoPos === "centro"
            ? { alignItems: "center", justifyContent: "center", textAlign: "center", padding: "20px" }
            : heroTextoPos === "arriba-izq"
                ? { alignItems: "flex-start", justifyContent: "flex-start", textAlign: "left", padding: "96px 48px 20px" }
                : { alignItems: "flex-start", justifyContent: "flex-end", textAlign: "left", padding: "20px 48px 112px" }
    const irAlContenido = () => {
        document.getElementById("catalogo-contenido")?.scrollIntoView({ behavior: "smooth", block: "start" })
    }

    // ── Fondo del catálogo con imagen/textura (migración 045) ──
    // La imagen se dibuja ENCIMA del color de fondo (fondo_color o el del tema)
    // con la opacidad elegida: al bajarla se mezcla con el color. El modo
    // 'repeat' tilea la imagen como patrón (textura), 'cover' la estira.
    const fondoUrl = config.fondo_url
        ? optimizarImagenCloudinary(config.fondo_url, config.fondo_modo === "repeat" ? 640 : 1600)
        : ""
    const fondoEsTextura = (config.fondo_modo || "cover") === "repeat"
    const fondoOpacidad = Math.max(0, Math.min(100, config.fondo_opacidad ?? 100)) / 100
    const fondoColor = config.fondo_color || ""

    // Plantillas renombradas: los snapshots locales viejos pueden traer 'bazar'.
    const templateEfectivo = config.template === "bazar" ? "comic" : config.template

    // Tipografía activa → variables CSS heredadas por plantilla y modal.
    const tipografia = resolverTipografia({ template: templateEfectivo, fuente: config.fuente })
    const estiloTipografia = {
        "--font-display": tipografia.display.stack,
        "--font-body": tipografia.body.stack,
        "--font-mono": tipografia.mono.stack,
        "--fd-scale": String(tipografia.escala),
    } as React.CSSProperties

    // ── Resolver template ──
    // `personalizado` resuelve su componente por `personalizado_id` (mig 118).
    const esPersonalizado = config.template === "personalizado"
    const disenoPersonalizado = esPersonalizado ? obtenerPersonalizado(config.personalizado_id) : null
    const TemplateComponent = disenoPersonalizado?.Componente || TEMPLATES[config.template] || TEMPLATES["grid-clasico"]
    // Capa visual Santa Fe: por personalizado_id o, mientras la migración 118 no
    // corre en BD, por los templates legados de carta que solo Santa Fe usaba.
    // Así Santa Fe conserva ladrillo, mármol y portada antes y después de migrar.
    const capaSantaFe = disenoPersonalizado?.capa === "santa-fe" ||
        (!esPersonalizado && (config.template === "menu" || config.template === "menu-fotos"))

    // ── Filtrar productos ──
    const categorias = config.mostrar_categorias
        ? ["Todas", ...Array.from(new Set(datos.productos.flatMap(p => p.categoria || ["Otros"]))).sort()]
        : ["Todas"]

    // Disponibles primero y agotados al final en todas las plantillas y
    // páginas; al agrupar por categoría el orden estable deja cada sección
    // con sus disponibles primero y sus agotados al final.
    const productosOrdenados = ordenarDisponiblesPrimero(
        datos.productos,
        config.controlar_inventario !== false,
    )
    const productosFiltrados = productosOrdenados.filter(p => {
        const porBusqueda = !busqueda || p.producto.toLowerCase().includes(busqueda.toLowerCase()) || (p.descripcion || "").toLowerCase().includes(busqueda.toLowerCase())
        const porCategoria = catFiltro === "Todas" || (p.categoria || ["Otros"]).includes(catFiltro)
        return porBusqueda && porCategoria
    })

    // ── Agrupación por categoría vs paginación ──
    // Con agrupación activa se muestran TODOS los productos por secciones (sin paginar).
    // NULL = el tenant no ha tocado el toggle: preserva el comportamiento previo por template
    // (grid-card y menu agrupaban siempre; grid-clasico mostraba lista plana)
    const agrupado = config.agrupar_por_categoria ??
        (config.template === "grid-card" || config.template === "menu" || config.template === "menu-fotos" || config.template === "carta" || config.template === "personalizado")
    const totalPaginas = Math.max(1, Math.ceil(productosFiltrados.length / ITEMS_POR_PAGINA))
    const paginaSegura = Math.min(paginaActual, totalPaginas)
    const inicio = (paginaSegura - 1) * ITEMS_POR_PAGINA
    const productosVisibles = agrupado
        ? productosFiltrados
        : productosFiltrados.slice(inicio, inicio + ITEMS_POR_PAGINA)

    // ── Lista de navegación del modal (flechas laterales y teclado ← / →) ──
    // En modo agrupado el menú NO se dibuja en el orden del arreglo: las secciones
    // se ordenan con ordenarCategorias (drag & drop de Personalización). Si el
    // modal navegara el arreglo plano, "→" saltaría al id siguiente aunque
    // pertenezca a otra categoría. Con esta lista el modal recorre los platillos
    // en el MISMO orden en que se lee el menú: categoría por categoría.
    // Cálculo directo (sin useMemo): este punto queda tras los early returns de
    // cargando/error y un hook aquí desincronizaría el conteo entre renders
    // (React error #310).
    let listaNavegableModal = productosVisibles
    if (agrupado) {
        const secciones = construirSeccionesCatalogo(
            productosVisibles,
            datos.categorias_padre,
            datos.orden_categorias,
        )
        listaNavegableModal = secciones.flatMap(sec => [
            ...sec.productosDirectos,
            ...sec.subsecciones.flatMap(sub => sub.productos),
        ])
    }

    // ── Helpers de la paginación (compartidos entre móvil y escritorio) ──
    // Estilo idéntico al del Historial de Ventas (estadísticas): padding 6px 14px,
    // radio 8, hover con cambio de fondo y estado deshabilitado atenuado (opacity 0.5).
    const estiloNav: React.CSSProperties = {
        padding: "6px 14px",
        borderRadius: 8,
        border: `1px solid ${tema.border}`,
        background: tema.bgCard,
        fontWeight: 600,
        fontSize: "0.8rem",
        transition: "all 0.15s",
    }
    const renderAnterior = () => (
        <button
            onClick={() => setPaginaActual(p => Math.max(1, p - 1))}
            disabled={paginaSegura <= 1}
            style={{
                ...estiloNav,
                background: paginaSegura <= 1 ? tema.border : tema.bgCard,
                color: paginaSegura <= 1 ? tema.textMuted : tema.text,
                cursor: paginaSegura <= 1 ? "not-allowed" : "pointer",
                opacity: paginaSegura <= 1 ? 0.5 : 1,
            }}
            onMouseOver={e => { if (paginaSegura > 1) e.currentTarget.style.background = tema.border }}
            onMouseOut={e => { e.currentTarget.style.background = paginaSegura <= 1 ? tema.border : tema.bgCard }}
        >
            {t("comun.anterior")}
        </button>
    )
    const renderSiguiente = () => (
        <button
            onClick={() => setPaginaActual(p => Math.min(totalPaginas, p + 1))}
            disabled={paginaSegura >= totalPaginas}
            style={{
                ...estiloNav,
                background: paginaSegura >= totalPaginas ? tema.border : tema.bgCard,
                color: paginaSegura >= totalPaginas ? tema.textMuted : tema.text,
                cursor: paginaSegura >= totalPaginas ? "not-allowed" : "pointer",
                opacity: paginaSegura >= totalPaginas ? 0.5 : 1,
            }}
            onMouseOver={e => { if (paginaSegura < totalPaginas) e.currentTarget.style.background = tema.border }}
            onMouseOut={e => { e.currentTarget.style.background = paginaSegura >= totalPaginas ? tema.border : tema.bgCard }}
        >
            {t("comun.siguiente")}
        </button>
    )

    // Páginas mostradas en móvil: si hay 3 o menos se muestran todas (1 2 3);
    // si hay más, solo primera, actual y última (con … entre los huecos).
    const paginasMovil = totalPaginas <= 3
        ? Array.from({ length: totalPaginas }, (_, i) => i + 1)
        : [...new Set([1, paginaSegura, totalPaginas])].sort((a, b) => a - b)

    const renderPaginaMovil = (p: number, idx: number) => (
        <Fragment key={p}>
            {idx > 0 && paginasMovil[idx - 1] + 1 < p && (
                <span style={{ color: tema.textMuted, fontSize: "0.8rem", padding: "0 4px" }}>…</span>
            )}
            <button
                onClick={() => setPaginaActual(p)}
                style={{
                    padding: "6px 12px", borderRadius: 6,
                    border: p === paginaSegura ? `2px solid ${tema.primary}` : `1px solid ${tema.border}`,
                    background: p === paginaSegura ? `color-mix(in srgb, ${tema.primary} 10%, transparent)` : tema.bgCard,
                    color: p === paginaSegura ? tema.primary : tema.text,
                    cursor: "pointer",
                    fontWeight: p === paginaSegura ? 800 : 600,
                    fontSize: "0.8rem", transition: "all 0.15s",
                }}
            >
                {p}
            </button>
        </Fragment>
    )

    // Plantillas full-page (Editorial, Vitrina, Carta, Comic): pintan su propio
    // nav, hero, catálogo y footer; conservan loader, idioma, modal y canasta.
    const PlantillaFullPage = PLANTILLAS_FULL_PAGE[templateEfectivo]
    if (PlantillaFullPage) {
        return (
            <ProveedorIdiomaCatalogo value={valorIdioma}>
            <CanastaCatalogoProvider slug={slug} habilitada={config.canasta_activada === true}>
                <div
                    ref={contenedorRef}
                    className={`cat-raiz cat-${templateEfectivo}`}
                    aria-hidden={loaderVisible || undefined}
                    style={{ ...estiloTipografia, minHeight: "100vh", backgroundColor: fondoColor || undefined, position: "relative", isolation: "isolate" }}
                >
                    <BotonIdiomas />
                    <PlantillaFullPage
                        slug={slug}
                        config={config}
                        giro={giro}
                        productos={productosOrdenados}
                        ordenCategorias={datos.orden_categorias}
                        categoriasPadre={datos.categorias_padre}
                        categoriasMeta={datos.categorias_meta}
                        contacto={datos.contacto}
                        onAbrirProducto={setProductoActivo}
                        entrada={!loaderVisible}
                    />
                    {productoActivo && (
                        <CatalogoModalProducto
                            key={productoActivo.producto}
                            producto={productoActivo}
                            config={config}
                            tema={tema}
                            giro={giro}
                            onClose={cerrarProducto}
                            listaNavegable={datos.productos}
                            onNavegar={setProductoActivo}
                        />
                    )}
                    <CajonCanasta
                        titulo={tituloVisible}
                        contacto={{ telefono: heroContacto.telefono, instagram: heroContacto.instagram }}
                        destino={config.canasta_destino || "whatsapp"}
                        mensaje={config.canasta_mensaje || ""}
                        productos={datos.productos}
                        giro={giro}
                    />
                </div>
                {loaderVisible && (
                    <PantallaCargaCatalogo
                        valor={progresoCarga}
                        etiqueta={etiquetaCarga}
                        saliendo={loaderSaliendo}
                    />
                )}
            </CanastaCatalogoProvider>
            </ProveedorIdiomaCatalogo>
        )
    }

    const claseRoot = `cat-raiz${capaSantaFe ? " cp-santafe" : ""}${esPersonalizado ? ` cp-personalizado cp-${config.personalizado_id || "menu-pdf"}` : ""}`

    return (
        <ProveedorIdiomaCatalogo value={valorIdioma}>
        <CanastaCatalogoProvider slug={slug} habilitada={config.canasta_activada === true}>
        <div
            ref={contenedorRef}
            className={claseRoot}
            aria-hidden={loaderVisible || undefined}
            style={{ ...estiloTipografia, minHeight: "100vh", backgroundColor: fondoColor || undefined, color: tema.text, fontFamily: "system-ui, -apple-system, sans-serif", position: "relative", isolation: "isolate" }}
        >
            {/* Selector de idioma pegado al Hero (absolute: se va con el scroll) */}
            <BotonIdiomas />
            {/* ── FONDO con imagen (migración 045, con fade-in suave) ── */}
            {fondoUrl && (
                <CapaFondoCatalogo url={fondoUrl} textura={fondoEsTextura} opacidad={fondoOpacidad} />
            )}
            {/* ── Header / Hero ── */}
            {(() => {
                if (!datos) return null
                const totalProductos = datos.productos.length
                // Set por breakpoint: en móvil se usa el layout del canva móvil;
                // si todavía no existe (elementos_movil undefined) hereda el de
                // escritorio escalado. El editor móvil escribe aquí directo.
                const layout = config.hero_layout || {}
                const elementosCanva = esMovil
                    ? (layout.elementos_movil ?? layout.elementos)
                    : layout.elementos
                // Portada editorial (migración 101): réplica de la tapa del
                // menú impreso. Usa el fondo del tema (ladrillo en dorado) con
                // el logo centrado y el título al pie; sin botones ni conteo.
                if (config.hero_estilo === "portada") {
                    const logoPortada = config.portada_logo_url || config.logo
                    return (
                        <header className="cat-portada">
                            {logoPortada && (
                                <img
                                    className={`cat-portada-logo${config.portada_logo_url ? " cat-portada-logo-limpio" : ""}`}
                                    src={optimizarImagenCloudinary(logoPortada, 900)}
                                    alt={tituloVisible}
                                />
                            )}
                            {config.banner_mostrar_texto !== false && (
                                <h1 className="cat-portada-titulo">{tituloVisible}</h1>
                            )}
                        </header>
                    )
                }
                if (config.hero_estilo === "hero" && heroUrl && (elementosCanva?.length ?? 0) > 0) return (
                /* Modo HERO — MINI CANVA (migración 049, Fase 2): los elementos
                   del editor se dibujan en coordenadas % del viewport. La misma
                   layout escala en móvil (texto ~62%). El velo es el mismo del
                   modo hero clásico. */
                <header
                    id="top"
                    style={{
                        position: "relative",
                        width: "100%",
                        height: "100vh",
                        background: `url(${heroUrl}) center / cover no-repeat`,
                        color: config.banner_texto_color || "#fff",
                        overflow: "hidden",
                    }}
                >
                    <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", ...overlayVelo }} />
                    {elementosCanva!.map(el => {
                        // Tamaños en vw: los px del editor fueron calibrados para un
                        // viewport de 1920 (escritorio) / 1280 (móvil) — así el texto
                        // SIEMPRE escala con el ancho de la caja y nunca se compacta
                        // (el salto de línea en vivo es idéntico al del mini canva).
                        // Clamp inferior: el texto no baja de un mínimo legible.
                        const fuenteTexto = esMovil
                            ? `max(13px, ${(el.tamano ?? 56) / 12.8}vw)`
                            : `${(el.tamano ?? 56) / 19.2}vw`
                        // Logo: imagen circular escalable (w = % del ancho)
                        if (el.tipo === "logo") {
                            if (!config.logo) return null
                            return (
                                <img
                                    key={el.id}
                                    src={optimizarImagenCloudinary(config.logo, 300)}
                                    alt={t("view.logo_del", { nombre: nombreMin })}
                                    style={{
                                        position: "absolute", left: `${el.x}%`, top: `${el.y}%`, zIndex: 2,
                                        width: `${el.w ?? 10}%`, aspectRatio: "1 / 1",
                                        borderRadius: "50%", objectFit: "cover", background: "#fff",
                                        border: "3px solid rgba(255,255,255,0.9)",
                                        boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
                                        display: "block",
                                    }}
                                />
                            )
                        }
                        if (el.tipo === "texto") {
                            return (
                                <div
                                    key={el.id}
                                    style={{
                                        position: "absolute",
                                        left: `${el.x}%`,
                                        top: `${el.y}%`,
                                        width: `${el.w ?? 40}%`,
                                        fontSize: fuenteTexto,
                                        fontFamily: FUENTES_HERO[el.fuente ?? "playfair"]?.stack ?? "'Playfair Display', Georgia, serif",
                                        fontWeight: Number(el.peso ?? 700),
                                        color: el.color || "#fff",
                                        textAlign: (el.align ?? "center") as "left" | "center" | "right",
                                        lineHeight: 1.15,
                                        whiteSpace: "pre-wrap",
                                        textShadow: sombraTexto(el.color || config.banner_texto_color),
                                        zIndex: 2,
                                    }}
                                >
                                    {el.texto}
                                </div>
                            )
                        }
                        if (el.tipo === "redes") {
                            return (
                                <div
                                    key={el.id}
                                    style={{
                                        position: "absolute", left: `${el.x}%`, top: `${el.y}%`,
                                        display: "flex", gap: esMovil ? 8 : 10, zIndex: 2,
                                    }}
                                >
                                    {heroRedesVisibles.map(r => (
                                        <a
                                            key={r.red}
                                            href={r.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            aria-label={r.red}
                                            style={{
                                                width: esMovil ? 30 : 40, height: esMovil ? 30 : 40, borderRadius: "50%",
                                                display: "flex", alignItems: "center", justifyContent: "center",
                                                background: "rgba(255,255,255,0.14)", backdropFilter: "blur(6px)",
                                                transition: "background 0.15s",
                                            }}
                                            onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.28)" }}
                                            onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.14)" }}
                                        >
                                            <IconoRedSocial red={r.red} size={esMovil ? 15 : 19} color="#fff" />
                                        </a>
                                    ))}
                                </div>
                            )
                        }
                        // red: un botón por red social, tamaño y lugar independientes
                        if (el.tipo === "red") {
                            const r = heroRedesVisibles.find(x => x.red === el.red)
                            if (!r) return null
                            const tamanho = esMovil
                                ? `max(22px, ${(el.tamano ?? 40) / 12.8}vw)`
                                : `${(el.tamano ?? 40) / 19.2}vw`
                            return (
                                <a
                                    key={el.id}
                                    href={r.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={r.red}
                                    style={{
                                        position: "absolute", left: `${el.x}%`, top: `${el.y}%`, zIndex: 2,
                                        width: tamanho, height: tamanho, borderRadius: "50%",
                                        display: "flex", alignItems: "center", justifyContent: "center",
                                        background: "rgba(255,255,255,0.14)", backdropFilter: "blur(6px)",
                                        transition: "background 0.15s", boxSizing: "border-box",
                                    }}
                                    onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.28)" }}
                                    onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.14)" }}
                                >
                                    <IconoRedSocial red={r.red} size={esMovil ? 15 : 19} color="#fff" />
                                </a>
                            )
                        }
                        // boton: CTA editable (texto, tamaño, color, redondeo,
                        // tipografía, estilo y función desde el editor).
                        // El CTA usa em: el font-size en vw escala el padding también.
                        const fantasma = el.estilo === "outline"
                        const colorTextoBoton = el.color_texto || (fantasma
                            ? (el.color || "#fff")
                            // Sin color_texto: negro/blanco por contraste con el fondo
                            : (function (hex?: string) {
                                if (!hex) return "#fff"
                                const c = hex.replace("#", "")
                                if (c.length < 6) return "#fff"
                                const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16)
                                return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#1a1a1a" : "#fff"
                            })(el.color))
                        const estiloBoton: React.CSSProperties = {
                            position: "absolute", left: `${el.x}%`, top: `${el.y}%`, zIndex: 2,
                            padding: "0.65em 1.7em",
                            borderRadius: Math.min(999, Math.max(0, el.radio ?? 999)),
                            background: fantasma ? "rgba(255,255,255,0.08)" : (el.color || "var(--primary-mid,var(--primary))"),
                            border: "none",
                            backdropFilter: fantasma ? "blur(6px)" : undefined,
                            color: colorTextoBoton,
                            fontWeight: 800,
                            fontFamily: el.fuente ? (FUENTES_HERO[el.fuente]?.stack ?? undefined) : undefined,
                            fontSize: esMovil
                                ? `max(10px, ${(el.tamano ?? 15) / 12.8}vw)`
                                : `${(el.tamano ?? 15) / 19.2}vw`,
                            cursor: "pointer", whiteSpace: "nowrap",
                            display: "flex", alignItems: "center", gap: 4,
                            // Fantasma: anillo interior (inset) — NO agranda la caja
                            // respecto al sólido, como sí lo haría un border.
                            boxShadow: fantasma
                                ? `inset 0 0 0 2px ${el.color || "var(--primary-mid,var(--primary))"}`
                                : "0 10px 30px rgba(0,0,0,0.45)",
                            transition: "transform 0.15s",
                        }
                        const hoverBoton = (e: React.SyntheticEvent<HTMLElement>) => { e.currentTarget.style.transform = "scale(1.04)" }
                        const salirHover = (e: React.SyntheticEvent<HTMLElement>) => { e.currentTarget.style.transform = "none" }
                        // Función 'maps': abre la Ubicación del negocio en Mapas
                        // (solo si hay dirección; si no, baja al catálogo).
                        if (el.accion === "maps" && heroRedes.maps) {
                            return (
                                <a
                                    key={el.id}
                                    href={heroRedes.maps}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={el.texto || t("view.ubicacion")}
                                    style={estiloBoton}
                                    onMouseEnter={hoverBoton}
                                    onMouseLeave={salirHover}
                                >
                                    {el.texto || (esRestaurante ? t("view.ver_el_menu") : t("view.ver_el_catalogo"))}
                                </a>
                            )
                        }
                        return (
                            <button
                                key={el.id}
                                onClick={irAlContenido}
                                style={estiloBoton}
                                onMouseEnter={hoverBoton}
                                onMouseLeave={salirHover}
                            >
                                {el.texto || (esRestaurante ? t("view.ver_el_menu") : t("view.ver_el_catalogo"))}
                            </button>
                        )
                    })}
                </header>
                )
            if (config.hero_estilo === "hero" && heroUrl) return (
                /* Modo HERO (migración 047): imagen a PANTALLA COMPLETA
                   (100vh) con velo de color/gradiente configurable y botón
                   para bajar al catálogo. Funciona en cualquier plantilla.
                   El botón queda a la IZQUIERDA en escritorio y CENTRADO
                   abajo en móvil. */
                <header style={{
                    position: "relative",
                    width: "100%",
                    height: "100vh",
                    background: `url(${heroUrl}) center / cover no-repeat`,
                    color: config.banner_texto_color || "#fff",
                    display: "flex",
                    flexDirection: "column",
                    ...heroAlineacion,
                    overflow: "hidden",
                }}>
                    {/* Velo sobre la imagen (color del tenant o gradiente) */}
                    <div
                        aria-hidden
                        style={{
                            position: "absolute", inset: 0, pointerEvents: "none",
                            ...overlayVelo,
                        }}
                    />
                    <div style={{ position: "relative", zIndex: 2, maxWidth: esMovil ? "100%" : 640 }}>
                        {heroMostrarLogo && config.banner_mostrar_logo !== false && config.logo && (
                            <img
                                src={optimizarImagenCloudinary(config.logo, 200)}
                                alt={`Logo del ${nombreMin}`}
                                style={{
                                    width: esMovil ? 72 : 104,
                                    height: esMovil ? 72 : 104,
                                    borderRadius: "50%",
                                    objectFit: "cover",
                                    border: "3px solid rgba(255,255,255,0.9)",
                                    display: "block",
                                    margin: heroTextoPos === "centro" ? "0 auto 14px" : "0 0 14px",
                                    background: "#fff",
                                    boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
                                }}
                            />
                        )}
                        {config.banner_mostrar_texto !== false && (
                            <div>
                                <h1 style={{ fontSize: esMovil ? "calc(1.5rem * var(--fd-scale, 1))" : "calc(2.1rem * var(--fd-scale, 1))", fontWeight: 800, margin: "0 0 4px", letterSpacing: -0.5, fontFamily: "var(--font-display, inherit)", textShadow: sombraTexto(config.banner_texto_color) }}>
                                    {tituloVisible}
                                </h1>
                                {config.subtitulo && (
                                    <p style={{ fontSize: "1rem", opacity: 0.9, margin: 0, fontWeight: 500, textShadow: sombraTexto(config.banner_texto_color) }}>
                                        {config.subtitulo}
                                    </p>
                                )}
                            </div>
                        )}
                        {/* Iconos de redes sociales (migración 049, Fase 1):
                            solo las que el negocio llenó en Identidad del Negocio */}
                        {heroMostrarRedes && heroRedesVisibles.length > 0 && (
                            <div style={{
                                display: "flex", gap: 12, marginTop: 22,
                                justifyContent: heroTextoPos === "centro" ? "center" : "flex-start",
                            }}>
                                {heroRedesVisibles.map(r => (
                                    <a
                                        key={r.red}
                                        href={r.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={r.red}
                                        style={{
                                            width: 38, height: 38, borderRadius: "50%",
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                            background: "rgba(255,255,255,0.14)",
                                            backdropFilter: "blur(6px)",
                                            transition: "transform 0.15s, background 0.15s",
                                        }}
                                        onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.28)"; e.currentTarget.style.transform = "scale(1.1)" }}
                                        onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.14)"; e.currentTarget.style.transform = "none" }}
                                    >
                                        <IconoRedSocial red={r.red} size={18} color="#fff" />
                                    </a>
                                ))}
                            </div>
                        )}
                    </div>
                    {/* Botón para abrir el catálogo: izquierda (desktop) / centrado (móvil) */}
                    {heroMostrarBoton && (
                        <button
                            onClick={irAlContenido}
                            style={{
                                position: "absolute", zIndex: 2,
                                bottom: esMovil ? 36 : 48,
                                left: esMovil ? "50%" : 48,
                                transform: esMovil ? "translateX(-50%)" : "none",
                                padding: "12px 28px",
                                borderRadius: 999,
                                border: "none",
                                background: "var(--primary-mid,var(--primary))",
                                color: "#fff",
                                fontWeight: 800,
                                fontSize: "0.92rem",
                                cursor: "pointer",
                                boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
                                display: "flex", alignItems: "center", gap: 8,
                                transition: "transform 0.15s",
                            }}
                            onMouseEnter={e => { e.currentTarget.style.transform = esMovil ? "translateX(-50%) scale(1.04)" : "scale(1.04)" }}
                            onMouseLeave={e => { e.currentTarget.style.transform = esMovil ? "translateX(-50%)" : "none" }}
                        >
                            <Icon name="ArrowDown" size={18} />
                            {esRestaurante ? t("view.ver_el_menu") : t("view.ver_el_catalogo")}
                        </button>
                    )}
                </header>
                )
            if (config.hero_estilo === "imagen" && bannerUrl) return (
                /* Hero con banner como fondo de imagen.
                   El marco SIEMPRE conserva la relación del crop (1920×373 escritorio /
                   750×420 móvil), con el texto centrado adentro: con o sin título,
                   el banner mide exactamente lo que se recortó (WYSIWYG). */
                <header style={{
                    position: "relative",
                    width: "100%",
                    aspectRatio: esMovil ? "750 / 420" : "1920 / 373",
                    boxSizing: "border-box",
                    backgroundImage: `url(${bannerUrl})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    padding: "20px",
                    overflow: "hidden",
                    color: config.banner_texto_color || "#fff",
                }}>
                    {/* Logo sobre el banner (opcional, default activo e independiente del toggle de texto).
                        Se superpone sin alterar el alto del contenedor: el marco conserva
                        la relación del crop del banner (WYSIWYG). */}
                    {config.banner_mostrar_logo !== false && config.logo && (
                        <img
                            src={optimizarImagenCloudinary(config.logo, 200)}
                            alt={`Logo del ${nombreMin}`}
                            style={{
                                width: esMovil ? 64 : 88,
                                height: esMovil ? 64 : 88,
                                borderRadius: "50%",
                                objectFit: "cover",
                                border: "3px solid rgba(255,255,255,0.9)",
                                display: "block",
                                margin: "0 auto 12px",
                                background: "#fff",
                                boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
                            }}
                        />
                    )}
                    {config.banner_mostrar_texto !== false && (
                        <div>
                            <h1 style={{ fontSize: esMovil ? "calc(1.35rem * var(--fd-scale, 1))" : "calc(1.9rem * var(--fd-scale, 1))", fontWeight: 800, margin: "0 0 4px", letterSpacing: -0.5, fontFamily: "var(--font-display, inherit)", textShadow: sombraTexto(config.banner_texto_color) }}>
                                {tituloVisible}
                            </h1>
                            {config.subtitulo && (
                                <p style={{ fontSize: "0.95rem", opacity: 0.9, margin: 0, fontWeight: 500, textShadow: sombraTexto(config.banner_texto_color) }}>
                                    {config.subtitulo}
                                </p>
                            )}
                            <p style={{ fontSize: "0.75rem", opacity: 0.75, margin: "12px 0 0", fontWeight: 600, textTransform: "uppercase", letterSpacing: 1.5,                                 textShadow: sombraTexto(config.banner_texto_color) }}>
                                {t("comun.productos", { n: totalProductos })}
                            </p>
                        </div>
                    )}
                    {/* Iconos de redes del negocio (migración 059): esquina inferior
                        derecha del banner. Toggle banner_mostrar_redes (null/true = activo);
                        solo redes con URL real llenada en Identidad del Negocio. */}
                    {config.banner_mostrar_redes !== false && (
                        <RedesBanner redes={heroRedesVisibles} esMovil={esMovil} modo="esquina" accent={tema.primary} />
                    )}
                </header>
                )
            // Gradiente: sin canva, sin hero legacy y sin banner → header simple
            return (
                /* Modo gradiente: solo header con degradado (el banner es exclusivo del modo imagen).
                   gradient-catalogo/on-gradient: wash pastel claro + tinta (definidos solo en
                   cottonCandy); los demás temas caen a su gradiente de marca con blanco. */
                <header className="cat-hero-gradiente" style={{ background: "var(--gradient-catalogo, var(--gradient-1))", padding: config.template === "grid-card" || config.template === "menu" || config.template === "menu-fotos" ? "32px 24px 28px" : "48px 24px 40px", textAlign: "center", color: "var(--on-gradient, var(--text-on-brand))" }}>
                        {config.logo && (
                            /* Logo circular con borde blanco, igual que en el preview del link (WhatsApp) */
                            <img
                                src={optimizarImagenCloudinary(config.logo, 200)}
                                alt={`Logo del ${nombreMin}`}
                                style={{
                                    width: 96, height: 96,
                                    borderRadius: "50%",
                                    objectFit: "cover",
                                    border: "4px solid rgba(255,255,255,0.92)",
                                    display: "block",
                                    margin: "0 auto 14px",
                                    background: "#fff",
                                    boxShadow: "0 6px 20px rgba(0,0,0,0.2)",
                                }}
                            />
                        )}
                        <h1 className="cat-hero-titulo" style={{ fontSize: "calc(1.8rem * var(--fd-scale, 1))", fontWeight: 800, margin: "0 0 4px", letterSpacing: -0.5, fontFamily: "var(--font-display, inherit)" }}>
                            {tituloVisible}
                        </h1>
                        {config.subtitulo && (
                            <p style={{ fontSize: "0.95rem", opacity: 0.85, margin: 0, fontWeight: 500 }}>
                                {config.subtitulo}
                            </p>
                        )}
                        <p className="cat-hero-conteo" style={{ fontSize: "0.75rem", opacity: 0.6, margin: "12px 0 0", fontWeight: 600, textTransform: "uppercase", letterSpacing: 1.5 }}>
                            {t("comun.productos", { n: totalProductos })}
                        </p>
                        {/* Iconos de redes del negocio (migración 059): al final del
                            header de gradiente. Mismo toggle banner_mostrar_redes. */}
                        {config.banner_mostrar_redes !== false && (
                            <RedesBanner redes={heroRedesVisibles} esMovil={esMovil} modo="flujo" accent={tema.primary} />
                        )}
                    </header>
            )
        })()}

            {/* ── Barra de anuncios (opcional, sticky) ──
                Colocada DEBAJO del banner/hero. Con overflow-x: clip en html/body,
                position: sticky se pega al viewport: queda en su sitio hasta que el
                scroll la toca y entonces se fija arriba, volviendo a su lugar al
                hacer scroll hacia arriba. */}
            {config.anuncio_texto && (
                <div style={{
                    position: "sticky",
                    top: 0,
                    zIndex: 50,
                    background: tema.primary,
                    color: "var(--text-on-accent)",
                    textAlign: "center",
                    padding: "10px 20px",
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    letterSpacing: 0.3,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
                }}>
                    {config.anuncio_texto}
                </div>
            )}

            {/* ── Buscador + filtros ── */}
            <div id="catalogo-contenido" style={{ maxWidth: 1200, margin: "0 auto", padding: config.template === "grid-card" || config.template === "menu" || config.template === "menu-fotos" ? "16px 20px 0" : "24px 20px 0" }}>
                {/* Buscador */}
                <input
                    type="text"
                    className="cat-buscador"
                    placeholder={t("view.buscar_placeholder")}
                    value={busqueda}
                    onChange={e => setBusqueda(e.target.value)}
                    style={{
                        width: "100%", padding: "14px 20px", fontSize: "0.95rem",
                        border: `1px solid ${tema.border}`, borderRadius: 14,
                        background: tema.bgCard, color: tema.text,
                        boxSizing: "border-box",
                        transition: "border-color 0.2s",
                    }}
                    onFocus={e => e.currentTarget.style.borderColor = tema.primary}
                    onBlur={e => e.currentTarget.style.borderColor = tema.border}
                />

                {/* Filtros de categoría con Sliding Pill (una fila scrolleable sin flechas) */}
                {config.mostrar_categorias && categorias.length > 2 && config.template === "grid-clasico" && (
                    <SlidingPills
                        items={categorias.map(cat => ({ value: cat, label: cat === "Todas" ? t("comun.todas") : tCategoria(cat) }))}
                        value={catFiltro}
                        onChange={setCatFiltro}
                        ariaLabel={t("view.categorias_del", { nombre: nombreMin })}
                        activeBackground={tema.primary}
                        activeColor="var(--text-on-accent)"
                        inactiveColor={tema.textMuted}
                        radius={20}
                        padding="8px 16px"
                        fontSize="0.8rem"
                        pillStyle={{ boxShadow: `0 2px 8px color-mix(in srgb, ${tema.primary} 33%, transparent)` }}
                        trackStyle={{ padding: "4px 4px 8px" }}
                        style={{ marginTop: 16 }}
                    />
                )}
            </div>

            {/* ── Render del template activo ── */}
            <TemplateComponent
                productos={productosVisibles}
                config={config}
                tema={tema}
                busqueda={busqueda}
                agrupado={agrupado}
                onAbrirProducto={setProductoActivo}
                ordenCategorias={datos.orden_categorias}
                categoriasMeta={datos.categorias_meta}
                categoriasPadre={datos.categorias_padre}
                giro={giro}
            />

            {/* ── Paginación (solo en modo plano) ── */}
            {!agrupado && totalPaginas > 1 && (
                <div style={{ maxWidth: 1200, margin: "0 auto", padding: "8px 20px 0" }}>
                    {/* Fila 1: contador de productos en su propia línea */}
                    <div style={{ textAlign: "center" }}>
                        <span style={{ fontSize: "0.78rem", color: tema.textMuted, fontWeight: 600 }}>
                            {t("view.mostrando", { visibles: productosVisibles.length, total: productosFiltrados.length })}
                        </span>
                    </div>

                    {/* Fila 2: controles — móvil usa patrón compacto que nunca desborda */}
                    {esMovil ? (
                        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
                            {renderAnterior()}
                            {paginasMovil.map(renderPaginaMovil)}
                            {renderSiguiente()}
                        </div>
                    ) : (
                        <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                            {renderAnterior()}
                            {rangoPaginas(paginaSegura, totalPaginas).map((item, idx) =>
                                item === "…" ? (
                                    <span key={`ellipsis-${idx}`} style={{ padding: "0 4px", color: tema.textMuted, fontSize: "0.8rem" }}>…</span>
                                ) : (
                                    <button
                                        key={item}
                                        onClick={() => setPaginaActual(item)}
                                        style={{
                                            padding: "6px 12px", borderRadius: 6,
                                            border: item === paginaSegura ? `2px solid ${tema.primary}` : `1px solid ${tema.border}`,
                                            background: item === paginaSegura ? `color-mix(in srgb, ${tema.primary} 10%, transparent)` : tema.bgCard,
                                            color: item === paginaSegura ? tema.primary : tema.text,
                                            cursor: "pointer", fontWeight: item === paginaSegura ? 800 : 600,
                                            fontSize: "0.8rem", transition: "all 0.15s",
                                        }}
                                    >
                                        {item}
                                    </button>
                                )
                            )}
                            {renderSiguiente()}
                        </div>
                    )}
                </div>
            )}

            {/* ── Modal de producto (estilo post de Instagram) ── */}
            {productoActivo && (
                <CatalogoModalProducto
                    key={productoActivo.producto}
                    producto={productoActivo}
                    config={config}
                    tema={tema}
                    giro={giro}
                    onClose={cerrarProducto}
                    listaNavegable={listaNavegableModal}
                    onNavegar={setProductoActivo}
                />
            )}

            {/* ── Footer ── */}
            <footer style={{
                textAlign: "center", padding: "24px 20px 40px",
                fontSize: "0.75rem", color: tema.textMuted, fontWeight: 500,
            }}>
                {/* Datos de contacto del negocio (migración 043): solo campos llenos.
                    Sereno: logotipo + nombre en serif display, íconos redondos y
                    dentro de un divisor superior. Sin nada lleno, se ve idéntico a antes. */}
                {(() => {
                    const contacto = datos.contacto || { telefono: "", correo: "", instagram: "", facebook: "", tiktok: "", sitio_web: "", maps: "" }
                    const L = construirLinksContacto(contacto)
                    const hayDatos = Boolean(L.whatsapp || L.correo || L.instagram || L.facebook || L.tiktok || L.web || L.maps)
                    if (!hayDatos) return null
                    const iconoLingote: React.CSSProperties = {
                        display: "inline-flex", alignItems: "center", justifyContent: "center",
                        width: 42, height: 42, borderRadius: "50%",
                        background: tema.bgCard,
                        border: `1px solid ${tema.border}`,
                        color: tema.text,
                        cursor: "pointer", transition: "all 0.15s",
                        textDecoration: "none",
                    }
                    return (
                        <div style={{ borderTop: `1px solid ${tema.border}`, maxWidth: 780, margin: "0 auto", padding: "0 20px" }}>
                            <div style={{ paddingTop: 26 }}>
                                {config.logo && (
                                    <img
                                        src={optimizarImagenCloudinary(config.logo, 120)}
                                        alt=""
                                        style={{
                                            width: 52, height: 52, borderRadius: "50%",
                                            objectFit: "cover",
                                            border: `2px solid ${tema.border}`,
                                            background: "#fff",
                                            margin: "0 auto 10px", display: "block",
                                        }}
                                    />
                                )}
                                {config.titulo && (
                                    <p style={{
                                        margin: "0 0 14px",
                                        fontFamily: "var(--font-display, inherit)",
                                        fontSize: "1.15rem", fontWeight: 600,
                                        color: tema.text,
                                    }}>
                                        {config.titulo}
                                    </p>
                                )}

                                {/* Íconos de redes/web/maps */}
                                <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
                                    {L.whatsapp && (
                                        <a href={L.whatsapp} target="_blank" rel="noopener noreferrer" style={iconoLingote} aria-label="WhatsApp"
                                            onMouseEnter={e => { e.currentTarget.style.background = tema.bg; e.currentTarget.style.borderColor = tema.textMuted }}
                                            onMouseLeave={e => { e.currentTarget.style.background = tema.bgCard; e.currentTarget.style.borderColor = tema.border }}>
                                            <Icon name="MessageCircle" size={19} color={tema.text} />
                                        </a>
                                    )}
                                    {L.instagram && (
                                        <a href={L.instagram} target="_blank" rel="noopener noreferrer" style={iconoLingote} aria-label="Instagram"
                                            onMouseEnter={e => { e.currentTarget.style.background = tema.bg; e.currentTarget.style.borderColor = tema.textMuted }}
                                            onMouseLeave={e => { e.currentTarget.style.background = tema.bgCard; e.currentTarget.style.borderColor = tema.border }}>
                                            <IconoRedSocial red="instagram" size={19} color={tema.text} />
                                        </a>
                                    )}
                                    {L.facebook && (
                                        <a href={L.facebook} target="_blank" rel="noopener noreferrer" style={iconoLingote} aria-label="Facebook"
                                            onMouseEnter={e => { e.currentTarget.style.background = tema.bg; e.currentTarget.style.borderColor = tema.textMuted }}
                                            onMouseLeave={e => { e.currentTarget.style.background = tema.bgCard; e.currentTarget.style.borderColor = tema.border }}>
                                            <IconoRedSocial red="facebook" size={19} color={tema.text} />
                                        </a>
                                    )}
                                    {L.tiktok && (
                                        <a href={L.tiktok} target="_blank" rel="noopener noreferrer" style={iconoLingote} aria-label="TikTok"
                                            onMouseEnter={e => { e.currentTarget.style.background = tema.bg; e.currentTarget.style.borderColor = tema.textMuted }}
                                            onMouseLeave={e => { e.currentTarget.style.background = tema.bgCard; e.currentTarget.style.borderColor = tema.border }}>
                                            <Icon name="Music2" size={19} color={tema.text} />
                                        </a>
                                    )}
                                    {L.web && (
                                        <a href={L.web} target="_blank" rel="noopener noreferrer" style={iconoLingote} aria-label={t("view.sitio_web")}
                                            onMouseEnter={e => { e.currentTarget.style.background = tema.bg; e.currentTarget.style.borderColor = tema.textMuted }}
                                            onMouseLeave={e => { e.currentTarget.style.background = tema.bgCard; e.currentTarget.style.borderColor = tema.border }}>
                                            <Icon name="Globe" size={19} color={tema.text} />
                                        </a>
                                    )}
                                    {L.maps && (
                                        <a href={L.maps} target="_blank" rel="noopener noreferrer" style={iconoLingote} aria-label={t("view.ubicacion")}
                                            onMouseEnter={e => { e.currentTarget.style.background = tema.bg; e.currentTarget.style.borderColor = tema.textMuted }}
                                            onMouseLeave={e => { e.currentTarget.style.background = tema.bgCard; e.currentTarget.style.borderColor = tema.border }}>
                                            <Icon name="MapPin" size={19} color={tema.text} />
                                        </a>
                                    )}
                                </div>

                                {/* Contacto directo en texto */}
                                <div style={{ display: "flex", justifyContent: "center", gap: 16, flexWrap: "wrap", marginTop: 14 }}>
                                    {L.whatsapp && (
                                        <a href={L.whatsapp} target="_blank" rel="noopener noreferrer" style={{ color: tema.textMuted, fontWeight: 600, fontSize: "0.8rem", textDecoration: "none" }}>
                                            {contacto.telefono}
                                        </a>
                                    )}
                                    {L.correo && (
                                        <a href={L.correo} style={{ color: tema.textMuted, fontWeight: 600, fontSize: "0.8rem", textDecoration: "none" }}>
                                            {contacto.correo}
                                        </a>
                                    )}
                                    {/* Dirección: texto del alias si existe Maps, no whatsapp */}
                                    {L.maps && !contacto.maps.startsWith("http") && (
                                        <span style={{ color: tema.textMuted, fontWeight: 500, fontSize: "0.78rem", opacity: 0.8 }}>
                                            {contacto.maps}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )
                })()}
                <p style={{ margin: "18px 0 0" }}>{nombre} digital · Nezzura Digital</p>
            </footer>

            {/* ── Canasta (migración 083): FAB + drawer, solo si el tenant la activó ── */}
            {config.canasta_activada === true && (
                <FlotadorCanasta
                    titulo={tituloVisible}
                    contacto={{ telefono: heroContacto.telefono, instagram: heroContacto.instagram }}
                    destino={config.canasta_destino || "whatsapp"}
                    mensaje={config.canasta_mensaje || ""}
                    productos={datos.productos}
                    giro={giro}
                />
            )}
        </div>
        {loaderVisible && (
            <PantallaCargaCatalogo
                valor={progresoCarga}
                etiqueta={etiquetaCarga}
                saliendo={loaderSaliendo}
            />
        )}
        </CanastaCatalogoProvider>
        </ProveedorIdiomaCatalogo>
    )
}
