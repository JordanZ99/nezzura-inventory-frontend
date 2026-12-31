"use client"
// ==============================================================================
// src/components/CatalogoEditorial.tsx
// Plantilla "Editorial" del catálogo público: portada oscura con titular
// gigante, marquee de categorías, mosaico con producto destacado, guía de
// preparación y barra de pedido.
//
// Los colores salen de los tokens --ed-* de globals.css: se derivan del tema
// activo (data-theme) y en Coffe brown toman los valores literales del mockup.
// ==============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import HeroTopografia from "@/components/catalogo/HeroTopografia"
import { useCanasta } from "@/hooks/useCanastaCatalogo"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"
import { construirSeccionesCatalogo, minPrecioDisponible, ordenarDisponiblesPrimero } from "@/lib/catalogo-utils"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import { fmtMoneda } from "@/lib/formato"
import { esGiroRestaurante, tituloCatalogo } from "@/lib/nombre-catalogo"
import { normalizarEditorialGuia } from "@/lib/editorial-defaults"
import { relacionImagenCss, relacionImagenNumero } from "@/lib/relacion-imagen"
import type {
    CategoriaMetaPublica,
    ContactoNegocio,
    ProductoPublico,
} from "@/types"

const FUENTES_EDITORIAL =
    "https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=DM+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600;700&display=swap"

interface Props {
    slug: string
    config: import("@/types").CatalogoConfigPublico
    giro?: string
    productos: ProductoPublico[]
    ordenCategorias?: Record<string, number>
    categoriasPadre?: Record<string, string>
    categoriasMeta?: Record<string, CategoriaMetaPublica>
    contacto?: ContactoNegocio
    onAbrirProducto?: (p: ProductoPublico) => void
}

function tieneFoto(p: ProductoPublico | undefined): boolean {
    return Boolean(p?.imagen && p.imagen !== "No hay foto")
}

function urlFoto(url: string | undefined, ancho: number): string {
    if (!url) return ""
    return optimizarImagenCloudinary(url, ancho)
}

export default function CatalogoEditorial({
    config, giro, productos, ordenCategorias, categoriasPadre, contacto, onAbrirProducto,
}: Props) {
    const { t } = useCatalogoI18n()
    const { habilitada, totalItems, setAbierta, agregar } = useCanasta()
    const [busqueda, setBusqueda] = useState("")
    const [catFiltro, setCatFiltro] = useState("Todas")
    // La guía es configurable por tenant; arranca en su primera opción.
    const [metodoActivo, setMetodoActivo] = useState(0)
    const [agregado, setAgregado] = useState<string | null>(null)
    const [heroIndice, setHeroIndice] = useState(0)
    const [heroHover, setHeroHover] = useState(false)
    const [heroFocus, setHeroFocus] = useState(false)
    const heroPrecargadasRef = useRef<Set<string>>(new Set())
    const destacadasPrecargadasRef = useRef<Set<string>>(new Set())
    const heroRef = useRef<HTMLElement | null>(null)
    // La nav arranca oculta: el Hero ocupa toda la portada y la barra entra con
    // fade al salir de él (ver IntersectionObserver más abajo).
    const [navVisible, setNavVisible] = useState(false)

    // Fuentes propias de la plantilla: solo se piden si Editorial está activa.
    useEffect(() => {
        if (document.getElementById("css-editorial-fonts")) return
        const link = document.createElement("link")
        link.id = "css-editorial-fonts"
        link.rel = "stylesheet"
        link.href = FUENTES_EDITORIAL
        document.head.appendChild(link)
    }, [])

    // La nav se muestra cuando el Hero deja de estar en pantalla y se oculta al
    // volver a él. IntersectionObserver en vez de listener de scroll: se adapta
    // a cualquier altura de Hero y no ejecuta trabajo en cada frame. Si el
    // navegador no lo soporta, la nav queda visible (comportamiento anterior).
    useEffect(() => {
        const hero = heroRef.current
        if (!hero) return
        if (typeof IntersectionObserver === "undefined") {
            setNavVisible(true)
            return
        }
        const observador = new IntersectionObserver(
            ([entrada]) => setNavVisible(!entrada.isIntersecting),
            { rootMargin: "0px", threshold: 0 }
        )
        observador.observe(hero)
        return () => observador.disconnect()
    }, [])

    const esRestaurante = esGiroRestaurante(giro)
    const nombre = esRestaurante ? "menú" : "catálogo"
    const tituloVisible = tituloCatalogo(config.titulo, giro)
    // Frase propia del hero (mig 115): si está vacía cae al título del catálogo.
    const fraseHero = (config.frase_hero || "").trim() || tituloVisible
    const palabrasTitulo = fraseHero.trim().split(/\s+/).filter(Boolean)
    const marca = (config.empresa || tituloVisible).replace(/\s*·\s*Demo$/i, "").trim()
    const guia = normalizarEditorialGuia(config.editorial_guia)
    const guiaVisible = guia.mostrar && guia.opciones.length > 0
    const indiceMetodo = guia.opciones.length
        ? Math.min(Math.max(metodoActivo, 0), guia.opciones.length - 1)
        : 0
    const metodo = guia.opciones[indiceMetodo]
    const tituloSeccionCatalogo = (config.editorial_titulo_catalogo || "").trim() ||
        (esRestaurante ? "Menú" : "Catálogo")
    const anuncio = (config.anuncio_texto || "").trim()
    // Toda foto del catálogo (hero, cards y destacada) respeta la relación universal.
    const relacionCatalogo = relacionImagenCss(config.relacion_imagen)
    // Numérica (0.8, 1, 1.333) para calcular en CSS el ancho del hero según su
    // alto disponible sin huecos abajo.
    const relacionCatalogoNum = relacionImagenNumero(config.relacion_imagen)

    // Orden real del catálogo (secciones + orden manual) para elegir destacado
    // y para que el mosaico respete la misma secuencia que las demás plantillas.
    const ordenados = useMemo(() => {
        const secciones = construirSeccionesCatalogo(productos, categoriasPadre, ordenCategorias)
        const planos: ProductoPublico[] = []
        const vistos = new Set<string>()
        for (const sec of secciones) {
            for (const p of [...sec.productosDirectos, ...sec.subsecciones.flatMap(sub => sub.productos)]) {
                // Un producto puede vivir en varias categorías (p. ej. Promociones):
                // el mosaico lo muestra una sola vez en su primera aparición.
                if (vistos.has(p.producto)) continue
                vistos.add(p.producto)
                planos.push(p)
            }
        }
        // El mosaico es plano (sin encabezados de categoría): disponibles
        // primero y agotados al final en toda la vista y en cada filtro.
        return ordenarDisponiblesPrimero(
            planos.length ? planos : productos,
            config.controlar_inventario !== false,
        )
    }, [productos, categoriasPadre, ordenCategorias, config.controlar_inventario])

    // Producto del hero: disponibles (servicios/compuestos o con stock), con
    // foto preferentemente, ordenados por ranking de ventas y luego por el
    // orden actual del catálogo.
    const productosHeroe = useMemo(() => {
        const disponibles = ordenados.filter(p => {
            const sinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
            return sinStock || p.stock_total > 0
        })
        const conFoto = disponibles.filter(tieneFoto)
        const candidatos = conFoto.length ? conFoto : disponibles
        return candidatos
            .map((p, i) => ({ p, i }))
            .sort((a, b) => {
                const ra = a.p.ranking_ventas ?? Number.POSITIVE_INFINITY
                const rb = b.p.ranking_ventas ?? Number.POSITIVE_INFINITY
                if (ra !== rb) return ra - rb
                return a.i - b.i
            })
            .map(x => x.p)
    }, [ordenados])

    const heroPausado = heroHover || heroFocus
    useEffect(() => {
        setHeroIndice(0)
    }, [productosHeroe])

    // Precarga en segundo plano las siguientes fotos del Hero (misma URL
    // optimizada que usa el <img>) para que el cambio sea instantáneo.
    useEffect(() => {
        if (!productosHeroe.length) return
        const actual = heroIndice % productosHeroe.length
        for (let offset = 1; offset <= 2; offset++) {
            if (productosHeroe.length <= offset) break
            const siguiente = productosHeroe[(actual + offset) % productosHeroe.length]
            const url = urlFoto(siguiente.imagen, 1200)
            if (!url || heroPrecargadasRef.current.has(url)) continue
            heroPrecargadasRef.current.add(url)
            const img = new window.Image()
            img.decoding = "async"
            img.onerror = () => heroPrecargadasRef.current.delete(url)
            img.src = url
        }
    }, [productosHeroe, heroIndice])

    useEffect(() => {
        if (productosHeroe.length < 2 || heroPausado) return
        if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
        const timer = window.setInterval(() => {
            setHeroIndice(i => (i + 1) % productosHeroe.length)
        }, 7000)
        return () => window.clearInterval(timer)
    }, [productosHeroe, heroPausado])

    const categorias = useMemo(() => {
        if (config.mostrar_categorias === false) return []
        const set = new Set<string>()
        ordenados.forEach(p => (p.categoria || []).forEach(c => set.add(c)))
        return Array.from(set).sort((a, b) => {
            const oa = ordenCategorias?.[a]
            const ob = ordenCategorias?.[b]
            if (oa !== undefined && ob !== undefined && oa !== ob) return oa - ob
            if (oa !== undefined && ob === undefined) return -1
            if (oa === undefined && ob !== undefined) return 1
            return a.localeCompare(b, "es")
        })
    }, [ordenados, ordenCategorias, config.mostrar_categorias])

    // Primer producto de cada chip de categoría: es el que se pinta como
    // destacado al seleccionarlo. Se usa para precargar su foto y que el
    // cambio de categoría sea instantáneo.
    const destacadosPorCategoria = useMemo(() => {
        const mapa = new Map<string, ProductoPublico | undefined>()
        for (const cat of ["Todas", ...categorias]) {
            mapa.set(
                cat,
                ordenados.find(p => cat === "Todas" || (p.categoria || []).includes(cat))
            )
        }
        return mapa
    }, [ordenados, categorias])

    // Descarga la foto del destacado con la MISMA URL que usa la tarjeta
    // (900 px) para que quede en la caché del navegador antes del clic.
    const precargarFotoDestacado = useCallback((p?: ProductoPublico) => {
        if (!p || typeof window === "undefined") return
        const url = urlFoto(p.imagen, 900)
        if (!url || destacadasPrecargadasRef.current.has(url)) return
        destacadasPrecargadasRef.current.add(url)
        const img = new window.Image()
        img.decoding = "async"
        img.onerror = () => destacadasPrecargadasRef.current.delete(url)
        img.src = url
    }, [])

    // Precarga en tiempo ocioso el destacado de cada categoría (después del
    // render inicial para no competir con el Hero). Se omite con Ahorro de
    // datos activo.
    useEffect(() => {
        if (typeof window === "undefined") return
        const conexion = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
        if (conexion?.saveData) return
        let cancelado = false
        let temporizador: number | undefined
        let ocioso: number | undefined
        const ejecutar = () => {
            if (cancelado) return
            for (const p of destacadosPorCategoria.values()) precargarFotoDestacado(p)
        }
        if (typeof window.requestIdleCallback === "function") {
            ocioso = window.requestIdleCallback(ejecutar, { timeout: 2500 })
        } else {
            temporizador = window.setTimeout(ejecutar, 1200)
        }
        return () => {
            cancelado = true
            if (ocioso !== undefined && typeof window.cancelIdleCallback === "function") {
                window.cancelIdleCallback(ocioso)
            }
            if (temporizador !== undefined) window.clearTimeout(temporizador)
        }
    }, [destacadosPorCategoria, precargarFotoDestacado])

    const filtrados = useMemo(() => {
        const q = busqueda.trim().toLowerCase()
        return ordenados.filter(p => {
            const okTexto = !q ||
                p.producto.toLowerCase().includes(q) ||
                (p.descripcion || "").toLowerCase().includes(q)
            const okCat = catFiltro === "Todas" || (p.categoria || []).includes(catFiltro)
            return okTexto && okCat
        })
    }, [ordenados, busqueda, catFiltro])

    const heroProducto = productosHeroe.length
        ? productosHeroe[heroIndice % productosHeroe.length]
        : null
    const heroImagen = heroProducto ? urlFoto(heroProducto.imagen, 1200) : ""

    const destacado = filtrados[0]
    const resto = filtrados.slice(1)

    const agregarProducto = (p: ProductoPublico) => {
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        const agotado = !esSinStock && p.stock_total <= 0
        if (agotado) return
        if (!habilitada || (p.variaciones?.length ?? 0) > 0) {
            onAbrirProducto?.(p)
            return
        }
        const min = minPrecioDisponible(p)
        agregar({ producto: p.producto, precio: min.precio, imagen: p.imagen, sufijo_precio: p.sufijo_precio })
        setAgregado(p.producto)
        window.setTimeout(() => setAgregado(prev => (prev === p.producto ? null : prev)), 1200)
    }

    const renderPlus = (p: ProductoPublico, variante: "claro" | "oscuro" = "claro") => {
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        const agotado = !esSinStock && p.stock_total <= 0
        const listo = agregado === p.producto
        return (
            <button
                type="button"
                className={`ed-plus ed-plus--${variante}`}
                disabled={agotado}
                aria-label={listo ? `${p.producto} agregado al pedido` : `Agregar ${p.producto}`}
                onClick={e => { e.stopPropagation(); agregarProducto(p) }}
            >
                <Icon name={listo ? "Check" : "Plus"} size={18} />
            </button>
        )
    }

    const renderBadge = (p: ProductoPublico) => {
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        const agotado = !esSinStock && p.stock_total <= 0
        const ultimas = !esSinStock && p.stock_total > 0 && p.stock_total <= 5 && config.mostrar_stock !== false
        if (agotado) return <span className="ed-badge ed-badge--agotado">Agotado</span>
        if (ultimas) return <span className="ed-badge">¡Últimas {p.stock_total}!</span>
        return null
    }

    const renderInfo = (p: ProductoPublico, destacada = false, conDescripcion = true) => {
        const min = minPrecioDisponible(p)
        const cat = (p.categoria || [])[0] || ""
        return (
            <>
                <span className="ed-card-cat">{destacada ? `${cat} · Destacado` : cat}</span>
                <h3 className="ed-card-name">{p.producto}</h3>
                {conDescripcion && p.descripcion && <p className="ed-card-desc">{p.descripcion}</p>}
                <div className="ed-card-foot">
                    {config.mostrar_precios !== false ? (
                        <span className="ed-price">
                            {min.desde && <small>Desde </small>}
                            {fmtMoneda(min.precio)}
                        </span>
                    ) : <span />}
                    {renderPlus(p, destacada ? "oscuro" : "claro")}
                </div>
            </>
        )
    }

    // La franja infinita ya no muestra categorías: solo aparece si la barra de
    // anuncios está activa (anuncio_texto) y repite su texto.
    const repeticionesAnuncio = anuncio
        ? Math.max(2, Math.ceil(90 / Math.max(1, anuncio.length)))
        : 0
    const mitadMarquee = anuncio
        ? Array.from({ length: repeticionesAnuncio }, () => anuncio)
        : []
    const itemsMarquee = [...mitadMarquee, ...mitadMarquee]
    const ig = (contacto?.instagram || "").trim().replace(/^@/, "")

    const scrollA = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault()
        const reduce = typeof window !== "undefined" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    }

    return (
        <div
            className="ed-root"
            style={{
                "--ed-relacion": relacionCatalogo,
                "--ed-relacion-num": String(relacionCatalogoNum),
            } as React.CSSProperties}
        >
            <header className={`ed-nav${navVisible ? " is-visible" : ""}`}>
                <div className="ed-nav-inner">
                    <a className="ed-brand" href="#top" onClick={scrollA("top")}>
                        {config.logo && (
                            <img className="ed-brand-logo" src={urlFoto(config.logo, 96)} alt="" />
                        )}
                        <span>{marca}</span>
                    </a>
                    <nav className="ed-nav-links" aria-label="Secciones del catálogo">
                        <a href="#catalogo" onClick={scrollA("catalogo")}>{esRestaurante ? "Menú" : "Catálogo"}</a>
                        {guiaVisible && (
                            <a href="#molienda" onClick={scrollA("molienda")}>{guia.nav}</a>
                        )}
                        <a href="#contacto" onClick={scrollA("contacto")}>Contacto</a>
                    </nav>
                    {habilitada && (
                        <button type="button" className="ed-pedido-pill" onClick={() => setAbierta(true)}>
                            Mi pedido · {totalItems}
                        </button>
                    )}
                </div>
            </header>

            {/* Acceso flotante a la canasta mientras la nav está oculta sobre el
                Hero; se desvanece cuando la nav entra para no duplicar el botón. */}
            {habilitada && (
                <button
                    type="button"
                    className={`ed-pedido-flotante ed-mono${navVisible ? " is-oculta" : ""}`}
                    onClick={() => setAbierta(true)}
                    aria-hidden={navVisible || undefined}
                    tabIndex={navVisible ? -1 : undefined}
                >
                    <Icon name="ShoppingBasket" size={16} />
                    Mi pedido · {totalItems}
                </button>
            )}

            <section className="ed-hero" id="top" ref={heroRef}>
                <HeroTopografia />
                <div className="ed-hero-grid">
                    <div className="ed-hero-copy">
                        <p className="ed-eyebrow ed-mono">
                            {marca} · {nombre} · {productos.length} productos
                        </p>
                        <h1 className="ed-hero-title">
                            {palabrasTitulo.map((palabra, i) => (
                                <span
                                    key={`${palabra}-${i}`}
                                    className={i === palabrasTitulo.length - 1 && palabrasTitulo.length > 1 ? "ed-acento" : undefined}
                                >
                                    {palabra}
                                </span>
                            ))}
                        </h1>
                        {config.subtitulo && <p className="ed-hero-sub">{config.subtitulo}</p>}
                    </div>
                    <a className="ed-cta" href="#catalogo" onClick={scrollA("catalogo")}>
                        Explorar el {nombre} ↓
                    </a>
                    <figure
                        className={`ed-hero-figura${heroPausado ? " is-paused" : ""}`}
                        onMouseEnter={() => setHeroHover(true)}
                        onMouseLeave={() => setHeroHover(false)}
                        onFocus={() => setHeroFocus(true)}
                        onBlur={e => {
                            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeroFocus(false)
                        }}
                    >
                        {heroProducto && (
                            <button
                                type="button"
                                className="ed-hero-producto"
                                onClick={() => onAbrirProducto?.(heroProducto)}
                                aria-label={`Ver producto: ${heroProducto.producto}`}
                            >
                                <span
                                    className="ed-hero-img-wrap"
                                    key={heroProducto.producto}
                                    style={{ aspectRatio: relacionCatalogo }}
                                >
                                    {heroImagen ? (
                                        <img
                                            src={heroImagen}
                                            alt={heroProducto.producto}
                                            decoding="async"
                                            loading="eager"
                                            fetchPriority="high"
                                        />
                                    ) : (
                                        <span className="ed-hero-producto-placeholder" aria-hidden="true">
                                            <Icon name="Package" size={46} />
                                        </span>
                                    )}
                                </span>
                                <span className="ed-hero-producto-nombre ed-mono">{heroProducto.producto}</span>
                            </button>
                        )}
                    </figure>
                </div>
            </section>

            {anuncio && (
                <div className="ed-marquee" role="note" aria-label={anuncio}>
                    <div className="ed-marquee-track" aria-hidden="true">
                        {itemsMarquee.map((texto, i) => (
                            <span key={`${i}-${texto}`} className="ed-marquee-item">
                                {texto} <b>{"▲"}</b>
                            </span>
                        ))}
                    </div>
                </div>
            )}

            <section className="ed-cosecha" id="catalogo">
                <div className="ed-cosecha-head">
                    <h2>{tituloSeccionCatalogo}</h2>
                    <label className="ed-buscador">
                        <span className="ed-mono">{t("view.buscar_placeholder")}</span>
                        <input
                            type="search"
                            value={busqueda}
                            onChange={e => setBusqueda(e.target.value)}
                            placeholder={t("view.buscar_placeholder")}
                            aria-label={t("view.buscar_placeholder")}
                        />
                    </label>
                </div>

                {categorias.length > 1 && (
                    <div className="ed-chips" role="group" aria-label={t("view.categorias_del", { nombre: esRestaurante ? "menú" : "catálogo" })}>
                        {["Todas", ...categorias].map(cat => (
                            <button
                                key={cat}
                                type="button"
                                className={`ed-chip${catFiltro === cat ? " is-active" : ""}`}
                                aria-pressed={catFiltro === cat}
                                onClick={() => setCatFiltro(cat)}
                                onPointerEnter={() => {
                                    if (cat !== catFiltro) precargarFotoDestacado(destacadosPorCategoria.get(cat))
                                }}
                                onFocus={() => {
                                    if (cat !== catFiltro) precargarFotoDestacado(destacadosPorCategoria.get(cat))
                                }}
                            >
                                {cat === "Todas" ? t("comun.todas") : cat}
                            </button>
                        ))}
                    </div>
                )}

                {filtrados.length === 0 ? (
                    <p className="ed-empty">No hay productos que coincidan con tu búsqueda.</p>
                ) : (
                    <div className="ed-grid">
                        {destacado && (
                            <article
                                key={destacado.producto}
                                className="ed-card ed-card--destacada"
                                onClick={() => onAbrirProducto?.(destacado)}
                            >
                                <div className="ed-card-foto">
                                    {tieneFoto(destacado) ? (
                                        <img
                                            src={urlFoto(destacado.imagen, 900)}
                                            alt={destacado.producto}
                                            loading="eager"
                                        />
                                    ) : (
                                        <div className="ed-foto-vacia"><Icon name="Package" size={40} /></div>
                                    )}
                                    {renderBadge(destacado)}
                                </div>
                                <div className="ed-card-body">
                                    {renderInfo(destacado, true)}
                                </div>
                            </article>
                        )}
                        {resto.map(p => (
                            <article
                                key={p.producto}
                                className="ed-card"
                                onClick={() => onAbrirProducto?.(p)}
                            >
                                <div className="ed-card-foto">
                                    {tieneFoto(p) ? (
                                        <img src={urlFoto(p.imagen, 600)} alt={p.producto} loading="lazy" />
                                    ) : (
                                        <div className="ed-foto-vacia"><Icon name="Package" size={36} /></div>
                                    )}
                                    {renderBadge(p)}
                                    {/* Info sobre la foto: visible al hover/focus en escritorio y siempre en táctil */}
                                    <div className="ed-card-overlay">
                                        {renderInfo(p, false, false)}
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {guiaVisible && metodo && (
                <section className="ed-molienda" id="molienda">
                    <h2>{guia.titulo}</h2>
                    <div className="ed-molienda-grid">
                        <div className="ed-metodos" role="tablist" aria-label={`Opciones de ${guia.titulo}`}>
                            {guia.opciones.map((m, i) => (
                                <button
                                    key={`${m.nombre}-${i}`}
                                    type="button"
                                    role="tab"
                                    aria-selected={indiceMetodo === i}
                                    className={`ed-metodo${indiceMetodo === i ? " is-active" : ""}`}
                                    onClick={() => setMetodoActivo(i)}
                                >
                                    {m.nombre}
                                </button>
                            ))}
                        </div>
                        <div className="ed-molienda-panel" role="tabpanel">
                            <span className="ed-mono">{guia.etiqueta}</span>
                            <div className="ed-molidas">
                                {guia.resultados.map(r => (
                                    <span
                                        key={r}
                                        className={metodo.resultado === r ? "is-active" : undefined}
                                    >
                                        {r}
                                    </span>
                                ))}
                            </div>
                            {metodo.descripcion && <p>{metodo.descripcion}</p>}
                        </div>
                    </div>
                </section>
            )}

            <footer className="ed-footer" id="contacto">
                <div className="ed-pedido">
                    <p>
                        {habilitada
                            ? "Arma tu pedido y envíalo por WhatsApp."
                            : "Escríbenos para hacer tu pedido."}
                    </p>
                    <div className="ed-pedido-actions">
                        {habilitada && (
                            <button type="button" className="ed-cta" onClick={() => setAbierta(true)}>
                                Enviar pedido ({totalItems})
                            </button>
                        )}
                        {ig && (
                            <a
                                className="ed-social ed-mono"
                                href={`https://instagram.com/${encodeURIComponent(ig)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                Instagram
                            </a>
                        )}
                    </div>
                </div>
                <div className="ed-footer-bottom">
                    <span className="ed-footer-brand">{marca}</span>
                    <span className="ed-mono">{nombre} · {config.empresa || tituloVisible}</span>
                </div>
            </footer>
        </div>
    )
}
