"use client"
// ==============================================================================
// src/components/CatalogoMenu.tsx
// Template Menú — carta SIN imágenes: secciones divididas por categoría,
// platillos con nombre, descripción y precio (así como una carta impresa).
// - Sin fotos, sin badges de stock (salvo "Agotado" si mostrar_stock).
// - Renglón estilo carta: nombre + línea punteada + precio.
// - Nav sticky de categorías por anclas (igual que Grid Card).
// ==============================================================================

import BotonCanasta from "@/components/catalogo/BotonCanasta"
import PillsVariacion from "@/components/catalogo/PillsVariacion"
import NavCategorias from "@/components/catalogo/NavCategorias"
import { useCanasta } from "@/hooks/useCanastaCatalogo"
import { useNavCategorias } from "@/hooks/useNavCategorias"
import { agruparPorCategoria, ordenarCategorias, minPrecioDisponible } from "@/lib/catalogo-utils"
import { fmtMoneda } from "@/lib/formato"
import { FUENTE_DISPLAY as SERIF, FUENTE_MONO as MONO } from "@/lib/catalogo-fuentes"
import type { CatalogoPlantillaProps, ProductoPublico } from "@/types"

type Props = Omit<CatalogoPlantillaProps, "busqueda">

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

    // Renglón de platillo estilo carta
    const renderRenglon = (p: ProductoPublico) => {
        // Servicios y compuestos no tienen inventario propio: nunca se "agotan"
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        const agotado = !esSinStock && p.stock_total <= 0
        const min = minPrecioDisponible(p)
        return (
            <div key={p.producto} style={{ position: "relative" }}>
                <button
                onClick={() => onAbrirProducto?.(p)}
                style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    // El botón de canasta vive flotando a la derecha del renglón:
                    // el padding reserva su espacio para que el texto no lo pise.
                    padding: "12px 52px 14px 12px",
                    margin: 0,
                    border: "none",
                    borderRadius: 10,
                    background: "transparent",
                    cursor: "pointer",
                    color: "inherit",
                    transition: "background 0.15s",
                }}
                onMouseEnter={e => { e.currentTarget.style.background = `color-mix(in srgb, ${tema.text} 5%, transparent)` }}
                onMouseLeave={e => { e.currentTarget.style.background = "transparent" }}
            >
                {/* Renglón: nombre .... precio */}
                <div style={{ display: "flex", alignItems: "baseline", gap: 8, width: "100%" }}>
                    <span style={{
                        fontFamily: SERIF,
                        fontSize: "calc(1.05rem * var(--fd-scale, 1))",
                        fontWeight: 600,
                        lineHeight: 1.35,
                        color: tema.text,
                    }}>
                        {p.producto}
                        {config.mostrar_stock && agotado && (
                            <span style={{
                                marginLeft: 8,
                                fontSize: "0.62rem", fontWeight: 800, fontFamily: "inherit",
                                letterSpacing: "0.08em",
                                textTransform: "uppercase",
                                verticalAlign: "middle",
                                color: "#ef4444",
                            }}>Agotado</span>
                        )}
                    </span>
                    <span style={{
                        flex: 1,
                        minWidth: 24,
                        borderBottom: `2px dotted color-mix(in srgb, ${tema.text} 30%, transparent)`,
                        transform: "translateY(-4px)",
                    }} />
                    {config.mostrar_precios && (
                        <span style={{
                            fontFamily: SERIF,
                            fontSize: "calc(1.05rem * var(--fd-scale, 1))",
                            fontWeight: 600,
                            fontVariantNumeric: "tabular-nums",
                            color: tema.primaryDark,
                            whiteSpace: "nowrap",
                        }}>
                            {min.desde && <span style={{ fontSize: "0.66rem", fontWeight: 600, opacity: 0.65, marginRight: 3 }}>desde </span>}
                            {(!min.desde && p.precio_min !== undefined && p.precio_max !== undefined && p.precio_max > p.precio_min)
                                ? <>{fmtMoneda(p.precio_min)} – {fmtMoneda(p.precio_max)}</>
                                : fmtMoneda(min.precio)}
                        </span>
                    )}
                </div>
                {/* Debajo: sufijo del precio + descripción */}
                {config.mostrar_precios && p.sufijo_precio && (
                    <p style={{
                        margin: "2px 0 0",
                        fontFamily: MONO,
                        fontSize: "0.58rem",
                        letterSpacing: "0.2em",
                        textTransform: "uppercase",
                        color: `color-mix(in srgb, ${tema.text} 35%, transparent)`,
                    }}>
                        Por {p.sufijo_precio}
                    </p>
                )}
                {p.descripcion && (
                    <p style={{
                        margin: "2px 0 0",
                        fontSize: "0.85rem",
                        lineHeight: 1.55,
                        color: `color-mix(in srgb, ${tema.text} 55%, transparent)`,
                    }}>
                        {p.descripcion}
                    </p>
                )}
                </button>
                {/* Variaciones presionables (mig 083): debajo del renglón,
                    FUERA del button (HTML no permite botones anidados).
                    Tap = agrega esa variación exacta a la canasta. */}
                {canastaActiva && (p.variaciones || []).length > 0 && (
                    <div style={{ padding: "0 12px 10px" }}>
                        <PillsVariacion producto={p.producto} variaciones={p.variaciones || []} imagen={p.imagen} tema={tema} />
                    </div>
                )}
                {/* Canasta (migración 083): flotando al borde derecho del renglón.
                    NO puede ir DENTRO del button (HTML prohíbe botones anidados).
                    Agotado no se puede pedir: no se dibuja. */}
                {!agotado && (
                    <div style={{ position: "absolute", right: 6, top: 12 }}>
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

    return (
        <>
            <style>{`
.cmn-lista { border-bottom: 1px solid ${tema.border}; }
`}</style>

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

            <main style={{ maxWidth: 880, margin: "0 auto", padding: "16px 20px 60px" }}>
                {productos.length === 0 ? (
                    <div style={{ textAlign: "center", padding: 60, color: tema.textMuted }}>
                        <p style={{ fontSize: "0.95rem", fontWeight: 600 }}>No se encontraron platillos.</p>
                    </div>
                ) : !agrupado ? (
                    /* Modo plano: renglones sin encabezados de sección */
                    <div className="cmn-lista">
                        {productos.map(renderRenglon)}
                    </div>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column" }}>
                        {categoriasOrdenadas.map((categoria, idx) => {
                            const items = agrupados[categoria]
                            return (
                                <section key={categoria} ref={el => { nav.seccionesRef.current[categoria] = el }}>
                                    {/* Header de sección estilo carta: línea / TÍTULO / línea */}
                                    <div style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: 14,
                                        margin: idx === 0 ? "20px 0 30px" : "102px 0 30px",
                                    }}>
                                        <span style={{
                                            height: 1, flex: 1,
                                            background: `color-mix(in srgb, ${tema.text} 25%, transparent)`,
                                        }} />
                                        <h2 style={{
                                            margin: 0,
                                            fontFamily: SERIF,
                                            fontSize: "calc(1.3rem * var(--fd-scale, 1))",
                                            fontWeight: 600,
                                            letterSpacing: "0.12em",
                                            textTransform: "uppercase",
                                            color: tema.text,
                                            whiteSpace: "nowrap",
                                        }}>
                                            {categoria}
                                        </h2>
                                        <span style={{
                                            height: 1, flex: 1,
                                            background: `color-mix(in srgb, ${tema.text} 25%, transparent)`,
                                        }} />
                                    </div>
                                    {/* Renglones de platillos */}
                                    <div className="cmn-lista">
                                        {items.map(renderRenglon)}
                                    </div>
                                </section>
                            )
                        })}
                    </div>
                )}
            </main>
        </>
    )
}
