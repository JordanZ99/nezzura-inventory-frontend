"use client"
// ==============================================================================
// src/components/CatalogoVitrina.tsx
// Plantilla "Vitrina": escaparate editorial de fotos grandes y tipografía fina.
// Full-page con nav translúcida, hero partido (titular serif + pieza destacada),
// capítulos por categoría (primera pieza grande + mosaico) y footer de cierre.
// Pensada para tiendas, boutiques y colecciones cuidadas.
// ==============================================================================

import { useEffect, useMemo, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import PortadaFondo from "@/components/catalogo/PortadaFondo"
import FilaProductos from "@/components/catalogo/FilaProductos"
import { resolverPortadaEstilo } from "@/lib/catalogo-portada"
import { useCanasta } from "@/hooks/useCanastaCatalogo"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"
import { useRevealCatalogo } from "@/hooks/useRevealCatalogo"
import { construirSeccionesCatalogo, minPrecioDisponible, ordenarDisponiblesPrimero } from "@/lib/catalogo-utils"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import { fmtMoneda } from "@/lib/formato"
import { esGiroRestaurante, tituloCatalogo } from "@/lib/nombre-catalogo"
import { relacionImagenCss } from "@/lib/relacion-imagen"
import type { CategoriaMetaPublica, ContactoNegocio, ProductoPublico } from "@/types"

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
    entrada?: boolean
}

function tieneFoto(p: ProductoPublico | undefined): boolean {
    return Boolean(p?.imagen && p.imagen !== "No hay foto")
}
function urlFoto(url: string | undefined, ancho: number): string {
    if (!url) return ""
    return optimizarImagenCloudinary(url, ancho)
}
function slugCategoria(nombre: string): string {
    return nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
}

interface GrupoSeccion { nombre?: string; productos: ProductoPublico[] }
interface SeccionVitrina { id: string; nombre: string; grupos: GrupoSeccion[]; total: number }

export default function CatalogoVitrina({
    config, giro, productos, ordenCategorias, categoriasPadre, categoriasMeta, contacto, onAbrirProducto, entrada = true,
}: Props) {
    const { t } = useCatalogoI18n()
    const { habilitada, totalItems, setAbierta, agregar } = useCanasta()
    const rootRef = useRef<HTMLDivElement | null>(null)
    const heroRef = useRef<HTMLElement | null>(null)
    const buscadorRef = useRef<HTMLInputElement | null>(null)
    const [busqueda, setBusqueda] = useState("")
    const [buscadorAbierto, setBuscadorAbierto] = useState(false)
    const [fija, setFija] = useState(false)
    const [agregado, setAgregado] = useState<string | null>(null)

    // Barra fija: transparente sobre el hero, papel translúcido al bajar.
    useEffect(() => {
        let raf = 0
        const medir = () => { raf = 0; setFija(window.scrollY > 48) }
        const onScroll = () => { if (!raf) raf = window.requestAnimationFrame(medir) }
        medir()
        window.addEventListener("scroll", onScroll, { passive: true })
        return () => { window.removeEventListener("scroll", onScroll); if (raf) window.cancelAnimationFrame(raf) }
    }, [])

    const esRestaurante = esGiroRestaurante(giro)
    const nombre = esRestaurante ? "menú" : "catálogo"
    const tituloVisible = tituloCatalogo(config.titulo, giro)
    const marca = (config.empresa || tituloVisible).replace(/\s*·\s*Demo$/i, "").trim()
    const logoUrl = config.logo ? urlFoto(config.logo, 96) : ""
    const anuncio = (config.anuncio_texto || "").trim()
    const mostrarPrecios = config.mostrar_precios !== false
    const mostrarCategorias = config.mostrar_categorias !== false
    const relacionCss = relacionImagenCss(config.relacion_imagen)

    const tituloCategoria = (cat: string) => (categoriasMeta?.[cat]?.titulo || "").trim() || cat

    // Titular del hero: frase propia (Editorial) > título del catálogo > marca.
    const frase = (config.frase_hero || "").trim() || (config.titulo || "").trim() || marca
    const palabrasHero = frase.split(/\s+/).filter(Boolean)

    const ordenados = useMemo(() => {
        const planos: ProductoPublico[] = []
        const vistos = new Set<string>()
        const arbol = construirSeccionesCatalogo(productos, categoriasPadre, ordenCategorias)
        for (const sec of arbol) {
            for (const p of [...sec.productosDirectos, ...sec.subsecciones.flatMap(s => s.productos)]) {
                if (vistos.has(p.producto)) continue
                vistos.add(p.producto)
                planos.push(p)
            }
        }
        return ordenarDisponiblesPrimero(planos.length ? planos : productos, config.controlar_inventario !== false)
    }, [productos, categoriasPadre, ordenCategorias, config.controlar_inventario])

    const secciones = useMemo<SeccionVitrina[]>(() => {
        if (!mostrarCategorias) return []
        const arbol = construirSeccionesCatalogo(ordenados, categoriasPadre, ordenCategorias)
        const usados = new Set<string>()
        const res: SeccionVitrina[] = []
        for (const sec of arbol) {
            const vistos = new Set<string>()
            const grupos: GrupoSeccion[] = []
            const push = (nombreGrupo: string | undefined, lista: ProductoPublico[]) => {
                const unicos = lista.filter(p => { if (vistos.has(p.producto)) return false; vistos.add(p.producto); return true })
                if (unicos.length) grupos.push({ nombre: nombreGrupo, productos: unicos })
            }
            push(undefined, sec.productosDirectos)
            for (const sub of sec.subsecciones) push(sub.nombre, sub.productos)
            const total = grupos.reduce((n, g) => n + g.productos.length, 0)
            if (!total) continue
            const base = `vt-${slugCategoria(sec.nombre) || "seccion"}`
            let id = base, n = 2
            while (usados.has(id)) id = `${base}-${n++}`
            usados.add(id)
            res.push({ id, nombre: sec.nombre, grupos, total })
        }
        return res
    }, [ordenados, categoriasPadre, ordenCategorias, mostrarCategorias])
    const usarSecciones = secciones.length > 1
    // Fondo de portada compartido (mig 120): 'auto' conserva el hero de firma.
    const portadaEstilo = resolverPortadaEstilo(config, "vitrina")

    // Pieza del hero: primera disponible con foto (orden de ventas/actual).
    const heroProducto = useMemo(() => {
        const disp = ordenados.filter(p => (p.tipo_producto !== undefined && p.tipo_producto !== "stock") || p.stock_total > 0)
        const conFoto = disp.filter(tieneFoto)
        const lista = (conFoto.length ? conFoto : disp)
        return lista.slice().sort((a, b) => (a.ranking_ventas ?? 1e9) - (b.ranking_ventas ?? 1e9))[0] || null
    }, [ordenados])

    const buscando = busqueda.trim().length > 0
    const filtrados = useMemo(() => {
        if (!buscando) return ordenados
        const q = busqueda.trim().toLowerCase()
        return ordenados.filter(p => p.producto.toLowerCase().includes(q) || (p.descripcion || "").toLowerCase().includes(q))
    }, [ordenados, busqueda, buscando])

    useRevealCatalogo(rootRef, [buscando, filtrados, secciones.length])

    const irA = (id: string) => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    }
    const scrollA = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => { e.preventDefault(); irA(id) }
    const abrirBuscador = () => {
        setBuscadorAbierto(true)
        window.setTimeout(() => buscadorRef.current?.focus(), 60)
        irA("catalogo")
    }

    const agregarProducto = (p: ProductoPublico) => {
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        if (!esSinStock && p.stock_total <= 0) return
        if (!habilitada || (p.variaciones?.length ?? 0) > 0) { onAbrirProducto?.(p); return }
        const min = minPrecioDisponible(p)
        agregar({ producto: p.producto, precio: min.precio, imagen: p.imagen, sufijo_precio: p.sufijo_precio })
        setAgregado(p.producto)
        window.setTimeout(() => setAgregado(prev => (prev === p.producto ? null : prev)), 1200)
    }

    const renderBadge = (p: ProductoPublico) => {
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        const agotado = !esSinStock && p.stock_total <= 0
        const ultimas = !esSinStock && p.stock_total > 0 && p.stock_total <= 5 && config.mostrar_stock !== false
        if (agotado) return <span className="vt-badge vt-badge--agotado">{t("comun.agotado")}</span>
        if (ultimas) return <span className="vt-badge">{t("comun.ultimas", { n: p.stock_total })}</span>
        return null
    }

    const renderPrecio = (p: ProductoPublico) => {
        if (!mostrarPrecios) return <span />
        const min = minPrecioDisponible(p)
        return (
            <span className="vt-precio">
                {min.desde && <small>{t("comun.desde")} </small>}
                {fmtMoneda(min.precio)}
            </span>
        )
    }

    const plusBtn = (p: ProductoPublico) => {
        const listo = agregado === p.producto
        return (
            <button
                type="button"
                className="vt-plus"
                aria-label={listo ? t("comun.agregado") : t("comun.agregar_producto_canasta", { producto: p.producto })}
                onClick={e => { e.stopPropagation(); agregarProducto(p) }}
            >
                <Icon name={listo ? "Check" : "Plus"} size={16} />
            </button>
        )
    }

    const renderCard = (p: ProductoPublico, grande = false, idx = 0) => {
        const cat = (p.categoria || [])[0] || ""
        return (
            <article
                key={p.producto}
                className={`vt-card${grande ? " vt-card--grande" : ""}`}
                data-reveal
                style={{ "--i": Math.min(idx, 5) } as React.CSSProperties}
                onClick={() => onAbrirProducto?.(p)}
            >
                <div className="vt-card-foto">
                    {tieneFoto(p) ? (
                        <img src={urlFoto(p.imagen, grande ? 1100 : 700)} alt={p.producto} loading="lazy" decoding="async" />
                    ) : (
                        <div className="vt-foto-vacia"><Icon name="Package" size={34} /></div>
                    )}
                    {renderBadge(p)}
                    <span className="vt-card-ver ed-mono"><Icon name="ArrowUpRight" size={15} /></span>
                </div>
                <div className="vt-card-body">
                    {cat && mostrarCategorias && <span className="vt-card-cat">{tituloCategoria(cat)}</span>}
                    <div className="vt-card-fila">
                        <h3 className="vt-card-nombre">{p.producto}</h3>
                        {renderPrecio(p)}
                    </div>
                    {grande && p.descripcion && <p className="vt-card-desc">{p.descripcion}</p>}
                    <div className="vt-card-accion">{plusBtn(p)}</div>
                </div>
            </article>
        )
    }

    // Capítulos: la primera pieza se agranda cuando la categoría tiene 3+ piezas.
    const renderSeccion = (sec: SeccionVitrina, i: number) => {
        const nota = (categoriasMeta?.[sec.nombre]?.nota || "").trim()
        let contador = 0
        // Modo "Filas" (mig 121): cada grupo es un carril horizontal y
        // "Ver todos" lo expande a la rejilla original (con pieza grande).
        const enFilas = Boolean(config.secciones_filas) && !buscando
        return (
            <section key={sec.id} id={sec.id} className="vt-sec" aria-labelledby={`${sec.id}-t`}>
                <header className="vt-sec-head" data-reveal>
                    <div className="vt-sec-titulo-wrap">
                        <span className="vt-sec-num ed-mono">{String(i + 1).padStart(2, "0")}</span>
                        <h2 id={`${sec.id}-t`} className="vt-sec-titulo">{tituloCategoria(sec.nombre)}</h2>
                    </div>
                    {nota && <p className="vt-sec-nota">{nota}</p>}
                    <span className="vt-sec-cuenta ed-mono">{t("comun.productos", { n: sec.total })}</span>
                </header>
                {sec.grupos.map((g, gi) => {
                    const grande = g.productos.length >= 3
                    return (
                        <div key={g.nombre ?? `g-${gi}`} className="vt-grupo">
                            {g.nombre && <h3 className="vt-subtitulo" data-reveal>{tituloCategoria(g.nombre)}</h3>}
                            {enFilas ? (
                                <FilaProductos
                                    etiqueta={g.nombre ? tituloCategoria(g.nombre) : tituloCategoria(sec.nombre)}
                                    items={g.productos}
                                    gridClassName="vt-grid"
                                    renderFila={(p, idx) => renderCard(p, false, idx)}
                                    renderGrid={(p, idx) => renderCard(p, grande && idx === 0, idx)}
                                />
                            ) : (
                                <div className="vt-grid">
                                    {g.productos.map(p => {
                                        const idx = contador++
                                        return renderCard(p, grande && idx === 0, idx)
                                    })}
                                </div>
                            )}
                        </div>
                    )
                })}
            </section>
        )
    }

    const contactoItems = useMemo(() => {
        const c = contacto
        if (!c) return [] as { k: string; label: string; href: string }[]
        const out: { k: string; label: string; href: string }[] = []
        const tel = (c.telefono || "").trim()
        if (tel) out.push({ k: "tel", label: tel, href: `tel:${tel.replace(/[^\d+]/g, "")}` })
        const correo = (c.correo || "").trim()
        if (correo) out.push({ k: "mail", label: correo, href: `mailto:${correo}` })
        const ig = (c.instagram || "").trim().replace(/^@/, "")
        if (ig) out.push({ k: "ig", label: `@${ig}`, href: `https://instagram.com/${encodeURIComponent(ig)}` })
        const web = (c.sitio_web || "").trim()
        if (web) out.push({ k: "web", label: web.replace(/^https?:\/\//i, "").replace(/\/$/, ""), href: /^https?:\/\//i.test(web) ? web : `https://${web}` })
        return out
    }, [contacto])

    const heroMin = heroProducto ? minPrecioDisponible(heroProducto) : null

    return (
        <div
            ref={rootRef}
            className={`cat-vitrina${entrada ? " is-listo" : ""}`}
            data-portada={portadaEstilo}
            style={{ "--vt-relacion": relacionCss } as React.CSSProperties}
        >
            {/* ── Nav fija ── */}
            <header className={`vt-nav${fija ? " is-fija" : ""}`}>
                <div className="vt-nav-inner">
                    <a className="vt-brand" href="#top" onClick={scrollA("top")}>
                        {logoUrl && <img className="vt-brand-logo" src={logoUrl} alt="" />}
                        <span className="vt-brand-nombre">{marca}</span>
                    </a>
                    <nav className="vt-nav-links" aria-label={t("editorial.indice")}>
                        <a href="#catalogo" onClick={scrollA("catalogo")}>{esRestaurante ? "Menú" : "Catálogo"}</a>
                        {usarSecciones && secciones.slice(0, 3).map(sec => (
                            <a key={sec.id} href={`#${sec.id}`} onClick={scrollA(sec.id)}>{tituloCategoria(sec.nombre)}</a>
                        ))}
                    </nav>
                    <div className="vt-nav-acciones">
                        <button type="button" className="vt-icon-btn" onClick={abrirBuscador} aria-label={t("nav.buscar")} title={t("nav.buscar")}>
                            <Icon name="Search" size={17} />
                        </button>
                        {habilitada && (
                            <button type="button" className={`vt-bolsa${totalItems > 0 ? " is-con-items" : ""}`} onClick={() => setAbierta(true)}>
                                {t("editorial.mi_pedido", { n: totalItems })}
                            </button>
                        )}
                    </div>
                </div>
                {buscadorAbierto && (
                    <div className="vt-buscador">
                        <Icon name="Search" size={18} />
                        <input
                            ref={buscadorRef}
                            type="search"
                            value={busqueda}
                            onChange={e => setBusqueda(e.target.value)}
                            placeholder={t("view.buscar_placeholder")}
                            aria-label={t("view.buscar_placeholder")}
                        />
                        <button type="button" onClick={() => { setBusqueda(""); setBuscadorAbierto(false) }} aria-label={t("comun.cerrar")}>
                            <Icon name="X" size={18} />
                        </button>
                    </div>
                )}
            </header>

            {/* ── Hero: editorial partido ── */}
            <section className="vt-hero" id="top" ref={heroRef} aria-labelledby="vt-hero-titulo">
                <PortadaFondo estilo={portadaEstilo} config={config} />
                <div className="vt-hero-grid">
                    <div className="vt-hero-copy">
                        <p className="vt-kicker" data-hero>{anuncio || t("comun.productos", { n: ordenados.length })}</p>
                        <h1 className="vt-hero-titulo" id="vt-hero-titulo">
                            {palabrasHero.map((palabra, i) => (
                                <span key={`${palabra}-${i}`} className={i === palabrasHero.length - 1 && palabrasHero.length > 1 ? "vt-italica" : undefined}>
                                    {palabra}{" "}
                                </span>
                            ))}
                        </h1>
                        {config.subtitulo && <p className="vt-hero-sub" data-hero>{config.subtitulo}</p>}
                        <div className="vt-hero-acciones" data-hero>
                            <a className="vt-cta" href="#catalogo" onClick={scrollA("catalogo")}>
                                {t("editorial.explorar", { nombre })} <Icon name="ArrowDown" size={16} />
                            </a>
                            {habilitada && totalItems > 0 && (
                                <button type="button" className="vt-cta vt-cta--linea" onClick={() => setAbierta(true)}>
                                    {t("editorial.enviar_pedido", { n: totalItems })}
                                </button>
                            )}
                        </div>
                    </div>
                    {heroProducto && (
                        <figure className="vt-hero-fig" data-hero>
                            <button type="button" className="vt-hero-pieza" onClick={() => onAbrirProducto?.(heroProducto)}>
                                <span className="vt-hero-foto" style={{ aspectRatio: relacionCss }}>
                                    {tieneFoto(heroProducto) ? (
                                        <img src={urlFoto(heroProducto.imagen, 1200)} alt={heroProducto.producto} loading="eager" fetchPriority="high" />
                                    ) : (
                                        <span className="vt-foto-vacia"><Icon name="Package" size={40} /></span>
                                    )}
                                </span>
                                <span className="vt-hero-pie">
                                    <span className="vt-hero-nombre">{heroProducto.producto}</span>
                                    {mostrarPrecios && heroMin && (
                                        <span className="vt-precio">{heroMin.desde && <small>{t("comun.desde")} </small>}{fmtMoneda(heroMin.precio)}</span>
                                    )}
                                </span>
                            </button>
                            <span className="vt-hero-sello ed-mono">{t("editorial.destacado")}</span>
                        </figure>
                    )}
                </div>
                <div className="vt-hero-pie-barra">
                    <a className="vt-scroll ed-mono" href="#catalogo" onClick={scrollA("catalogo")}>
                        <span className="vt-scroll-linea" aria-hidden="true" /> {t("editorial.desliza")}
                    </a>
                    <span className="vt-hero-datos ed-mono">
                        {t("comun.productos", { n: ordenados.length })}{secciones.length > 1 ? ` · ${t("comun.categorias", { n: secciones.length })}` : ""}
                    </span>
                </div>
            </section>

            {/* ── Catálogo ── */}
            <main className="vt-main" id="catalogo">
                {buscando ? (
                    <section className="vt-resultados">
                        <div className="vt-resultados-head">
                            <h2 className="vt-sec-titulo">{t("editorial.resultados")}</h2>
                            <span className="ed-mono vt-sec-cuenta">{t("comun.productos", { n: filtrados.length })}</span>
                        </div>
                        {filtrados.length === 0 ? (
                            <p className="vt-vacio">{t("editorial.sin_resultados")}</p>
                        ) : (
                            <div className="vt-grid">{filtrados.map((p, i) => renderCard(p, false, i))}</div>
                        )}
                    </section>
                ) : ordenados.length === 0 ? (
                    <p className="vt-vacio">{t("comun.sin_resultados")}</p>
                ) : usarSecciones ? (
                    secciones.map(renderSeccion)
                ) : (
                    <div className="vt-grid">{ordenados.map((p, i) => renderCard(p, i === 0, i))}</div>
                )}
            </main>

            {/* ── Footer ── */}
            <footer className="vt-footer" id="contacto">
                <div className="vt-footer-top">
                    <p className="vt-footer-marca">{marca}</p>
                    <p className="vt-footer-frase">{config.subtitulo || tituloVisible}</p>
                </div>
                <div className="vt-footer-grid">
                    {contactoItems.length > 0 && (
                        <ul className="vt-footer-contacto">
                            {contactoItems.map(it => (
                                <li key={it.k}><a href={it.href} target={it.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{it.label}</a></li>
                            ))}
                        </ul>
                    )}
                    <div className="vt-footer-actions">
                        {habilitada && (
                            <button type="button" className="vt-cta vt-cta--claro" onClick={() => setAbierta(true)}>
                                {t("editorial.enviar_pedido", { n: totalItems })}
                            </button>
                        )}
                        <a className="vt-footer-link ed-mono" href="#top" onClick={scrollA("top")}>Volver arriba ↑</a>
                    </div>
                </div>
                <div className="vt-footer-bottom ed-mono">
                    <span>{marca}</span>
                    <span>{nombre} · {t("comun.productos", { n: ordenados.length })}</span>
                </div>
            </footer>
        </div>
    )
}
