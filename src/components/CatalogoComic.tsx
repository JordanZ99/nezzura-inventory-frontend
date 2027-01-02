"use client"
// ==============================================================================
// src/components/CatalogoComic.tsx
// Plantilla "Comic": catálogo full-page neobrutalista y juguetón. Cinta de
// anuncios en movimiento, bloques de color con bordes gruesos y sombra dura,
// stickers rotados y tipografía condensada pesada. Para regalos,
// coleccionables, snacks y marcas jóvenes.
// ==============================================================================

import { useMemo, useRef, useState } from "react"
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
interface SeccionComic { id: string; nombre: string; grupos: GrupoSeccion[]; total: number }

export default function CatalogoComic({
    config, giro, productos, ordenCategorias, categoriasPadre, categoriasMeta, contacto, onAbrirProducto, entrada = true,
}: Props) {
    const { t } = useCatalogoI18n()
    const { habilitada, totalItems, setAbierta, agregar } = useCanasta()
    const rootRef = useRef<HTMLDivElement | null>(null)
    const buscadorRef = useRef<HTMLInputElement | null>(null)
    const [busqueda, setBusqueda] = useState("")
    const [buscadorAbierto, setBuscadorAbierto] = useState(false)
    const [agregado, setAgregado] = useState<string | null>(null)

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

    const secciones = useMemo<SeccionComic[]>(() => {
        if (!mostrarCategorias) return []
        const arbol = construirSeccionesCatalogo(ordenados, categoriasPadre, ordenCategorias)
        const usados = new Set<string>()
        const res: SeccionComic[] = []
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
            const base = `cm-${slugCategoria(sec.nombre) || "seccion"}`
            let id = base, n = 2
            while (usados.has(id)) id = `${base}-${n++}`
            usados.add(id)
            res.push({ id, nombre: sec.nombre, grupos, total })
        }
        return res
    }, [ordenados, categoriasPadre, ordenCategorias, mostrarCategorias])
    const usarSecciones = secciones.length > 1
    // Fondo de portada compartido (mig 120): 'auto' conserva el hero de firma.
    const portadaEstilo = resolverPortadaEstilo(config, "comic")

    const heroProducto = useMemo(() => {
        const disp = ordenados.filter(p => (p.tipo_producto !== undefined && p.tipo_producto !== "stock") || p.stock_total > 0)
        const conFoto = disp.filter(tieneFoto)
        return (conFoto.length ? conFoto : disp)[0] || null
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

    const agregarProducto = (p: ProductoPublico) => {
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        if (!esSinStock && p.stock_total <= 0) return
        if (!habilitada || (p.variaciones?.length ?? 0) > 0) { onAbrirProducto?.(p); return }
        const min = minPrecioDisponible(p)
        agregar({ producto: p.producto, precio: min.precio, imagen: p.imagen, sufijo_precio: p.sufijo_precio })
        setAgregado(p.producto)
        window.setTimeout(() => setAgregado(prev => (prev === p.producto ? null : prev)), 1200)
    }

    // Cinta superior: anuncio configurado o nombres de categoría repetidos.
    const cintaItems = useMemo(() => {
        const base: string[] = []
        if (anuncio) base.push(anuncio)
        for (const s of (usarSecciones ? secciones : [])) base.push(tituloCategoria(s.nombre))
        if (!base.length) base.push(marca, nombre)
        const rep = Math.max(2, Math.ceil(8 / base.length))
        const mitad = Array.from({ length: rep }, () => base).flat()
        return [...mitad, ...mitad]
    }, [anuncio, secciones, usarSecciones, categoriasMeta, marca, nombre])

    const renderBadge = (p: ProductoPublico) => {
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        const agotado = !esSinStock && p.stock_total <= 0
        const ultimas = !esSinStock && p.stock_total > 0 && p.stock_total <= 5 && config.mostrar_stock !== false
        if (agotado) return <span className="cm-sticker cm-sticker--agotado">{t("comun.agotado")}</span>
        if (ultimas) return <span className="cm-sticker">{t("comun.ultimas", { n: p.stock_total })}</span>
        return null
    }

    const renderPrecio = (p: ProductoPublico) => {
        if (!mostrarPrecios) return <span />
        const min = minPrecioDisponible(p)
        return (
            <span className="cm-precio">
                {min.desde && <small>{t("comun.desde")} </small>}
                {fmtMoneda(min.precio)}
            </span>
        )
    }

    const renderCard = (p: ProductoPublico, idx: number, top = false) => {
        const cat = (p.categoria || [])[0] || ""
        const listo = agregado === p.producto
        return (
            <article
                key={p.producto}
                className={`cm-card${top ? " cm-card--top" : ""}`}
                data-reveal
                style={{ "--i": Math.min(idx, 5), "--rot": `${idx % 2 === 0 ? -1.2 : 1.1}deg` } as React.CSSProperties}
                onClick={() => onAbrirProducto?.(p)}
            >
                <div className="cm-card-foto" style={{ aspectRatio: relacionCss }}>
                    {tieneFoto(p) ? (
                        <img src={urlFoto(p.imagen, 700)} alt={p.producto} loading="lazy" decoding="async" />
                    ) : (
                        <div className="cm-foto-vacia"><Icon name="Package" size={38} /></div>
                    )}
                    {renderBadge(p)}
                    {top && <span className="cm-sticker cm-sticker--top">★ TOP</span>}
                </div>
                <div className="cm-card-body">
                    {cat && <span className="cm-card-cat">{tituloCategoria(cat)}</span>}
                    <h3 className="cm-card-nombre">{p.producto}</h3>
                    <div className="cm-card-foot">
                        {renderPrecio(p)}
                        <button
                            type="button"
                            className={`cm-add${listo ? " is-listo" : ""}`}
                            aria-label={listo ? t("comun.agregado") : t("comun.agregar_producto_canasta", { producto: p.producto })}
                            onClick={e => { e.stopPropagation(); agregarProducto(p) }}
                        >
                            <Icon name={listo ? "Check" : "Plus"} size={17} />
                            {listo ? t("comun.agregado") : "+"}
                        </button>
                    </div>
                </div>
            </article>
        )
    }

    const renderSeccion = (sec: SeccionComic, i: number) => {
        const nota = (categoriasMeta?.[sec.nombre]?.nota || "").trim()
        let contador = 0
        // Modo "Filas" (mig 121): cada grupo es un carril horizontal; "Ver
        // todos" lo expande a la rejilla original con su tarjeta TOP.
        const enFilas = Boolean(config.secciones_filas) && !buscando
        return (
            <section key={sec.id} id={sec.id} className="cm-sec" aria-labelledby={`${sec.id}-t`}>
                <header className="cm-sec-head" data-reveal>
                    <span className="cm-sec-num">{String(i + 1).padStart(2, "0")}</span>
                    <div className="cm-sec-tit-wrap">
                        <h2 id={`${sec.id}-t`} className="cm-sec-titulo">{tituloCategoria(sec.nombre)}</h2>
                        {nota && <p className="cm-sec-nota">{nota}</p>}
                    </div>
                    <span className="cm-sec-cuenta">{t("comun.productos", { n: sec.total })}</span>
                </header>
                {sec.grupos.map((g, gi) => (
                    <div key={g.nombre ?? `g-${gi}`} className="cm-grupo">
                        {g.nombre && <h3 className="cm-subtitulo" data-reveal><span>{tituloCategoria(g.nombre)}</span></h3>}
                        {enFilas ? (
                            <FilaProductos
                                etiqueta={g.nombre ? tituloCategoria(g.nombre) : tituloCategoria(sec.nombre)}
                                items={g.productos}
                                gridClassName="cm-grid"
                                renderFila={(p, idx) => renderCard(p, idx)}
                                renderGrid={(p, idx) => renderCard(p, idx, idx === 0 && g.productos.length >= 2)}
                            />
                        ) : (
                            <div className="cm-grid">
                                {g.productos.map(p => {
                                    const idx = contador++
                                    return renderCard(p, idx, idx === 0 && g.productos.length >= 2)
                                })}
                            </div>
                        )}
                    </div>
                ))}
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
        const maps = (c.maps || "").trim()
        if (maps) out.push({ k: "maps", label: t("view.ubicacion"), href: /^https?:\/\//i.test(maps) ? maps : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(maps)}` })
        return out
    }, [contacto, t])

    const heroMin = heroProducto ? minPrecioDisponible(heroProducto) : null

    return (
        <div ref={rootRef} className={`cat-comic${entrada ? " is-listo" : ""}`} data-portada={portadaEstilo}>
            {/* ── Cabecera fija: cinta + nav ── */}
            <header className="cm-header">
                <div className="cm-cinta" aria-hidden="true">
                    <div className="cm-cinta-track" style={{ animationDuration: `${Math.min(60, Math.max(18, cintaItems.length * 2.2))}s` }}>
                        {cintaItems.map((txt, i) => (
                            <span key={`${i}-${txt}`} className="cm-cinta-item">{txt} <b>✦</b></span>
                        ))}
                    </div>
                </div>
                <div className="cm-nav">
                    <a className="cm-brand" href="#top" onClick={scrollA("top")}>
                        {logoUrl ? <img src={logoUrl} alt="" /> : <span className="cm-brand-caja">{marca.slice(0, 1)}</span>}
                        <span>{marca}</span>
                    </a>
                    <nav className="cm-links" aria-label={t("editorial.indice")}>
                        <a href="#catalogo" onClick={scrollA("catalogo")}>{esRestaurante ? "Menú" : "Catálogo"}</a>
                        {usarSecciones && secciones.slice(0, 3).map(s => (
                            <a key={s.id} href={`#${s.id}`} onClick={scrollA(s.id)}>{tituloCategoria(s.nombre)}</a>
                        ))}
                    </nav>
                    <div className="cm-nav-acciones">
                        <button type="button" className="cm-icono" onClick={() => { setBuscadorAbierto(v => !v); window.setTimeout(() => buscadorRef.current?.focus(), 60) }} aria-label={t("nav.buscar")}>
                            <Icon name="Search" size={17} />
                        </button>
                        {habilitada && (
                            <button type="button" className={`cm-bolsa${totalItems > 0 ? " is-con-items" : ""}`} onClick={() => setAbierta(true)}>
                                <Icon name="ShoppingBasket" size={16} /> {totalItems}
                            </button>
                        )}
                    </div>
                </div>
                {buscadorAbierto && (
                    <div className="cm-busca">
                        <input
                            ref={buscadorRef}
                            type="search"
                            value={busqueda}
                            onChange={e => setBusqueda(e.target.value)}
                            placeholder={t("view.buscar_placeholder")}
                            aria-label={t("view.buscar_placeholder")}
                        />
                        <button type="button" onClick={() => { setBusqueda(""); setBuscadorAbierto(false) }} aria-label={t("comun.cerrar")}><Icon name="X" size={18} /></button>
                    </div>
                )}
            </header>

            {/* ── Hero ── */}
            <section className="cm-hero" id="top" aria-labelledby="cm-hero-titulo">
                <PortadaFondo estilo={portadaEstilo} config={config} />
                <div className="cm-hero-grid">
                    <div className="cm-hero-copy">
                        <span className="cm-etiqueta">{t("comun.productos", { n: ordenados.length })} {usarSecciones ? `· ${t("comun.categorias", { n: secciones.length })}` : ""}</span>
                        <h1 id="cm-hero-titulo" className="cm-hero-titulo">
                            {palabrasHero.map((palabra, i) => (
                                <span key={`${palabra}-${i}`} className={i === palabrasHero.length - 1 && palabrasHero.length > 1 ? "cm-resalta" : undefined}>{palabra} </span>
                            ))}
                        </h1>
                        {config.subtitulo && <p className="cm-hero-sub">{config.subtitulo}</p>}
                        <div className="cm-hero-acciones">
                            <a className="cm-btn cm-btn--grande" href="#catalogo" onClick={scrollA("catalogo")}>
                                {t("editorial.explorar", { nombre })} <Icon name="ArrowDown" size={18} />
                            </a>
                            {habilitada && totalItems > 0 && (
                                <button type="button" className="cm-btn cm-btn--linea" onClick={() => setAbierta(true)}>
                                    {t("editorial.enviar_pedido", { n: totalItems })}
                                </button>
                            )}
                        </div>
                    </div>
                    {heroProducto && (
                        <figure className="cm-hero-fig">
                            <button type="button" className="cm-hero-pieza" onClick={() => onAbrirProducto?.(heroProducto)}>
                                <span className="cm-hero-foto" style={{ aspectRatio: relacionCss }}>
                                    {tieneFoto(heroProducto) ? (
                                        <img src={urlFoto(heroProducto.imagen, 1000)} alt={heroProducto.producto} loading="eager" fetchPriority="high" />
                                    ) : (
                                        <span className="cm-foto-vacia"><Icon name="Package" size={44} /></span>
                                    )}
                                </span>
                                <span className="cm-hero-nombre">{heroProducto.producto}</span>
                            </button>
                            {mostrarPrecios && heroMin && (
                                <span className="cm-sello-precio">
                                    {heroMin.desde && <small>{t("comun.desde")} </small>}{fmtMoneda(heroMin.precio)}
                                </span>
                            )}
                            <span className="cm-sticker cm-sticker--hero">{t("editorial.destacado")}</span>
                        </figure>
                    )}
                </div>
                <div className="cm-hero-pie">
                    <a className="cm-scroll" href="#catalogo" onClick={scrollA("catalogo")}>{t("editorial.desliza")} ↓</a>
                    <span className="cm-hero-datos">{marca} · {tituloVisible}</span>
                </div>
            </section>

            {/* ── Catálogo ── */}
            <main className="cm-main" id="catalogo">
                {buscando ? (
                    <section className="cm-resultados">
                        <header className="cm-sec-head" data-reveal>
                            <div className="cm-sec-tit-wrap">
                                <h2 className="cm-sec-titulo">{t("editorial.resultados")}</h2>
                                <p className="cm-sec-nota">{t("comun.productos", { n: filtrados.length })}</p>
                            </div>
                        </header>
                        {filtrados.length === 0
                            ? <p className="cm-vacio">{t("editorial.sin_resultados")}</p>
                            : <div className="cm-grid">{filtrados.map((p, i) => renderCard(p, i))}</div>}
                    </section>
                ) : ordenados.length === 0 ? (
                    <p className="cm-vacio">{t("comun.sin_resultados")}</p>
                ) : usarSecciones ? (
                    secciones.map(renderSeccion)
                ) : (
                    <div className="cm-grid">{ordenados.map((p, i) => renderCard(p, i))}</div>
                )}
            </main>

            {/* ── Footer ── */}
            <footer className="cm-footer" id="contacto">
                <div className="cm-footer-marca" aria-hidden="true">{marca}</div>
                <div className="cm-footer-grid">
                    <div className="cm-footer-caja">
                        <p className="cm-footer-frase">{habilitada ? t("editorial.pedido_texto") : t("editorial.pedido_texto_sin")}</p>
                        {habilitada && (
                            <button type="button" className="cm-btn cm-btn--grande" onClick={() => setAbierta(true)}>
                                {t("editorial.enviar_pedido", { n: totalItems })}
                            </button>
                        )}
                    </div>
                    {contactoItems.length > 0 && (
                        <ul className="cm-footer-contacto">
                            {contactoItems.map(it => (
                                <li key={it.k}><a href={it.href} target={it.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{it.label}</a></li>
                            ))}
                        </ul>
                    )}
                </div>
                <div className="cm-footer-bottom">
                    <span>{marca}</span>
                    <span>{nombre} · {t("comun.productos", { n: ordenados.length })}</span>
                </div>
            </footer>
        </div>
    )
}
