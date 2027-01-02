"use client"
// ==============================================================================
// src/components/CatalogoCarta.tsx
// Plantilla "Carta": menú impreso a pantalla completa sobre papel cálido.
// Portada con monograma, índice pegajoso de secciones, renglones con puntos
// guía, variaciones como renglones, notas públicas por categoría y cierre.
// `carta_fotos` añade miniaturas a los platillos que tienen foto.
// ==============================================================================

import { useEffect, useMemo, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import { useCanasta } from "@/hooks/useCanastaCatalogo"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"
import { useRevealCatalogo } from "@/hooks/useRevealCatalogo"
import { construirSeccionesCatalogo, minPrecioDisponible, ordenarDisponiblesPrimero } from "@/lib/catalogo-utils"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import { fmtMoneda } from "@/lib/formato"
import { esGiroRestaurante, tituloCatalogo } from "@/lib/nombre-catalogo"
import { relacionImagenCss } from "@/lib/relacion-imagen"
import type { CategoriaMetaPublica, ContactoNegocio, ProductoPublico } from "@/types"

const FUENTES_CARTA =
    "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Jost:wght@400;500;600&display=swap"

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
function fmtPrecioCarta(valor: number): string {
    const texto = fmtMoneda(valor)
    return Number.isInteger(valor) ? texto.replace(/\.00$/, "") : texto
}
function slugCategoria(nombre: string): string {
    return nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
}

interface SeccionCarta {
    id: string
    clave: string
    titulo: string
    nota: string
    itemsDirectos: ProductoPublico[]
    subsecciones: { clave: string; titulo: string; nota: string; items: ProductoPublico[] }[]
    total: number
}

export default function CatalogoCarta({
    config, giro, productos, ordenCategorias, categoriasPadre, categoriasMeta, contacto, onAbrirProducto, entrada = true,
}: Props) {
    const { t } = useCatalogoI18n()
    const { habilitada, totalItems, setAbierta } = useCanasta()
    const rootRef = useRef<HTMLDivElement | null>(null)
    const buscadorRef = useRef<HTMLInputElement | null>(null)
    const [busqueda, setBusqueda] = useState("")
    const [buscadorAbierto, setBuscadorAbierto] = useState(false)
    const [seccionActiva, setSeccionActiva] = useState("")

    useEffect(() => {
        if (document.getElementById("css-carta-fonts")) return
        const link = document.createElement("link")
        link.id = "css-carta-fonts"
        link.rel = "stylesheet"
        link.href = FUENTES_CARTA
        document.head.appendChild(link)
    }, [])

    const esRestaurante = esGiroRestaurante(giro)
    const nombre = esRestaurante ? "menú" : "catálogo"
    const tituloVisible = tituloCatalogo(config.titulo, giro)
    const marca = (config.empresa || tituloVisible).replace(/\s*·\s*Demo$/i, "").trim()
    const logoUrl = config.logo ? urlFoto(config.logo, 200) : ""
    const iniciales = marca.split(/\s+/).slice(0, 2).map(p => p[0] || "").join("").toUpperCase()
    const conFotos = config.carta_fotos === true
    const mostrarPrecios = config.mostrar_precios !== false
    const relacionCss = relacionImagenCss(config.relacion_imagen)
    const mensajeCierre = (config.mensaje_cierre || "").trim()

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

    const secciones = useMemo<SeccionCarta[]>(() => {
        if (config.mostrar_categorias === false) return []
        const arbol = construirSeccionesCatalogo(ordenados, categoriasPadre, ordenCategorias)
        const usados = new Set<string>()
        const res: SeccionCarta[] = []
        for (const sec of arbol) {
            const meta = categoriasMeta?.[sec.nombre]
            const titulo = (meta?.titulo || "").trim() || sec.nombre
            const nota = (meta?.nota || "").trim()
            const subsecciones = sec.subsecciones
                .filter(sub => sub.productos.length > 0)
                .map(sub => {
                    const sm = categoriasMeta?.[sub.nombre]
                    return {
                        clave: sub.nombre,
                        titulo: (sm?.titulo || "").trim() || sub.nombre,
                        nota: (sm?.nota || "").trim(),
                        items: sub.productos,
                    }
                })
            const total = sec.productosDirectos.length + subsecciones.reduce((n, s) => n + s.items.length, 0)
            if (!total) continue
            const base = `ct-${slugCategoria(sec.nombre) || "seccion"}`
            let id = base, n = 2
            while (usados.has(id)) id = `${base}-${n++}`
            usados.add(id)
            res.push({ id, clave: sec.nombre, titulo, nota, itemsDirectos: sec.productosDirectos, subsecciones, total })
        }
        return res
    }, [ordenados, categoriasPadre, ordenCategorias, categoriasMeta, config.mostrar_categorias])

    // Scrollspy del índice (línea de lectura al 35% del viewport)
    useEffect(() => {
        const root = rootRef.current
        if (!root || !secciones.length) return
        let raf = 0
        const medir = () => {
            raf = 0
            const linea = window.innerHeight * 0.35
            const nodos = root.querySelectorAll<HTMLElement>("[data-ct-seccion]")
            let actual = ""
            nodos.forEach(el => { if (el.getBoundingClientRect().top <= linea) actual = el.id })
            if (actual) setSeccionActiva(actual)
        }
        const onScroll = () => { if (!raf) raf = window.requestAnimationFrame(medir) }
        medir()
        window.addEventListener("scroll", onScroll, { passive: true })
        return () => { window.removeEventListener("scroll", onScroll); if (raf) window.cancelAnimationFrame(raf) }
    }, [secciones])

    const buscando = busqueda.trim().length > 0
    const filtrados = useMemo(() => {
        if (!buscando) return []
        const q = busqueda.trim().toLowerCase()
        return ordenados.filter(p => p.producto.toLowerCase().includes(q) || (p.descripcion || "").toLowerCase().includes(q))
    }, [ordenados, busqueda, buscando])

    useRevealCatalogo(rootRef, [buscando, filtrados, secciones.length])

    const irA = (id: string) => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    }
    const scrollA = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => { e.preventDefault(); irA(id) }

    // Renglón de platillo. Si el producto tiene variaciones se dibuja una fila
    // por variación con su precio, igual que una carta impresa.
    const renderFila = (p: ProductoPublico, override?: { clave: string; etiqueta: string; precio: number; omitirDescripcion?: boolean }) => {
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        const agotado = !esSinStock && p.stock_total <= 0
        const min = minPrecioDisponible(p)
        const foto = conFotos && tieneFoto(p) ? urlFoto(p.imagen, 260) : ""
        const preciosVar = (p.variaciones || []).map(v => v.precio)
        const mostrarDesde = !override && min.desde && new Set(preciosVar).size > 1
        const descripcion = p.descripcion && !override?.omitirDescripcion ? p.descripcion : ""
        return (
            <li key={override?.clave ?? p.producto} className="ct-item">
                <button type="button" className={`ct-fila${foto ? " ct-fila--foto" : ""}`} onClick={() => onAbrirProducto?.(p)}>
                    <span className="ct-fila-texto">
                        <span className="ct-renglon">
                            <span className="ct-nombre">
                                {override ? override.etiqueta : p.producto}
                                {config.mostrar_stock && agotado && <span className="ct-agotado">{t("comun.agotado")}</span>}
                            </span>
                            <span className="ct-puntos" aria-hidden="true" />
                            {mostrarPrecios && (
                                <span className="ct-precio">
                                    {mostrarDesde && <span className="ct-desde">{t("comun.desde")} </span>}
                                    {override
                                        ? fmtPrecioCarta(override.precio)
                                        : ((!min.desde && p.precio_min !== undefined && p.precio_max !== undefined && p.precio_max > p.precio_min)
                                            ? <>{fmtPrecioCarta(p.precio_min)} – {fmtPrecioCarta(p.precio_max)}</>
                                            : fmtPrecioCarta(min.precio))}
                                </span>
                            )}
                        </span>
                        {!override && p.sufijo_precio && mostrarPrecios && (
                            <span className="ct-sufijo">{t("comun.por", { sufijo: p.sufijo_precio })}</span>
                        )}
                        {descripcion && <span className="ct-desc">{descripcion}</span>}
                    </span>
                    {foto && (
                        <span className="ct-thumb" style={{ aspectRatio: relacionCss }} aria-hidden="true">
                            <img src={foto} alt="" loading="lazy" decoding="async" />
                        </span>
                    )}
                </button>
            </li>
        )
    }

    const renderLista = (items: ProductoPublico[]) => {
        const varianteSola = items.length === 1
        return (
            <ul className="ct-lista">
                {items.flatMap(p => {
                    const vars = p.variaciones || []
                    if (!vars.length) return [renderFila(p)]
                    return vars.map((v, idx) => renderFila(p, {
                        clave: `${p.producto}::${v.nombre}`,
                        etiqueta: varianteSola ? v.nombre : `${p.producto} · ${v.nombre}`,
                        precio: v.precio,
                        omitirDescripcion: idx > 0,
                    }))
                })}
            </ul>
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

    return (
        <div ref={rootRef} className={`cat-carta${entrada ? " is-listo" : ""}`}>
            {/* ── Barra fija: monograma, índice y acciones ── */}
            <header className="ct-barra">
                <div className="ct-barra-inner">
                    <a className="ct-mono" href="#top" onClick={scrollA("top")} aria-label={marca}>
                        {logoUrl ? <img src={logoUrl} alt="" /> : <span>{iniciales || marca.slice(0, 1)}</span>}
                    </a>
                    <nav className="ct-indice" aria-label={t("editorial.indice")}>
                        {(secciones.length ? secciones.map(s => ({ id: s.id, titulo: s.titulo })) : [{ id: "ct-carta", titulo: esRestaurante ? "Menú" : "Catálogo" }]).map(s => (
                            <a
                                key={s.id}
                                href={`#${s.id}`}
                                onClick={e => { e.preventDefault(); irA(s.id) }}
                                className={seccionActiva === s.id ? "is-activa" : undefined}
                            >
                                {s.titulo}
                            </a>
                        ))}
                    </nav>
                    <div className="ct-acciones">
                        <button type="button" className="ct-icono" onClick={() => { setBuscadorAbierto(v => !v); window.setTimeout(() => buscadorRef.current?.focus(), 60) }} aria-label={t("nav.buscar")}>
                            <Icon name="Search" size={17} />
                        </button>
                        {habilitada && (
                            <button type="button" className={`ct-bolsa${totalItems > 0 ? " is-con-items" : ""}`} onClick={() => setAbierta(true)}>
                                <Icon name="ShoppingBasket" size={15} /> {totalItems}
                            </button>
                        )}
                    </div>
                </div>
                {buscadorAbierto && (
                    <div className="ct-busca">
                        <input
                            ref={buscadorRef}
                            type="search"
                            value={busqueda}
                            onChange={e => setBusqueda(e.target.value)}
                            placeholder={t("view.buscar_placeholder")}
                            aria-label={t("view.buscar_placeholder")}
                        />
                        <button type="button" onClick={() => { setBusqueda(""); setBuscadorAbierto(false) }} aria-label={t("comun.cerrar")}><Icon name="X" size={17} /></button>
                    </div>
                )}
            </header>

            {/* ── Portada ── */}
            <section className="ct-portada" id="top" aria-labelledby="ct-titulo">
                <div className="ct-portada-ornamento" aria-hidden="true"><span /></div>
                <div className="ct-portada-marca">
                    {logoUrl ? <img src={logoUrl} alt="" className="ct-portada-logo" /> : <span className="ct-portada-monograma">{iniciales}</span>}
                    <span className="ct-portada-empresa">{marca}</span>
                </div>
                <h1 id="ct-titulo" className="ct-portada-titulo">{tituloVisible}</h1>
                {config.subtitulo && <p className="ct-portada-sub">{config.subtitulo}</p>}
                <div className="ct-portada-ornamento" aria-hidden="true"><span /></div>
                <p className="ct-portada-meta">{t("comun.productos", { n: ordenados.length })}</p>
                <a className="ct-scroll" href="#ct-carta" onClick={scrollA("ct-carta")}>{t("editorial.desliza")}</a>
            </section>

            {/* ── Cuerpo de la carta ── */}
            <main className="ct-cuerpo" id="ct-carta">
                {buscando ? (
                    <section className="ct-resultados">
                        <header className="ct-sec-head" data-reveal>
                            <h2 className="ct-sec-titulo">{t("editorial.resultados")}</h2>
                            <p className="ct-sec-nota">{t("comun.productos", { n: filtrados.length })}</p>
                        </header>
                        {filtrados.length === 0
                            ? <p className="ct-vacio">{t("comun.sin_resultados")}</p>
                            : renderLista(filtrados)}
                    </section>
                ) : ordenados.length === 0 ? (
                    <p className="ct-vacio">{t("comun.sin_platillos")}</p>
                ) : secciones.length > 0 ? (
                    secciones.map((sec, i) => (
                        <section key={sec.id} id={sec.id} data-ct-seccion className="ct-sec" aria-labelledby={`${sec.id}-t`}>
                            <header className="ct-sec-head" data-reveal>
                                <span className="ct-sec-num">{String(i + 1).padStart(2, "0")}</span>
                                <h2 id={`${sec.id}-t`} className="ct-sec-titulo">{sec.titulo}</h2>
                                {sec.nota && <p className="ct-sec-nota">{sec.nota}</p>}
                            </header>
                            {sec.itemsDirectos.length > 0 && renderLista(sec.itemsDirectos)}
                            {sec.subsecciones.map(sub => (
                                <div key={sub.clave} className="ct-sub">
                                    <h3 className="ct-sub-titulo">{sub.titulo}</h3>
                                    {sub.nota && <p className="ct-sec-nota ct-sec-nota--sub">{sub.nota}</p>}
                                    {renderLista(sub.items)}
                                </div>
                            ))}
                        </section>
                    ))
                ) : (
                    renderLista(ordenados)
                )}

                {mensajeCierre && !buscando && (
                    <aside className="ct-cierre" data-reveal>
                        <span className="ct-cierre-adorno" aria-hidden="true">✦</span>
                        <p>{mensajeCierre}</p>
                    </aside>
                )}
            </main>

            {/* ── Pie ── */}
            <footer className="ct-pie" id="contacto">
                <div className="ct-pie-inner">
                    <div className="ct-pie-marca">
                        <span className="ct-pie-nombre">{marca}</span>
                        <span className="ct-pie-sub">{nombre} · {tituloVisible}</span>
                    </div>
                    {contactoItems.length > 0 && (
                        <ul className="ct-pie-contacto">
                            {contactoItems.map(it => (
                                <li key={it.k}><a href={it.href} target={it.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{it.label}</a></li>
                            ))}
                        </ul>
                    )}
                    {habilitada && totalItems > 0 && (
                        <button type="button" className="ct-cta" onClick={() => setAbierta(true)}>{t("editorial.enviar_pedido", { n: totalItems })}</button>
                    )}
                </div>
            </footer>
        </div>
    )
}
