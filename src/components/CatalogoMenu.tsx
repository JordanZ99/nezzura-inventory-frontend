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
//   El color/tipografía se resuelve por CSS con el data-theme del documento;
//   el componente solo agrega las clases semánticas y el panel de mármol.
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

/** Normaliza un nombre de categoría para comparar sin importar acentos/mayúsculas. */
function normalizarCategoria(texto: string): string {
    return texto
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase()
}

export default function CatalogoMenu({ productos, config, tema, agrupado = true, onAbrirProducto, ordenCategorias }: Props) {
    // Canasta (mig 083): solo decide si las pills de variación dejan su
    // espacio (PillsVariacion ya no dibuja nada si está apagada)
    const { habilitada: canastaActiva } = useCanasta()
    // ── Nav de categorías por anclas (sticky) ──
    const agrupados = agruparPorCategoria(productos)
    const categoriasOrdenadas = ordenarCategorias(Object.keys(agrupados), ordenCategorias)
    const conChips = agrupado && config.mostrar_categorias !== false && categoriasOrdenadas.length > 1
    const nav = useNavCategorias({
        categorias: categoriasOrdenadas,
        habilitada: productos.length > 0 && conChips,
        anuncioTexto: config.anuncio_texto,
    })

    // Categorías que van dentro del panel de mármol (mig 100). El campo guarda
    // el nombre (o varios separados por coma); el render toma el nombre visible
    // de cada categoría y lo compara normalizado para tolerar acentos.
    const marmolCategorias = new Set(
        String(config.seccion_destacada || "")
            .split(",")
            .map(normalizarCategoria)
            .filter(Boolean)
    )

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
                                    ? <>{fmtMoneda(p.precio_min)} – {fmtMoneda(p.precio_max)}</>
                                    : fmtMoneda(min.precio)}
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

    const renderCabecera = (categoria: string) => (
        /* Header de sección estilo carta: línea / TÍTULO / línea */
        <div className="cat-menu-cabecera">
            <span className="cat-menu-linea" aria-hidden="true" />
            <h2 className="cat-menu-titulo">{categoria}</h2>
            <span className="cat-menu-linea" aria-hidden="true" />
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
                    categorias={categoriasOrdenadas}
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
                        {categoriasOrdenadas.map((categoria, idx) => {
                            const items = agrupados[categoria]
                            const enMarmol = marmolCategorias.has(normalizarCategoria(categoria))
                            return (
                                <section
                                    key={categoria}
                                    ref={el => { nav.seccionesRef.current[categoria] = el }}
                                    className={`cat-menu-seccion${idx === 0 ? " cat-menu-seccion-primera" : ""}${enMarmol ? " cat-menu-seccion-marmol" : ""}`}
                                >
                                    {enMarmol ? (
                                        /* Panel marmoleado: cabecera en barra negra + renglones
                                           en tinta oscura (el fondo lo pone el tema/CSS). */
                                        <div className="cat-menu-marmol">
                                            {renderCabecera(categoria)}
                                            <div className="cat-menu-lista">
                                                {items.map(p => renderRenglon(p, true))}
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            {renderCabecera(categoria)}
                                            <div className="cat-menu-lista">
                                                {items.map(p => renderRenglon(p))}
                                            </div>
                                        </>
                                    )}
                                </section>
                            )
                        })}
                    </div>
                )}
            </main>
        </>
    )
}
