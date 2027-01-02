"use client"
// ==============================================================================
// src/components/CatalogoMenu.tsx
// Template Menú — carta índice: secciones divididas por categoría, platillos
// con nombre, descripción y precio (así como una carta impresa).
// - Variante `menu-fotos` (migración 103): la misma carta agrega miniatura
//   cuadrada 1:1 (relación global) a la derecha, recortada al platillo, solo
//   en los platillos con foto; el precio va debajo del nombre y los demás
//   renglones quedan solo texto sin desalinearse.
// - Sin badges de stock (salvo "Agotado" si mostrar_stock).
// - Renglón estilo carta: nombre + línea punteada + precio.
// - Nav sticky de categorías por anclas (igual que Grid Card).
// - Este componente es la base de los diseños personalizados (mig 118):
//   `menu-pdf` (carta impresa reutilizable) y `santa-fe` (capa dorada con
//   ladrillo, títulos en oro y UNA categoría configurable en seccion_destacada
//   sobre mármol, bajo la clase `.cp-santafe` de globals.css). Los estilos
//   `.cat-menu-*` base quedan para todos los temas.
// - Categorías consecutivas con el mismo título público (migración 101) se
//   agrupan en un solo panel marmoleado (Bebidas + Coctelería del PDF).
// - El color/tipografía se resuelve por CSS con el data-theme del documento.
// ==============================================================================

import BotonCanasta from "@/components/catalogo/BotonCanasta"
import PillsVariacion from "@/components/catalogo/PillsVariacion"
import NavCategorias from "@/components/catalogo/NavCategorias"
import { useCanasta } from "@/hooks/useCanastaCatalogo"
import { useNavCategorias } from "@/hooks/useNavCategorias"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"
import { construirSeccionesCatalogo, minPrecioDisponible, resolverUrlImagenCatalogo } from "@/lib/catalogo-utils"
import { fmtMoneda } from "@/lib/formato"
import { relacionImagenCss } from "@/lib/relacion-imagen"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import { FUENTE_DISPLAY as SERIF } from "@/lib/catalogo-fuentes"
import type { CatalogoPlantillaProps, ProductoPublico } from "@/types"

type Props = Omit<CatalogoPlantillaProps, "busqueda">

interface SubseccionMenu {
    clave: string
    titulo: string
    nota: string
    items: ProductoPublico[]
}

interface SeccionMenu {
    /** Nombre de la categoría representante (clave del nav y del ref) */
    clave: string
    titulo: string
    nota: string
    categorias: string[]
    /** Productos asignados directo a la sección (sin subsección) */
    itemsDirectos: ProductoPublico[]
    subsecciones: SubseccionMenu[]
    marmol: boolean
}

interface OverrideRenglon {
    clave: string
    etiqueta: string
    precio: number
    omitirDescripcion?: boolean
    variacion: string
}

/** Normaliza un nombre de categoría para comparar sin importar acentos/mayúsculas. */
function normalizarCategoria(texto: string): string {
    return texto
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase()
}

/**
 * Foto visible de un platillo en el índice: su foto principal o, si solo tiene
 * fotos en variaciones (ej. preparaciones del Filete de Pescado), la primera
 * de ellas. Sin foto devuelve '' y el renglón queda solo texto.
 */
function fotoPrincipalMenu(p: ProductoPublico): string {
    const principal = (p.imagen || "").trim()
    if (principal && principal !== "No hay foto") return resolverUrlImagenCatalogo(principal)
    return resolverUrlImagenCatalogo((p.variaciones || [])
        .map(v => (v.foto || "").trim())
        .find(f => f && f !== "No hay foto") || "")
}

/**
 * Precio del menú sin centavos cuando es entero, como el impreso ($76 en vez
 * de $76.00). Solo aplica a esta plantilla; el modal conserva fmtMoneda.
 */
function fmtPrecioMenu(valor: number): string {
    const texto = fmtMoneda(valor)
    return Number.isInteger(valor) ? texto.replace(/\.00$/, "") : texto
}

export default function CatalogoMenu({
    productos, config, tema, agrupado = true, onAbrirProducto, ordenCategorias, categoriasMeta = {}, categoriasPadre = {},
}: Props) {
    // Canasta (mig 083): solo decide si las pills de variación dejan su
    // espacio (PillsVariacion ya no dibuja nada si está apagada)
    const { habilitada: canastaActiva } = useCanasta()
    const { t } = useCatalogoI18n()
    // Miniaturas de platillos: `carta_fotos` (mig 118) es la bandera nueva y
    // sirve igual a la plantilla Carta y a los personalizados tipo carta
    // impresa (Santa Fe). El template legado 'menu-fotos' la sigue activando.
    const conFotos = config.carta_fotos === true || config.template === "menu-fotos"

    // ── Agrupación por sección/subsección + textos públicos (migs 101/110) ──
    const seccionesBase = construirSeccionesCatalogo(productos, categoriasPadre, ordenCategorias)

    // Categorías que van dentro del panel de mármol (mig 100). El campo guarda
    // el nombre (o varios separados por coma); el render toma el nombre visible
    // de cada categoría y lo compara normalizado para tolerar acentos.
    const marmolCategorias = new Set(
        String(config.seccion_destacada || "")
            .split(",")
            .map(normalizarCategoria)
            .filter(Boolean)
    )

    // Secciones visibles: cada sección usa su título público (o su nombre) y
    // su nota; cada subsección tiene los suyos. Las secciones marmoleadas
    // consecutivas con el MISMO título se funden en un solo panel (compatibilidad
    // con tenants que aún tienen dos raíces equivalentes).
    const secciones: SeccionMenu[] = []
    if (agrupado) {
        for (const base of seccionesBase) {
            const meta = categoriasMeta[base.nombre]
            const titulo = (meta?.titulo || "").trim() || base.nombre
            const nota = (meta?.nota || "").trim()
            const marmol = marmolCategorias.has(normalizarCategoria(base.nombre))
            const subsecciones: SubseccionMenu[] = base.subsecciones.map(sub => {
                const subMeta = categoriasMeta[sub.nombre]
                return {
                    clave: sub.nombre,
                    titulo: (subMeta?.titulo || "").trim() || sub.nombre,
                    nota: (subMeta?.nota || "").trim(),
                    items: sub.productos,
                }
            })
            const anterior = secciones[secciones.length - 1]
            if (
                marmol && anterior?.marmol &&
                normalizarCategoria(anterior.titulo) === normalizarCategoria(titulo)
            ) {
                anterior.categorias.push(base.nombre)
                anterior.itemsDirectos.push(...base.productosDirectos)
                anterior.subsecciones.push(...subsecciones)
                if (nota && !anterior.nota) anterior.nota = nota
                else if (nota && !anterior.nota.split("\n\n").includes(nota)) anterior.nota = `${anterior.nota}\n\n${nota}`
            } else {
                secciones.push({
                    clave: base.nombre,
                    titulo,
                    nota,
                    categorias: [base.nombre],
                    itemsDirectos: base.productosDirectos,
                    subsecciones,
                    marmol,
                })
            }
        }
    }
    const clavesNav = secciones.map(s => s.clave)
    const etiquetasNav = Object.fromEntries(secciones.map(s => [s.clave, s.titulo]))

    // ── Nav de categorías por anclas (sticky) ──
    const conChips = agrupado && config.mostrar_categorias !== false && secciones.length > 1
    const nav = useNavCategorias({
        categorias: clavesNav,
        habilitada: productos.length > 0 && conChips,
        anuncioTexto: config.anuncio_texto,
    })

    // Renglón de platillo estilo carta. En el menú público cada variación se
    // muestra como su propio renglón (override): así el cliente ve los precios
    // por presentación aunque la canasta esté desactivada.
    const renderRenglon = (p: ProductoPublico, enMarmol = false, override?: OverrideRenglon) => {
        // Servicios y compuestos no tienen inventario propio: nunca se "agotan"
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        const agotado = !esSinStock && p.stock_total <= 0
        const min = minPrecioDisponible(p)
        const foto = conFotos ? fotoPrincipalMenu(p) : ""
        // "desde" solo aporta si las variaciones tienen precios distintos cuando
        // el producto NO se desglosa; con override cada renglón lleva su precio.
        const preciosVar = (p.variaciones || []).map(v => v.precio)
        const mostrarDesde = !override && min.desde && new Set(preciosVar).size > 1
        const nombreNodo = (
            <span className="cat-menu-nombre">
                {override ? override.etiqueta : p.producto}
                {config.mostrar_stock && agotado && (
                    <span className="cat-menu-agotado">{t("comun.agotado")}</span>
                )}
            </span>
        )
        const precioNodo = config.mostrar_precios && (
            <span className="cat-menu-precio">
                {mostrarDesde && <span className="cat-menu-desde">{t("comun.desde")} </span>}
                {override
                    ? fmtPrecioMenu(override.precio)
                    : ((!min.desde && p.precio_min !== undefined && p.precio_max !== undefined && p.precio_max > p.precio_min)
                        ? <>{fmtPrecioMenu(p.precio_min)} – {fmtPrecioMenu(p.precio_max)}</>
                        : fmtPrecioMenu(min.precio))}
            </span>
        )
        const sufijoNodo = !override && config.mostrar_precios && p.sufijo_precio && (
            <p className="cat-menu-sufijo">{t("comun.por", { sufijo: p.sufijo_precio })}</p>
        )
        const descripcionNodo = p.descripcion && !override?.omitirDescripcion && (
            <p className="cat-menu-desc">{p.descripcion}</p>
        )
        // En Menú con fotos el precio va debajo del nombre para que todo el
        // texto quede alineado a la izquierda aunque solo algunos renglones
        // tengan miniatura a la derecha. En `menu` se conserva el renglón clásico.
        const contenido = conFotos ? (
            <>
                <div className="cat-menu-renglon cat-menu-renglon-fotos">{nombreNodo}</div>
                {precioNodo && <div className="cat-menu-precio-fila">{precioNodo}</div>}
                {sufijoNodo}
                {descripcionNodo}
            </>
        ) : (
            <>
                {/* Renglón: nombre .... precio */}
                <div className="cat-menu-renglon">
                    {nombreNodo}
                    <span className="cat-menu-puntos" aria-hidden="true" />
                    {precioNodo}
                </div>
                {/* Debajo: sufijo del precio + descripción */}
                {sufijoNodo}
                {descripcionNodo}
            </>
        )
        return (
            <div key={override?.clave ?? p.producto} className={`cat-menu-item${enMarmol ? " cat-menu-item-marmol" : ""}`}>
                <button
                    type="button"
                    className={`cat-menu-boton${conFotos ? " cat-menu-boton-fotos" : ""}`}
                    onClick={() => onAbrirProducto?.(p)}
                >
                    {conFotos ? (
                        <div className="cat-menu-fila">
                            <div className="cat-menu-fila-texto">{contenido}</div>
                            {foto && (
                                /* Miniatura cuadrada (relación global 1:1 / 4:5) a la
                                   derecha, recortada con cover al platillo: sin blur y
                                   sin desalinear los renglones que no tienen foto. */
                                <span
                                    className="cat-menu-thumb"
                                    aria-hidden="true"
                                    style={{ aspectRatio: relacionImagenCss(config.relacion_imagen) }}
                                >
                                    <img
                                        className="cat-menu-thumb-fg"
                                        src={optimizarImagenCloudinary(foto, 240)}
                                        srcSet={`${optimizarImagenCloudinary(foto, 120)} 120w, ${optimizarImagenCloudinary(foto, 240)} 240w, ${optimizarImagenCloudinary(foto, 360)} 360w`}
                                        sizes="(max-width: 640px) 88px, 104px"
                                        alt=""
                                        loading="lazy"
                                        decoding="async"
                                    />
                                </span>
                            )}
                        </div>
                    ) : contenido}
                </button>
                {/* Variaciones presionables (mig 083): debajo del renglón,
                    FUERA del button (HTML no permite botones anidados).
                    Tap = agrega esa variación exacta a la canasta. */}
                {canastaActiva && !override && (p.variaciones || []).length > 0 && (
                    <div className="cat-menu-variaciones">
                        <PillsVariacion producto={p.producto} variaciones={p.variaciones || []} imagen={p.imagen} tema={tema} />
                    </div>
                )}
                {/* Canasta (migración 083): flotando al borde derecho del renglón.
                    NO puede ir DENTRO del button (HTML prohíbe botones anidados).
                    Agotado no se puede pedir: no se dibuja. */}
                {!agotado && (
                    <div className="cat-menu-canasta">
                        <BotonCanasta
                            producto={p.producto}
                            precio={override ? override.precio : min.precio}
                            variacion={override?.variacion}
                            imagen={p.imagen}
                            sufijo_precio={override ? undefined : p.sufijo_precio}
                            onElegirVariacion={!override && (p.variaciones || []).length > 0 ? () => onAbrirProducto?.(p) : undefined}
                            tema={tema}
                            tamano={32}
                        />
                    </div>
                )}
            </div>
        )
    }

    /**
     * Lista de renglones de un grupo (sección directa o subsección). Si un
     * producto tiene variaciones se expande a un renglón por variación con su
     * precio propio. En grupos de un solo producto (Café, Limonadas, Agua
     * natural) las filas llevan solo el nombre de la variación; en grupos con
     * varios productos se distingue con "Producto · Variación".
     */
    const renderLista = (items: ProductoPublico[], enMarmol: boolean) => {
        const varianteSola = items.length === 1
        return items.flatMap(p => {
            const variaciones = p.variaciones || []
            if (variaciones.length === 0) return [renderRenglon(p, enMarmol)]
            return variaciones.map((v, idx) => (
                renderRenglon(p, enMarmol, {
                    clave: `${p.producto}::${v.nombre}`,
                    etiqueta: varianteSola ? v.nombre : `${p.producto} · ${v.nombre}`,
                    precio: v.precio,
                    omitirDescripcion: idx > 0,
                    variacion: v.nombre,
                })
            ))
        })
    }

    const renderCabecera = (titulo: string, nota: string) => (
        <div className="cat-menu-cabecera-grupo">
            {/* Header de sección estilo carta: línea / TÍTULO / línea */}
            <div className="cat-menu-cabecera">
                <span className="cat-menu-linea" aria-hidden="true" />
                <h2 className="cat-menu-titulo">{titulo}</h2>
                <span className="cat-menu-linea" aria-hidden="true" />
            </div>
            {nota && <p className="cat-menu-nota">{nota}</p>}
        </div>
    )

    return (
        <>
            {/* Centinela para detectar cuándo la barra empieza a seguir al viewport */}
            {nav.habilitada && (
                <div ref={nav.sentinelRef} style={{ height: 1, marginTop: -1, pointerEvents: "none", visibility: "hidden" }} />
            )}

            {/* Nav sticky de categorías a ancho completo del viewport */}
            {nav.habilitada && (
                <NavCategorias
                    categorias={clavesNav}
                    etiquetas={etiquetasNav}
                    activa={nav.catActiva}
                    pegada={nav.pegada}
                    topSticky={nav.topSticky}
                    onChange={nav.saltarA}
                    ariaLabel={t("comun.categorias_menu")}
                    buttonStyle={{ fontFamily: SERIF }}
                    tema={tema}
                />
            )}

            <main className="cat-menu-main">
                {productos.length === 0 ? (
                    <div className="cat-menu-vacio">
                        <p>{t("comun.sin_platillos")}</p>
                    </div>
                ) : !agrupado ? (
                    /* Modo plano: renglones sin encabezados de sección */
                    <div className="cat-menu-lista">
                        {productos.map(p => renderRenglon(p))}
                    </div>
                ) : (
                    <div className="cat-menu-categorias">
                        {secciones.map((sec, idx) => {
                            const cuerpo = (
                                <>
                                    {renderCabecera(sec.titulo, sec.nota)}
                                    {sec.itemsDirectos.length > 0 && (
                                        <div className="cat-menu-lista">
                                            {renderLista(sec.itemsDirectos, sec.marmol)}
                                        </div>
                                    )}
                                    {sec.subsecciones.map(sub => (
                                        <div key={sub.clave} className="cat-menu-subseccion">
                                            <h3 className="cat-menu-subtitulo">{sub.titulo}</h3>
                                            {sub.nota && <p className="cat-menu-subnota">{sub.nota}</p>}
                                            <div className="cat-menu-lista">
                                                {renderLista(sub.items, sec.marmol)}
                                            </div>
                                        </div>
                                    ))}
                                </>
                            )
                            return (
                                <section
                                    key={sec.clave}
                                    ref={el => {
                                        // Todas las categorías fundidas apuntan al
                                        // mismo nodo para que las anclas funcionen.
                                        for (const c of sec.categorias) nav.seccionesRef.current[c] = el
                                    }}
                                    className={`cat-menu-seccion${idx === 0 ? " cat-menu-seccion-primera" : ""}${sec.marmol ? " cat-menu-seccion-marmol" : ""}`}
                                >
                                    {sec.marmol ? (
                                        /* Panel marmoleado: cabecera en barra negra + renglones
                                           en tinta oscura (el fondo lo pone el tema/CSS). */
                                        <div className="cat-menu-marmol">
                                            {cuerpo}
                                        </div>
                                    ) : cuerpo}
                                </section>
                            )
                        })}
                    </div>
                )}

                {/* Mensaje de cierre del menú (migración 101) */}
                {config.mensaje_cierre && (
                    <p className="cat-menu-cierre">{config.mensaje_cierre}</p>
                )}
            </main>
        </>
    )
}
