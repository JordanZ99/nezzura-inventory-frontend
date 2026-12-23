"use client"
// ==============================================================================
// src/components/CatalogoMenu.tsx
// Template Menú — carta SIN imágenes: secciones divididas por categoría,
// platillos con nombre, descripción y precio (así como una carta impresa).
// - Sin fotos, sin badges de stock (salvo "Agotado" si mostrar_stock).
// - Renglón estilo carta: nombre + línea punteada + precio.
// - Nav sticky de categorías por anclas (igual que Grid Card).
// - Tema "Dorado sobre Ladrillo" (globals.css): títulos dorados, ladrillo de
//   fondo y UNA categoría configurable (seccion_destacada) sobre mármol.
// - Categorías consecutivas con el mismo título público (migración 101) se
//   agrupan en un solo panel marmoleado (Bebidas + Coctelería del PDF).
// - El color/tipografía se resuelve por CSS con el data-theme del documento.
// ==============================================================================

import BotonCanasta from "@/components/catalogo/BotonCanasta"
import PillsVariacion from "@/components/catalogo/PillsVariacion"
import NavCategorias from "@/components/catalogo/NavCategorias"
import { useCanasta } from "@/hooks/useCanastaCatalogo"
import { useNavCategorias } from "@/hooks/useNavCategorias"
import { agruparPorCategoria, ordenarCategorias, minPrecioDisponible } from "@/lib/catalogo-utils"
import { fmtMoneda } from "@/lib/formato"
import { FUENTE_DISPLAY as SERIF } from "@/lib/catalogo-fuentes"
import type { CatalogoPlantillaProps, ProductoPublico } from "@/types"

type Props = Omit<CatalogoPlantillaProps, "busqueda">

interface SeccionMenu {
    /** Nombre de la categoría representante (clave del nav y del ref) */
    clave: string
    titulo: string
    nota: string
    categorias: string[]
    items: ProductoPublico[]
    marmol: boolean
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
 * Precio del menú sin centavos cuando es entero, como el impreso ($76 en vez
 * de $76.00). Solo aplica a esta plantilla; el modal conserva fmtMoneda.
 */
function fmtPrecioMenu(valor: number): string {
    const texto = fmtMoneda(valor)
    return Number.isInteger(valor) ? texto.replace(/\.00$/, "") : texto
}

export default function CatalogoMenu({
    productos, config, tema, agrupado = true, onAbrirProducto, ordenCategorias, categoriasMeta = {},
}: Props) {
    // Canasta (mig 083): solo decide si las pills de variación dejan su
    // espacio (PillsVariacion ya no dibuja nada si está apagada)
    const { habilitada: canastaActiva } = useCanasta()

    // ── Agrupación por categoría + textos públicos (migración 101) ──
    const agrupados = agruparPorCategoria(productos)
    const categoriasOrdenadas = ordenarCategorias(Object.keys(agrupados), ordenCategorias)

    // Categorías que van dentro del panel de mármol (mig 100). El campo guarda
    // el nombre (o varios separados por coma); el render toma el nombre visible
    // de cada categoría y lo compara normalizado para tolerar acentos.
    const marmolCategorias = new Set(
        String(config.seccion_destacada || "")
            .split(",")
            .map(normalizarCategoria)
            .filter(Boolean)
    )

    // Secciones visibles: cada categoría usa su título público (o su nombre) y
    // su nota. Las categorías marmoleadas consecutivas con el MISMO título se
    // funden en un solo panel (ej. Bebidas + Coctelería → "Para maridar tus
    // alimentos"), igual que en el menú impreso.
    const secciones: SeccionMenu[] = []
    if (agrupado) {
        for (const categoria of categoriasOrdenadas) {
            const meta = categoriasMeta[categoria]
            const titulo = (meta?.titulo || "").trim() || categoria
            const nota = (meta?.nota || "").trim()
            const marmol = marmolCategorias.has(normalizarCategoria(categoria))
            const anterior = secciones[secciones.length - 1]
            if (
                marmol && anterior?.marmol &&
                normalizarCategoria(anterior.titulo) === normalizarCategoria(titulo)
            ) {
                anterior.categorias.push(categoria)
                anterior.items.push(...agrupados[categoria])
                if (nota && !anterior.nota) anterior.nota = nota
                else if (nota && !anterior.nota.split("\n\n").includes(nota)) anterior.nota = `${anterior.nota}\n\n${nota}`
            } else {
                secciones.push({
                    clave: categoria,
                    titulo,
                    nota,
                    categorias: [categoria],
                    items: agrupados[categoria],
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

    // Renglón de platillo estilo carta
    const renderRenglon = (p: ProductoPublico, enMarmol = false) => {
        // Servicios y compuestos no tienen inventario propio: nunca se "agotan"
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        const agotado = !esSinStock && p.stock_total <= 0
        const min = minPrecioDisponible(p)
        return (
            <div key={p.producto} className={`cat-menu-item${enMarmol ? " cat-menu-item-marmol" : ""}`}>
                <button
                    type="button"
                    className="cat-menu-boton"
                    onClick={() => onAbrirProducto?.(p)}
                >
                    {/* Renglón: nombre .... precio */}
                    <div className="cat-menu-renglon">
                        <span className="cat-menu-nombre">
                            {p.producto}
                            {config.mostrar_stock && agotado && (
                                <span className="cat-menu-agotado">Agotado</span>
                            )}
                        </span>
                        <span className="cat-menu-puntos" aria-hidden="true" />
                        {config.mostrar_precios && (
                            <span className="cat-menu-precio">
                                {min.desde && <span className="cat-menu-desde">desde </span>}
                                {(!min.desde && p.precio_min !== undefined && p.precio_max !== undefined && p.precio_max > p.precio_min)
                                    ? <>{fmtPrecioMenu(p.precio_min)} – {fmtPrecioMenu(p.precio_max)}</>
                                    : fmtPrecioMenu(min.precio)}
                            </span>
                        )}
                    </div>
                    {/* Debajo: sufijo del precio + descripción */}
                    {config.mostrar_precios && p.sufijo_precio && (
                        <p className="cat-menu-sufijo">Por {p.sufijo_precio}</p>
                    )}
                    {p.descripcion && (
                        <p className="cat-menu-desc">{p.descripcion}</p>
                    )}
                </button>
                {/* Variaciones presionables (mig 083): debajo del renglón,
                    FUERA del button (HTML no permite botones anidados).
                    Tap = agrega esa variación exacta a la canasta. */}
                {canastaActiva && (p.variaciones || []).length > 0 && (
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
                            precio={min.precio}
                            imagen={p.imagen}
                            sufijo_precio={p.sufijo_precio}
                            onElegirVariacion={(p.variaciones || []).length > 0 ? () => onAbrirProducto?.(p) : undefined}
                            tema={tema}
                            tamano={32}
                        />
                    </div>
                )}
            </div>
        )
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
                    ariaLabel="Categorías del menú"
                    buttonStyle={{ fontFamily: SERIF }}
                    tema={tema}
                />
            )}

            <main className="cat-menu-main">
                {productos.length === 0 ? (
                    <div className="cat-menu-vacio">
                        <p>No se encontraron platillos.</p>
                    </div>
                ) : !agrupado ? (
                    /* Modo plano: renglones sin encabezados de sección */
                    <div className="cat-menu-lista">
                        {productos.map(p => renderRenglon(p))}
                    </div>
                ) : (
                    <div className="cat-menu-categorias">
                        {secciones.map((sec, idx) => {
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
                                            {renderCabecera(sec.titulo, sec.nota)}
                                            <div className="cat-menu-lista">
                                                {sec.items.map(p => renderRenglon(p, true))}
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            {renderCabecera(sec.titulo, sec.nota)}
                                            <div className="cat-menu-lista">
                                                {sec.items.map(p => renderRenglon(p))}
                                            </div>
                                        </>
                                    )}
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
