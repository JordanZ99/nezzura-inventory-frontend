"use client"
// ==============================================================================
// src/components/CatalogoEditorial.tsx
// Plantilla "Editorial" del catálogo público: portada oscura con lockup de
// marca, titular gigante con entrada por líneas, marquee de anuncio/categorías,
// catálogo agrupado por secciones de categoría (con título y nota públicos de
// categorias_meta), banda "Sobre el negocio", guía de preparación y footer de
// marca con contacto.
//
// Los colores salen de los tokens --ed-* de globals.css: se derivan del tema
// activo (data-theme) y en Coffe brown toman los valores literales del mockup.
//
// Movimiento: todo el motion de scroll es decorativo y progresivo. Los reveals
// usan scroll-driven animations nativas cuando el navegador las soporta
// (animation-timeline: view()); si no, un IntersectionObserver añade
// `.ed-motion-io` y la clase `.is-dentro` a cada [data-ed-revela]. Sin JS o con
// prefers-reduced-motion el contenido queda visible tal cual.
// ==============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import PortadaFondo from "@/components/catalogo/PortadaFondo"
import FilaProductos from "@/components/catalogo/FilaProductos"
import { resolverPortadaEstilo } from "@/lib/catalogo-portada"
import { useCanasta } from "@/hooks/useCanastaCatalogo"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"
import { construirSeccionesCatalogo, minPrecioDisponible, ordenarDisponiblesPrimero } from "@/lib/catalogo-utils"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import { fmtMoneda } from "@/lib/formato"
import { esGiroRestaurante, tituloCatalogo } from "@/lib/nombre-catalogo"
import { normalizarEditorialGuia, normalizarEditorialSobre } from "@/lib/editorial-defaults"
import { relacionImagenCss, relacionImagenNumero } from "@/lib/relacion-imagen"
import type {
    CategoriaMetaPublica,
    ContactoNegocio,
    ProductoPublico,
} from "@/types"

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
    /** true cuando el loader de portada ya se retiró: dispara la entrada del hero. */
    entrada?: boolean
}

function tieneFoto(p: ProductoPublico | undefined): boolean {
    return Boolean(p?.imagen && p.imagen !== "No hay foto")
}

function urlFoto(url: string | undefined, ancho: number): string {
    if (!url) return ""
    return optimizarImagenCloudinary(url, ancho)
}

/** Slug estable para ids de sección: minúsculas, sin acentos ni símbolos. */
function slugCategoria(nombre: string): string {
    return nombre
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
}

interface GrupoSeccion {
    nombre?: string
    productos: ProductoPublico[]
}

interface SeccionEditorial {
    id: string
    nombre: string
    grupos: GrupoSeccion[]
    total: number
}

interface ItemContacto {
    clave: string
    etiqueta: string
    valor: string
    href: string
    externo?: boolean
}

export default function CatalogoEditorial({
    config, giro, productos, ordenCategorias, categoriasPadre, categoriasMeta, contacto, onAbrirProducto, entrada = true,
}: Props) {
    const { t } = useCatalogoI18n()
    const { habilitada, totalItems, setAbierta, agregar } = useCanasta()
    const [busqueda, setBusqueda] = useState("")
    // Filtro por categoría: SOLO aplica mientras hay texto de búsqueda. Sin
    // búsqueda, los chips son anclas a las secciones del catálogo.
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
    const rootRef = useRef<HTMLDivElement | null>(null)
    const buscadorRef = useRef<HTMLInputElement | null>(null)
    // La nav arranca oculta: el Hero ocupa toda la portada y la barra entra con
    // fade al salir de él (ver IntersectionObserver más abajo).
    const [navVisible, setNavVisible] = useState(false)
    // Scrollspy: sección visible para la nav ("catalogo" | "sobre" | "molienda"
    // | "contacto") y categoría raíz activa para el subrayado de los chips.
    const [seccionActiva, setSeccionActiva] = useState("catalogo")
    const [catActiva, setCatActiva] = useState<string | null>(null)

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
    const logoUrl = config.logo ? urlFoto(config.logo, 128) : ""
    const guia = normalizarEditorialGuia(config.editorial_guia)
    const guiaVisible = guia.mostrar && guia.opciones.length > 0
    const indiceMetodo = guia.opciones.length
        ? Math.min(Math.max(metodoActivo, 0), guia.opciones.length - 1)
        : 0
    const metodo = guia.opciones[indiceMetodo]
    const tituloSeccionCatalogo = (config.editorial_titulo_catalogo || "").trim() ||
        (esRestaurante ? "Menú" : "Catálogo")
    const anuncio = (config.anuncio_texto || "").trim()
    const sobre = normalizarEditorialSobre(config.editorial_sobre)
    // La banda "Sobre el negocio" nace vacía: sin título ni texto no se pinta
    // (así los tenants existentes no ven una sección inventada).
    const sobreVisible = sobre.mostrar && Boolean(sobre.titulo || sobre.texto)
    // Toda foto del catálogo (hero, cards y destacada) respeta la relación universal.
    const relacionCatalogo = relacionImagenCss(config.relacion_imagen)
    // Numérica (0.8, 1, 1.333) para calcular en CSS el ancho del hero según su
    // alto disponible sin huecos abajo.
    const relacionCatalogoNum = relacionImagenNumero(config.relacion_imagen)
    const mostrarPrecios = config.mostrar_precios !== false
    const mostrarCategorias = config.mostrar_categorias !== false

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
        // Disponibles primero y agotados al final en toda la vista y en cada filtro.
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
        if (!mostrarCategorias) return []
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
    }, [ordenados, ordenCategorias, mostrarCategorias])

    const tituloCategoria = useCallback((cat: string): string => {
        const meta = categoriasMeta?.[cat]
        return (meta?.titulo || "").trim() || cat
    }, [categoriasMeta])

    // Secciones de categoría (raíces con subsecciones, respetando orden manual
    // y agrupando agotados al final de cada una ya que `ordenados` viene así).
    // Solo se usan cuando las categorías son visibles y hay más de una sección;
    // si no, el catálogo cae al mosaico plano de siempre.
    const secciones = useMemo<SeccionEditorial[]>(() => {
        if (!mostrarCategorias) return []
        const arbol = construirSeccionesCatalogo(ordenados, categoriasPadre, ordenCategorias)
        const usados = new Set<string>()
        const resultado: SeccionEditorial[] = []
        for (const sec of arbol) {
            const vistos = new Set<string>()
            const grupos: GrupoSeccion[] = []
            const agregarGrupo = (nombreGrupo: string | undefined, lista: ProductoPublico[]) => {
                const unicos = lista.filter(p => {
                    if (vistos.has(p.producto)) return false
                    vistos.add(p.producto)
                    return true
                })
                if (unicos.length) grupos.push({ nombre: nombreGrupo, productos: unicos })
            }
            agregarGrupo(undefined, sec.productosDirectos)
            for (const sub of sec.subsecciones) agregarGrupo(sub.nombre, sub.productos)
            const total = grupos.reduce((n, g) => n + g.productos.length, 0)
            if (!total) continue
            const base = `ed-cat-${slugCategoria(sec.nombre) || "seccion"}`
            let id = base
            let n = 2
            while (usados.has(id)) id = `${base}-${n++}`
            usados.add(id)
            resultado.push({ id, nombre: sec.nombre, grupos, total })
        }
        return resultado
    }, [ordenados, categoriasPadre, ordenCategorias, mostrarCategorias])

    const usarSecciones = secciones.length > 1
    // Portada compartida (mig 120): en Editorial 'auto' sigue siendo la
    // topografía de firma; el resto de estilos cambia solo el fondo.
    const portadaEstilo = resolverPortadaEstilo(config, "editorial")
    const chipCategorias = useMemo(
        () => (usarSecciones ? secciones.map(s => s.nombre) : categorias),
        [usarSecciones, secciones, categorias],
    )
    const catIdPorNombre = useMemo(() => {
        const mapa = new Map<string, string>()
        secciones.forEach(s => mapa.set(s.nombre, s.id))
        return mapa
    }, [secciones])

    // Primer producto de cada chip de categoría: es el que se pinta como
    // destacado al seleccionarlo. Se precarga su foto en tiempo ocioso.
    const destacadosPorCategoria = useMemo(() => {
        const mapa = new Map<string, ProductoPublico | undefined>()
        for (const cat of ["Todas", ...chipCategorias]) {
            mapa.set(
                cat,
                ordenados.find(p => cat === "Todas" || (p.categoria || []).includes(cat)),
            )
        }
        return mapa
    }, [ordenados, chipCategorias])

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

    const buscando = busqueda.trim().length > 0

    // Al vaciar la búsqueda se limpia el filtro de categoría para que el
    // siguiente texto buscado no herede una categoría olvidada.
    useEffect(() => {
        if (!buscando && catFiltro !== "Todas") setCatFiltro("Todas")
    }, [buscando, catFiltro])

    const filtrados = useMemo(() => {
        if (!buscando) return ordenados
        const q = busqueda.trim().toLowerCase()
        return ordenados.filter(p => {
            const okTexto = p.producto.toLowerCase().includes(q) ||
                (p.descripcion || "").toLowerCase().includes(q)
            const okCat = catFiltro === "Todas" ||
                (p.categoria || []).some(c => c === catFiltro || categoriasPadre?.[c] === catFiltro)
            return okTexto && okCat
        })
    }, [ordenados, busqueda, catFiltro, buscando, categoriasPadre])

    const totalHero = productosHeroe.length
    const heroProducto = totalHero ? productosHeroe[heroIndice % totalHero] : null
    const heroImagen = heroProducto ? urlFoto(heroProducto.imagen, 1200) : ""
    const heroMin = heroProducto ? minPrecioDisponible(heroProducto) : null
    const heroIndiceVisible = totalHero ? (heroIndice % totalHero) : 0

    const moverHero = (delta: number) => {
        if (totalHero < 2) return
        setHeroIndice(i => (i + delta + totalHero) % totalHero)
    }

    // Scrollspy ligero: una lectura de layout por frame de scroll como máximo.
    // Marca la sección que cruzó la línea de lectura (40% del viewport) para
    // activar el link de la nav y el chip de categoría correspondiente.
    useEffect(() => {
        const root = rootRef.current
        if (!root) return
        let raf = 0
        const medir = () => {
            raf = 0
            const linea = window.innerHeight * 0.4
            const nodos = root.querySelectorAll<HTMLElement>("[data-ed-nav]")
            let actual: HTMLElement | null = null
            nodos.forEach(el => {
                if (el.getBoundingClientRect().top <= linea) actual = el
            })
            if (!actual) return
            const el = actual as HTMLElement
            setSeccionActiva(el.dataset.edNav || "catalogo")
            setCatActiva(el.dataset.edCat || null)
        }
        const alScrollear = () => {
            if (!raf) raf = window.requestAnimationFrame(medir)
        }
        medir()
        window.addEventListener("scroll", alScrollear, { passive: true })
        window.addEventListener("resize", alScrollear)
        return () => {
            window.removeEventListener("scroll", alScrollear)
            window.removeEventListener("resize", alScrollear)
            if (raf) window.cancelAnimationFrame(raf)
        }
    }, [usarSecciones, buscando, guiaVisible, sobreVisible, ordenados])

    // Reveals: en navegadores con scroll-driven animations el CSS hace todo
    // (animation-timeline: view()); sin soporte, este observer añade
    // `.ed-motion-io` al root y `.is-dentro` a cada [data-ed-revela]. Nunca se
    // oculta contenido si el observer no existe o hay reduced-motion.
    useEffect(() => {
        if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") return
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
        const soportaScrollDriven = typeof CSS !== "undefined" &&
            typeof CSS.supports === "function" &&
            CSS.supports("(animation-timeline: view()) and (animation-range: entry)")
        if (soportaScrollDriven) return
        const root = rootRef.current
        if (!root) return
        root.classList.add("ed-motion-io")
        const nodos = root.querySelectorAll<HTMLElement>("[data-ed-revela]")
        const observador = new IntersectionObserver((entradas) => {
            entradas.forEach(entrada => {
                if (!entrada.isIntersecting) return
                entrada.target.classList.add("is-dentro")
                observador.unobserve(entrada.target)
            })
        }, { threshold: 0.08, rootMargin: "0px 0px -8% 0px" })
        nodos.forEach(nodo => observador.observe(nodo))
        return () => observador.disconnect()
    }, [usarSecciones, buscando, filtrados, guiaVisible, sobreVisible, categoriasMeta])

    const irA = (id: string) => {
        if (typeof window === "undefined") return
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    }

    const scrollA = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault()
        irA(id)
    }

    const irABuscar = () => {
        irA("catalogo")
        // preventScroll: el scroll lo controla irA; el foco va directo para que
        // el teclado (o el teclado virtual) abra sin saltos.
        buscadorRef.current?.focus({ preventScroll: true })
    }

    const irACategoria = (cat: string) => {
        if (buscando) {
            setCatFiltro(cat)
            return
        }
        if (cat === "Todas") {
            setCatActiva(null)
            setSeccionActiva("catalogo")
            irA("catalogo")
            return
        }
        const id = catIdPorNombre.get(cat)
        if (!id) return
        setCatActiva(cat)
        setSeccionActiva("catalogo")
        irA(id)
    }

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
                aria-label={listo ? t("comun.agregado") : t("comun.agregar_producto_canasta", { producto: p.producto })}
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
        if (agotado) return <span className="ed-badge ed-badge--agotado">{t("comun.agotado")}</span>
        if (ultimas) return <span className="ed-badge">{t("comun.ultimas", { n: p.stock_total })}</span>
        return null
    }

    const renderPrecio = (p: ProductoPublico) => {
        if (!mostrarPrecios) return <span />
        const min = minPrecioDisponible(p)
        return (
            <span className="ed-price">
                {min.desde && <small>{t("comun.desde")} </small>}
                {fmtMoneda(min.precio)}
            </span>
        )
    }

    // Tarjeta destacada: foto + panel oscuro con categoría, nombre, descripción, precio y plus.
    // `sola`: no hay tarjeta vecina en su fila (sección de 1 producto); en
    // desktop la foto no puede estirarse al alto de la fila porque no hay fila
    // que la fije y conserva la relación global.
    const renderDestacada = (p: ProductoPublico, orden: number, sola = false) => {
        const cat = (p.categoria || [])[0] || ""
        return (
            <article
                key={`destacada-${p.producto}`}
                className={`ed-card ed-card--destacada${sola ? " ed-card--sola" : ""}`}
                data-ed-revela
                style={{ "--ed-i": 0 } as React.CSSProperties}
                onClick={() => onAbrirProducto?.(p)}
            >
                <div className="ed-card-foto">
                    {tieneFoto(p) ? (
                        <img
                            src={urlFoto(p.imagen, 900)}
                            alt={p.producto}
                            loading={orden === 0 ? "eager" : "lazy"}
                            decoding="async"
                        />
                    ) : (
                        <div className="ed-foto-vacia"><Icon name="Package" size={40} /></div>
                    )}
                    {renderBadge(p)}
                </div>
                <div className="ed-card-body">
                    <span className="ed-card-cat ed-mono">
                        {cat ? `${cat} · ` : ""}{t("editorial.destacado")}
                    </span>
                    <h4 className="ed-card-name">{p.producto}</h4>
                    {p.descripcion && <p className="ed-card-desc">{p.descripcion}</p>}
                    <div className="ed-card-foot">
                        {renderPrecio(p)}
                        {renderPlus(p, "oscuro")}
                    </div>
                </div>
            </article>
        )
    }

    // Tarjeta normal: foto con caption visible (categoría, nombre, precio y plus)
    // para que el catálogo se pueda escanear sin depender del hover.
    const renderCard = (p: ProductoPublico, indice: number) => {
        const cat = (p.categoria || [])[0] || ""
        return (
            <article
                key={p.producto}
                className="ed-card"
                data-ed-revela
                style={{ "--ed-i": Math.min(indice, 5) } as React.CSSProperties}
                onClick={() => onAbrirProducto?.(p)}
            >
                <div className="ed-card-foto">
                    {tieneFoto(p) ? (
                        <img src={urlFoto(p.imagen, 600)} alt={p.producto} loading="lazy" decoding="async" />
                    ) : (
                        <div className="ed-foto-vacia"><Icon name="Package" size={36} /></div>
                    )}
                    {renderBadge(p)}
                    <span className="ed-card-ver ed-mono" aria-hidden="true">
                        {t("editorial.ver_producto")} <Icon name="ArrowUpRight" size={13} />
                    </span>
                </div>
                <div className="ed-card-body">
                    {cat && <span className="ed-card-cat ed-mono">{cat}</span>}
                    <h4 className="ed-card-name">{p.producto}</h4>
                    <div className="ed-card-foot">
                        {renderPrecio(p)}
                        {renderPlus(p, "claro")}
                    </div>
                </div>
            </article>
        )
    }

    // Mosaico plano (resultados de búsqueda o plantilla sin secciones): primer
    // producto destacado y el resto en rejilla.
    const renderMosaico = (lista: ProductoPublico[]) => {
        const [primero, ...resto] = lista
        return (
            <div className="ed-grid">
                {primero && renderDestacada(primero, 0, lista.length === 1)}
                {resto.map((p, i) => renderCard(p, i + 1))}
            </div>
        )
    }

    // Una sección de categoría: header editorial con número, título público
    // (categorias_meta.titulo o el nombre), nota, conteo y grupos (directos +
    // subsecciones). El primer producto de la sección se pinta como destacado.
    const renderSeccion = (sec: SeccionEditorial, indiceSeccion: number) => {
        const meta = categoriasMeta?.[sec.nombre]
        const titulo = tituloCategoria(sec.nombre)
        const nota = (meta?.nota || "").trim()
        let destacadaPendiente = true
        let contador = 0
        // Modo "Filas" (mig 121): cada grupo de la sección es un carril
        // horizontal; "Ver todos" lo expande a la rejilla original.
        const enFilas = Boolean(config.secciones_filas) && !buscando
        return (
            <section
                key={sec.id}
                id={sec.id}
                className="ed-cat"
                data-ed-nav="catalogo"
                data-ed-cat={sec.nombre}
                aria-labelledby={`${sec.id}-titulo`}
            >
                <header className="ed-cat-head" data-ed-revela>
                    <span className="ed-cat-num ed-mono" aria-hidden="true">
                        {String(indiceSeccion + 1).padStart(2, "0")}
                    </span>
                    <div className="ed-cat-titulo-wrap">
                        <h3 id={`${sec.id}-titulo`} className="ed-cat-titulo">{titulo}</h3>
                        {nota && <p className="ed-cat-nota">{nota}</p>}
                    </div>
                    <span className="ed-cat-cuenta ed-mono">{t("comun.productos", { n: sec.total })}</span>
                </header>
                {sec.grupos.map((grupo, gi) => (
                    <div key={grupo.nombre ?? `grupo-${gi}`} className="ed-cat-grupo">
                        {grupo.nombre && (
                            <h4 className="ed-subtitulo" data-ed-revela>{tituloCategoria(grupo.nombre)}</h4>
                        )}
                        {enFilas ? (
                            <FilaProductos
                                etiqueta={grupo.nombre ? tituloCategoria(grupo.nombre) : titulo}
                                items={grupo.productos}
                                gridClassName="ed-grid"
                                renderFila={(p, i) => renderCard(p, i)}
                                renderGrid={(p, i) => (
                                    gi === 0 && i === 0
                                        ? renderDestacada(p, 0, grupo.productos.length === 1)
                                        : renderCard(p, i)
                                )}
                            />
                        ) : (
                            <div className="ed-grid">
                                {grupo.productos.map((p) => {
                                    const i = contador++
                                    if (destacadaPendiente) {
                                        destacadaPendiente = false
                                        return renderDestacada(p, i, grupo.productos.length === 1)
                                    }
                                    return renderCard(p, i)
                                })}
                            </div>
                        )}
                    </div>
                ))}
            </section>
        )
    }

    // ── Marquee: anuncio + nombres de categoría (o solo el que exista) ──────
    const marqueeBase = useMemo(() => {
        const base: string[] = []
        if (anuncio) base.push(anuncio)
        for (const cat of chipCategorias) base.push(tituloCategoria(cat))
        return base
    }, [anuncio, chipCategorias, tituloCategoria])
    const mitadMarquee = useMemo(() => {
        if (!marqueeBase.length) return []
        const repeticiones = Math.max(2, Math.ceil(10 / marqueeBase.length))
        return Array.from({ length: repeticiones }, () => marqueeBase).flat()
    }, [marqueeBase])
    const itemsMarquee = [...mitadMarquee, ...mitadMarquee]

    // ── Contacto del footer ──────────────────────────────────────────────────
    const contactoItems = useMemo<ItemContacto[]>(() => {
        if (!contacto) return []
        const items: ItemContacto[] = []
        const tel = (contacto.telefono || "").trim()
        if (tel) {
            items.push({
                clave: "tel",
                etiqueta: t("contacto.telefono"),
                valor: tel,
                href: `tel:${tel.replace(/[^\d+]/g, "")}`,
            })
        }
        const correo = (contacto.correo || "").trim()
        if (correo) {
            items.push({
                clave: "correo",
                etiqueta: t("contacto.correo"),
                valor: correo,
                href: `mailto:${correo}`,
            })
        }
        const ig = (contacto.instagram || "").trim().replace(/^@/, "")
        if (ig) {
            items.push({
                clave: "ig",
                etiqueta: t("contacto.instagram"),
                valor: `@${ig}`,
                href: `https://instagram.com/${encodeURIComponent(ig)}`,
                externo: true,
            })
        }
        const fb = (contacto.facebook || "").trim()
        if (fb) {
            const handle = fb.replace(/^@/, "")
            items.push({
                clave: "fb",
                etiqueta: t("contacto.facebook"),
                valor: handle,
                href: /^https?:\/\//i.test(fb) ? fb : `https://facebook.com/${encodeURIComponent(handle)}`,
                externo: true,
            })
        }
        const tt = (contacto.tiktok || "").trim()
        if (tt) {
            const handle = tt.replace(/^@/, "")
            items.push({
                clave: "tt",
                etiqueta: t("contacto.tiktok"),
                valor: `@${handle}`,
                href: /^https?:\/\//i.test(tt) ? tt : `https://tiktok.com/@${encodeURIComponent(handle)}`,
                externo: true,
            })
        }
        const web = (contacto.sitio_web || "").trim()
        if (web) {
            items.push({
                clave: "web",
                etiqueta: t("view.sitio_web"),
                valor: web.replace(/^https?:\/\//i, "").replace(/\/$/, ""),
                href: /^https?:\/\//i.test(web) ? web : `https://${web}`,
                externo: true,
            })
        }
        const maps = (contacto.maps || "").trim()
        if (maps) {
            const href = /^https?:\/\//i.test(maps)
                ? maps
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(maps)}`
            items.push({
                clave: "maps",
                etiqueta: t("view.ubicacion"),
                valor: "Google Maps",
                href,
                externo: true,
            })
        }
        return items
    }, [contacto, t])

    const chipActivo = buscando ? catFiltro : (catActiva ?? "Todas")

    return (
        <div
            ref={rootRef}
            className={`ed-root${entrada ? " is-listo" : ""}${habilitada ? " ed-root--canasta" : ""}`}
            data-portada={portadaEstilo}
            style={{
                "--ed-relacion": relacionCatalogo,
                "--ed-relacion-num": String(relacionCatalogoNum),
            } as React.CSSProperties}
        >
            {/* ── Nav: oculta sobre el hero, visible al salir de él ── */}
            <header className={`ed-nav${navVisible ? " is-visible" : ""}`}>
                <div className="ed-nav-inner">
                    <a className="ed-brand" href="#top" onClick={scrollA("top")}>
                        {logoUrl && <img className="ed-brand-logo" src={logoUrl} alt="" />}
                        <span className="ed-brand-nombre">{marca}</span>
                    </a>
                    <nav className="ed-nav-links" aria-label={t("editorial.indice")}>
                        <a
                            href="#catalogo"
                            onClick={scrollA("catalogo")}
                            className={seccionActiva === "catalogo" ? "is-active" : undefined}
                            aria-current={seccionActiva === "catalogo" ? "true" : undefined}
                        >
                            {esRestaurante ? "Menú" : "Catálogo"}
                        </a>
                        {sobreVisible && (
                            <a
                                href="#sobre"
                                onClick={scrollA("sobre")}
                                className={seccionActiva === "sobre" ? "is-active" : undefined}
                                aria-current={seccionActiva === "sobre" ? "true" : undefined}
                            >
                                {t("nav.sobre")}
                            </a>
                        )}
                        {guiaVisible && (
                            <a
                                href="#molienda"
                                onClick={scrollA("molienda")}
                                className={seccionActiva === "molienda" ? "is-active" : undefined}
                                aria-current={seccionActiva === "molienda" ? "true" : undefined}
                            >
                                {guia.nav}
                            </a>
                        )}
                        <a
                            href="#contacto"
                            onClick={scrollA("contacto")}
                            className={seccionActiva === "contacto" ? "is-active" : undefined}
                            aria-current={seccionActiva === "contacto" ? "true" : undefined}
                        >
                            Contacto
                        </a>
                    </nav>
                    <div className="ed-nav-acciones">
                        <button
                            type="button"
                            className="ed-nav-buscar"
                            onClick={irABuscar}
                            aria-label={t("nav.buscar")}
                            title={t("nav.buscar")}
                        >
                            <Icon name="Search" size={17} />
                        </button>
                        {habilitada && (
                            <button
                                type="button"
                                className={`ed-pedido-pill${agregado ? " is-bump" : ""}${totalItems > 0 ? " is-con-items" : ""}`}
                                onClick={() => setAbierta(true)}
                                aria-label={t("editorial.abrir_pedido", { n: totalItems })}
                            >
                                {t("editorial.mi_pedido", { n: totalItems })}
                            </button>
                        )}
                    </div>
                </div>
                <span className="ed-nav-progreso" aria-hidden="true"><span /></span>
            </header>

            {/* Acceso flotante a la canasta mientras la nav está oculta sobre el
                Hero; se desvanece cuando la nav entra para no duplicar el botón.
                Solo aparece con productos en el pedido: una píldora "· 0" sobre
                la portada solo estorba y tapa el índice de categorías. */}
            {habilitada && totalItems > 0 && (
                <button
                    type="button"
                    className={`ed-pedido-flotante ed-mono${navVisible ? " is-oculta" : ""}${agregado ? " is-bump" : ""}`}
                    onClick={() => setAbierta(true)}
                    aria-hidden={navVisible || undefined}
                    tabIndex={navVisible ? -1 : undefined}
                    aria-label={t("editorial.abrir_pedido", { n: totalItems })}
                >
                    <Icon name="ShoppingBasket" size={16} />
                    {t("editorial.mi_pedido", { n: totalItems })}
                </button>
            )}

            {/* ── Hero: portada a pantalla completa ── */}
            <section className="ed-hero" id="top" ref={heroRef} aria-labelledby="ed-hero-titulo">
                <PortadaFondo estilo={portadaEstilo} config={config} />
                <div className="ed-hero-grid">
                    <div className="ed-hero-top">
                        <a className="ed-hero-marca" href="#top" onClick={scrollA("top")}>
                            {logoUrl && <img className="ed-hero-logo" src={logoUrl} alt="" />}
                            <span className="ed-hero-marca-texto">
                                <span className="ed-hero-marca-nombre">{marca}</span>
                                <span className="ed-hero-marca-sub ed-mono">{nombre}</span>
                            </span>
                        </a>
                        <span className="ed-hero-meta ed-mono">
                            {t("comun.productos", { n: productos.length })}
                            {categorias.length > 0 && ` · ${t("comun.categorias", { n: categorias.length })}`}
                        </span>
                    </div>

                    <div className="ed-hero-copy">
                        <p className="ed-eyebrow ed-mono">{marca} · {nombre}</p>
                        <h1 className="ed-hero-title" id="ed-hero-titulo">
                            {palabrasTitulo.map((palabra, i) => (
                                <span className="ed-hero-line" key={`${palabra}-${i}`}>
                                    <span
                                        className={`ed-hero-word${i === palabrasTitulo.length - 1 && palabrasTitulo.length > 1 ? " ed-acento" : ""}`}
                                        style={{ "--ed-i": i } as React.CSSProperties}
                                    >
                                        {palabra}
                                    </span>
                                </span>
                            ))}
                        </h1>
                        {config.subtitulo && <p className="ed-hero-sub">{config.subtitulo}</p>}
                        <div className="ed-hero-acciones">
                            <a className="ed-cta" href="#catalogo" onClick={scrollA("catalogo")}>
                                {t("editorial.explorar", { nombre })} <span aria-hidden="true">↓</span>
                            </a>
                            {guiaVisible && (
                                <a className="ed-cta-editorial ed-mono" href="#molienda" onClick={scrollA("molienda")}>
                                    {guia.nav} <span aria-hidden="true">→</span>
                                </a>
                            )}
                        </div>
                    </div>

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
                            <>
                                <div className="ed-hero-marco">
                                    <button
                                        type="button"
                                        className="ed-hero-producto"
                                        onClick={() => onAbrirProducto?.(heroProducto)}
                                        aria-label={`${t("editorial.ver_producto")}: ${heroProducto.producto}`}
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
                                        <span className="ed-hero-placa">
                                            <span className="ed-hero-placa-cat ed-mono">
                                                {(heroProducto.categoria || [])[0] || t("editorial.destacado")}
                                            </span>
                                            <strong className="ed-hero-placa-nombre" key={`n-${heroProducto.producto}`}>
                                                {heroProducto.producto}
                                            </strong>
                                            <span className="ed-hero-placa-pie">
                                                {mostrarPrecios && heroMin && (
                                                    <span className="ed-price">
                                                        {heroMin.desde && <small>{t("comun.desde")} </small>}
                                                        {fmtMoneda(heroMin.precio)}
                                                    </span>
                                                )}
                                                <span className="ed-hero-placa-ver ed-mono">
                                                    {t("editorial.ver_producto")} <Icon name="ArrowUpRight" size={13} />
                                                </span>
                                            </span>
                                        </span>
                                        {totalHero > 1 && (
                                            <span className="ed-hero-indice ed-mono" aria-hidden="true">
                                                {String(heroIndiceVisible + 1).padStart(2, "0")} / {String(totalHero).padStart(2, "0")}
                                            </span>
                                        )}
                                    </button>
                                    {totalHero > 1 && (
                                        <span className="ed-hero-progreso" aria-hidden="true">
                                            <span key={`p-${heroProducto.producto}-${heroIndiceVisible}`} />
                                        </span>
                                    )}
                                </div>
                                {totalHero > 1 && (
                                    <div className="ed-hero-controles">
                                        <button
                                            type="button"
                                            className="ed-hero-flecha"
                                            onClick={() => moverHero(-1)}
                                            aria-label={t("editorial.anterior_producto")}
                                        >
                                            <Icon name="ArrowLeft" size={16} />
                                        </button>
                                        <button
                                            type="button"
                                            className="ed-hero-flecha"
                                            onClick={() => moverHero(1)}
                                            aria-label={t("editorial.siguiente_producto")}
                                        >
                                            <Icon name="ArrowRight" size={16} />
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </figure>

                    <div className="ed-hero-pie">
                        <a className="ed-hero-scroll ed-mono" href="#catalogo" onClick={scrollA("catalogo")}>
                            <span className="ed-hero-scroll-linea" aria-hidden="true" />
                            {t("editorial.desliza")}
                        </a>
                        {usarSecciones && (
                            <nav className="ed-hero-cats" aria-label={t("editorial.indice")}>
                                {secciones.map((sec, i) => (
                                    <a key={sec.id} href={`#${sec.id}`} onClick={scrollA(sec.id)}>
                                        <span className="ed-mono">{String(i + 1).padStart(2, "0")}</span>
                                        {tituloCategoria(sec.nombre)}
                                    </a>
                                ))}
                            </nav>
                        )}
                    </div>
                </div>
            </section>

            {/* ── Marquee: anuncio y/o categorías ── */}
            {itemsMarquee.length > 0 && (
                <div
                    className="ed-marquee"
                    role={anuncio ? "note" : undefined}
                    aria-label={anuncio || undefined}
                    aria-hidden={anuncio ? undefined : true}
                >
                    <div
                        className="ed-marquee-track"
                        aria-hidden="true"
                        style={{ animationDuration: `${Math.min(70, Math.max(22, mitadMarquee.length * 2.6))}s` }}
                    >
                        {itemsMarquee.map((texto, i) => (
                            <span key={`${i}-${texto}`} className="ed-marquee-item">
                                {texto} <b>{"▲"}</b>
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* ── Catálogo: secciones por categoría o resultados de búsqueda ── */}
            <section className="ed-cosecha" id="catalogo" data-ed-nav="catalogo">
                <div className="ed-cosecha-head" data-ed-revela>
                    <h2>{tituloSeccionCatalogo}</h2>
                    <label className="ed-buscador">
                        <span className="ed-mono">{t("view.buscar_placeholder")}</span>
                        <input
                            ref={buscadorRef}
                            type="search"
                            value={busqueda}
                            onChange={e => setBusqueda(e.target.value)}
                            placeholder={t("view.buscar_placeholder")}
                            aria-label={t("view.buscar_placeholder")}
                        />
                    </label>
                </div>

                {chipCategorias.length > 1 && (
                    <div
                        className="ed-chips"
                        role="group"
                        aria-label={t("view.categorias_del", { nombre: esRestaurante ? "menú" : "catálogo" })}
                    >
                        {["Todas", ...chipCategorias].map(cat => {
                            const activo = buscando ? chipActivo === cat : (cat === "Todas" ? chipActivo === "Todas" : chipActivo === cat)
                            return (
                                <button
                                    key={cat}
                                    type="button"
                                    className={`ed-chip${activo ? " is-active" : ""}`}
                                    aria-pressed={activo}
                                    onClick={() => irACategoria(cat)}
                                    onPointerEnter={() => {
                                        if (buscando || cat === chipActivo) return
                                        precargarFotoDestacado(destacadosPorCategoria.get(cat))
                                    }}
                                    onFocus={() => {
                                        if (buscando || cat === chipActivo) return
                                        precargarFotoDestacado(destacadosPorCategoria.get(cat))
                                    }}
                                >
                                    {cat === "Todas" ? t("comun.todas") : tituloCategoria(cat)}
                                </button>
                            )
                        })}
                    </div>
                )}

                {buscando ? (
                    filtrados.length === 0 ? (
                        <p className="ed-empty" role="status">{t("editorial.sin_resultados")}</p>
                    ) : (
                        <div className="ed-resultados" role="region" aria-label={t("editorial.resultados")}>
                            <p className="ed-resultados-cuenta ed-mono">
                                {t("editorial.resultados")} · {t("comun.productos", { n: filtrados.length })}
                            </p>
                            {renderMosaico(filtrados)}
                        </div>
                    )
                ) : ordenados.length === 0 ? (
                    <p className="ed-empty">{t("comun.sin_resultados")}</p>
                ) : usarSecciones ? (
                    <div className="ed-secciones">
                        {secciones.map((sec, i) => renderSeccion(sec, i))}
                    </div>
                ) : (
                    renderMosaico(ordenados)
                )}
            </section>

            {/* ── Sobre el negocio (mig 117): banda editorial configurable ── */}
            {sobreVisible && (
                <section
                    className="ed-sobre"
                    id="sobre"
                    data-ed-nav="sobre"
                    aria-labelledby={sobre.titulo ? "ed-sobre-titulo" : undefined}
                    aria-label={sobre.titulo ? undefined : marca}
                >
                    <div className={`ed-sobre-grid${sobre.imagen ? "" : " ed-sobre-grid--texto"}`}>
                        {sobre.imagen && (
                            <figure className="ed-sobre-figura" data-ed-revela>
                                <img
                                    src={urlFoto(sobre.imagen, 1200)}
                                    alt={sobre.titulo || marca}
                                    loading="lazy"
                                    decoding="async"
                                />
                            </figure>
                        )}
                        <div className="ed-sobre-copy" data-ed-revela>
                            <p className="ed-mono ed-sobre-kicker">{marca}</p>
                            {sobre.titulo && <h2 id="ed-sobre-titulo" className="ed-sobre-titulo">{sobre.titulo}</h2>}
                            {sobre.texto && <p className="ed-sobre-texto">{sobre.texto}</p>}
                            <dl className="ed-sobre-datos">
                                <div>
                                    <dt className="ed-mono">{t("editorial.dato_productos")}</dt>
                                    <dd>{productos.length}</dd>
                                </div>
                                {categorias.length > 0 && (
                                    <div>
                                        <dt className="ed-mono">{t("editorial.dato_categorias")}</dt>
                                        <dd>{categorias.length}</dd>
                                    </div>
                                )}
                            </dl>
                        </div>
                    </div>
                </section>
            )}

            {/* ── Guía de preparación configurable (mig 115) ── */}
            {guiaVisible && metodo && (
                <section className="ed-molienda" id="molienda" data-ed-nav="molienda" aria-labelledby="ed-molienda-titulo">
                    <h2 id="ed-molienda-titulo" data-ed-revela>{guia.titulo}</h2>
                    <div className="ed-molienda-grid" data-ed-revela>
                        <div className="ed-metodos" role="tablist" aria-label={`Opciones de ${guia.titulo}`}>
                            {guia.opciones.map((m, i) => (
                                <button
                                    key={`${m.nombre}-${i}`}
                                    id={`ed-metodo-${i}`}
                                    type="button"
                                    role="tab"
                                    aria-selected={indiceMetodo === i}
                                    aria-controls="ed-molienda-panel"
                                    className={`ed-metodo${indiceMetodo === i ? " is-active" : ""}`}
                                    onClick={() => setMetodoActivo(i)}
                                >
                                    {m.nombre}
                                </button>
                            ))}
                        </div>
                        <div
                            id="ed-molienda-panel"
                            className="ed-molienda-panel"
                            role="tabpanel"
                            aria-labelledby={`ed-metodo-${indiceMetodo}`}
                            key={indiceMetodo}
                        >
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

            {/* ── Footer: cierre de marca + pedido + contacto ── */}
            <footer className="ed-footer" id="contacto" data-ed-nav="contacto">
                <p className="ed-footer-marca" data-ed-revela>{marca}</p>
                <div className="ed-footer-cuerpo">
                    <div className="ed-pedido">
                        <p>{habilitada ? t("editorial.pedido_texto") : t("editorial.pedido_texto_sin")}</p>
                        <div className="ed-pedido-actions">
                            {habilitada && (
                                <button
                                    type="button"
                                    className={`ed-cta${agregado ? " is-bump" : ""}`}
                                    onClick={() => setAbierta(true)}
                                >
                                    {t("editorial.enviar_pedido", { n: totalItems })}
                                </button>
                            )}
                        </div>
                    </div>
                    {contactoItems.length > 0 && (
                        <ul className="ed-footer-contacto">
                            {contactoItems.map(item => (
                                <li key={item.clave}>
                                    <span className="ed-mono ed-footer-etiqueta">{item.etiqueta}</span>
                                    <a
                                        href={item.href}
                                        target={item.externo ? "_blank" : undefined}
                                        rel={item.externo ? "noopener noreferrer" : undefined}
                                    >
                                        {item.valor}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <div className="ed-footer-bottom">
                    <span className="ed-footer-brand">{marca}</span>
                    <span className="ed-mono">{nombre} · {config.empresa || tituloVisible}</span>
                </div>
            </footer>
        </div>
    )
}
