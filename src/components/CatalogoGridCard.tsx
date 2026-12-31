"use client"
// ==============================================================================
// src/components/CatalogoGridCard.tsx
// Template Grid Card — port del diseño Santa Fé (AsaderoLayout).
// - Cards en grid 1/2/3 columnas con foto 4:3 (mismas proporciones/tamaños
//   de SF), nombre serif, separador dashed y precio destacado.
// - agrupado=true (default): secciones por categoría con encabezado bordeado.
// - agrupado=false: lista plana (grid sin encabezados).
// - Nav sticky de categorías por anclas (salta a la sección, marca la activa).
// ==============================================================================

import Icon from "@/components/ui/Icon"
import BotonCanasta from "@/components/catalogo/BotonCanasta"
import PillsVariacion from "@/components/catalogo/PillsVariacion"
import NavCategorias from "@/components/catalogo/NavCategorias"
import { useNavCategorias } from "@/hooks/useNavCategorias"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"
import { construirSeccionesCatalogo, minPrecioDisponible, resolverUrlImagenCatalogo } from "@/lib/catalogo-utils"
import { optimizarImagenRecorte } from "@/lib/image-utils"
import { fmtMoneda } from "@/lib/formato"
import { dimensionesRecorteImagen, relacionImagenCss } from "@/lib/relacion-imagen"
import { FUENTE_DISPLAY as SERIF, FUENTE_MONO as MONO } from "@/lib/catalogo-fuentes"
import type { CatalogoPlantillaProps, ProductoPublico } from "@/types"

type Props = CatalogoPlantillaProps

export default function CatalogoGridCard({ productos, config, tema, agrupado = true, onAbrirProducto, ordenCategorias, categoriasPadre = {}, giro }: Props) {
    const { t, tCategoria } = useCatalogoI18n()
    // ── Nav de categorías por anclas (sticky) + árbol sección/subsección ──
    const seccionesBase = construirSeccionesCatalogo(productos, categoriasPadre, ordenCategorias)
    const categoriasOrdenadas = seccionesBase.map(s => s.nombre)
    const conChips = agrupado && categoriasOrdenadas.length > 1
    const nav = useNavCategorias({
        categorias: categoriasOrdenadas,
        habilitada: productos.length > 0 && conChips,
        anuncioTexto: config.anuncio_texto,
    })

    // ── Card de platillo (port SF DishCard) ──
    const renderCard = (p: ProductoPublico) => {
        // Servicios y compuestos no tienen inventario propio: nunca se "agotan"
        const esSinStock = p.tipo_producto !== undefined && p.tipo_producto !== "stock"
        const agotado = !esSinStock && p.stock_total <= 0
        const url = resolverUrlImagenCatalogo(p.imagen)
        const min = minPrecioDisponible(p)
        const relacionCss = relacionImagenCss(config.relacion_imagen)
        const crop = dimensionesRecorteImagen(config.relacion_imagen, 800)
        return (
            <article
                key={p.producto}
                className="sfmc-card"
                onClick={() => onAbrirProducto?.(p)}
                style={{
                    borderRadius: 16,
                    border: `1px solid ${tema.border}`,
                    background: tema.bgCard,
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                    cursor: "pointer",
                }}
            >
                {/* Foto en la relación universal configurada con zoom suave al hover */}
                <div
                    className="sfmc-foto"
                    style={{
                        position: "relative",
                        aspectRatio: relacionCss,
                        overflow: "hidden",
                        background: tema.bg,
                    }}
                >
                    {p.imagen && p.imagen !== "No hay foto" ? (
                        <img
                            src={optimizarImagenRecorte(url, crop.ancho, crop.alto)}
                            alt={p.producto}
                            loading="lazy"
                            onError={e => { e.currentTarget.style.display = "none" }}
                        />
                    ) : (
                        <div style={{
                            width: "100%", height: "100%",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            opacity: 0.2,
                        }}>
                            <Icon name="Package" size={40} color={tema.textMuted} />
                        </div>
                    )}
                    <div style={{
                        position: "absolute", inset: 0, pointerEvents: "none",
                        background: "linear-gradient(to top, rgba(0,0,0,0.32), transparent)",
                    }} />
                    {config.mostrar_stock && !esSinStock && agotado && (
                        <span style={{
                            position: "absolute", top: 10, right: 10,
                            background: "rgba(239,68,68,0.95)", color: "#fff",
                            fontSize: "0.7rem", fontWeight: 800,
                            padding: "4px 10px", borderRadius: 12,
                        }}>{t("comun.agotado")}</span>
                    )}
                </div>

                {/* Info */}
                <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: 16 }}>
                    <h4 style={{
                        margin: 0,
                        fontFamily: SERIF,
                        fontSize: "calc(1.125rem * var(--fd-scale, 1))",
                        fontWeight: 600,
                        lineHeight: 1.3,
                        color: tema.text,
                    }}>
                        {p.producto}
                    </h4>
                    {p.descripcion && (
                        <p style={{
                            margin: "8px 0 0",
                            fontSize: "0.875rem",
                            lineHeight: 1.6,
                            color: `color-mix(in srgb, ${tema.text} 55%, transparent)`,
                            flex: 1,
                        }}>
                            {p.descripcion}
                        </p>
                    )}

                    {/* Variaciones presionables (mig 083): tap = agrega esa
                        variación exacta a la canasta sin abrir el modal.
                        El margen superior vive DENTRO del componente: cuando
                        devuelve null (canasta apagada) no deja hueco. */}
                    <PillsVariacion producto={p.producto} variaciones={p.variaciones || []} imagen={p.imagen} tema={tema} />

                    {/* Separación dashed + precio grande (port SF). Precio y
                        stock comparten renglón (datos); la acción de agregar
                        vive sola abajo — una sola línea se ve amontonada y
                        el botón desaparecía entre precio largo y chip */}
                    <div style={{
                        marginTop: 16,
                        borderTop: `1px dashed color-mix(in srgb, ${tema.text} 22%, transparent)`,
                        paddingTop: 14,
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                    }}>
                        <div style={{
                            display: "flex",
                            alignItems: "flex-end",
                            justifyContent: "space-between",
                            gap: 8,
                        }}>
                            <div>
                                <p style={{
                                    margin: 0,
                                    fontFamily: MONO,
                                    fontSize: "0.56rem",
                                    letterSpacing: "0.25em",
                                    textTransform: "uppercase",
                                    color: `color-mix(in srgb, ${tema.text} 35%, transparent)`,
                                }}>
                                    {p.sufijo_precio ? t("comun.por", { sufijo: p.sufijo_precio }) : t("comun.precio")}
                                </p>
                                {config.mostrar_precios && (
                                    <p style={{
                                        margin: "2px 0 0",
                                        fontFamily: SERIF,
                                        fontSize: "calc(1.5rem * var(--fd-scale, 1))",
                                        fontWeight: 600,
                                        lineHeight: 1,
                                        fontVariantNumeric: "tabular-nums",
                                        color: tema.primaryDark,
                                    }}>
                                        {min.desde && <span style={{ fontSize: "0.7rem", fontWeight: 600, opacity: 0.65, marginRight: 3 }}>{t("comun.desde")} </span>}
                                        {(!min.desde && p.precio_min !== undefined && p.precio_max !== undefined && p.precio_max > p.precio_min)
                                            ? <>{fmtMoneda(p.precio_min)} – {fmtMoneda(p.precio_max)}</>
                                            : fmtMoneda(min.precio)}
                                    </p>
                                )}
                            </div>
                            {config.mostrar_stock && !esSinStock && !agotado && (
                                <span style={{
                                    fontSize: "0.62rem", fontWeight: 600,
                                    flexShrink: 0,
                                    color: `color-mix(in srgb, ${tema.text} 40%, transparent)`,
                                    padding: "3px 8px", borderRadius: 10,
                                    border: `1px solid ${tema.border}`,
                                }}>
                                    {t("comun.en_stock", { n: p.stock_total })}
                                </span>
                            )}
                        </div>
                        {/* Canasta (migración 083): agrega directo; con variaciones
                            abre el modal para elegirla. Agotado no se puede pedir. */}
                        {!agotado && (
                            <div style={{ display: "flex", justifyContent: "flex-end" }}>
                                <BotonCanasta
                                    producto={p.producto}
                                    precio={min.precio}
                                    imagen={p.imagen}
                                    sufijo_precio={p.sufijo_precio}
                                    onElegirVariacion={(p.variaciones || []).length > 0 ? () => onAbrirProducto?.(p) : undefined}
                                    tema={tema}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </article>
        )
    }

    // Conteo por sección para las pills de la nav ("Bebidas 18")
    const conteosCategorias: Record<string, number> = {}
    seccionesBase.forEach(sec => {
        conteosCategorias[sec.nombre] = sec.productosDirectos.length +
            sec.subsecciones.reduce((n, sub) => n + sub.productos.length, 0)
    })

    return (
        <>
            {/* Layout de cards portado de SF: 1 col móvil, 2 sm, 3 lg */}
            <style>{`
.sfmc-grid { display: grid; grid-template-columns: 1fr; gap: 20px; }
@media (min-width: 640px) { .sfmc-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 1024px) { .sfmc-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.sfmc-card { color: inherit; text-decoration: none; transition: transform 0.3s ease, box-shadow 0.3s ease; will-change: transform; }
.sfmc-card:hover { transform: translateY(-4px); box-shadow: 0 25px 50px -12px rgba(0,0,0,0.35); }
.sfmc-foto img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s ease-out; }
.sfmc-card:hover .sfmc-foto img { transform: scale(1.04); }
.sfmc-modal-foto { aspect-ratio: 1 / 1; }
@media (min-width: 640px) { .sfmc-modal-foto { width: 55%; } }
`}</style>

            {/* Centinela para detectar cuándo la barra empieza a seguir al viewport */}
            {nav.habilitada && (
                <div ref={nav.sentinelRef} style={{ height: 1, marginTop: -1, pointerEvents: "none", visibility: "hidden" }} />
            )}

            {/* Nav sticky de categorías a ancho completo del viewport */}
            {nav.habilitada && (
                <NavCategorias
                    categorias={categoriasOrdenadas}
                    etiquetas={Object.fromEntries(categoriasOrdenadas.map(c => [c, tCategoria(c)]))}
                    activa={nav.catActiva}
                    pegada={nav.pegada}
                    topSticky={nav.topSticky}
                    onChange={nav.saltarA}
                    ariaLabel={t("comun.categorias_catalogo", {
                        nombre: giro === "restaurante" ? t("view.nombre_min_menu") : t("view.nombre_min_catalogo"),
                    })}
                    conteos={conteosCategorias}
                    tema={tema}
                />
            )}

            <main style={{ maxWidth: 1100, margin: "0 auto", padding: "16px 20px 60px" }}>
                {productos.length === 0 ? (
                    <div style={{ textAlign: "center", padding: 60, color: tema.textMuted }}>
                        <p style={{ fontSize: "0.95rem", fontWeight: 600 }}>{t("comun.sin_resultados")}</p>
                    </div>
                ) : !agrupado ? (
                    /* Modo plano: grid sin encabezados */
                    <div className="sfmc-grid">{productos.map(renderCard)}</div>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column" }}>
                        {seccionesBase.map((sec, idx) => {
                            const total = sec.productosDirectos.length +
                                sec.subsecciones.reduce((n, sub) => n + sub.productos.length, 0)
                            return (
                                <div key={sec.nombre} ref={el => { nav.seccionesRef.current[sec.nombre] = el }}>
                                    {/* Header de sección estilo SF: título serif + contador + línea */}
                                    <div style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: 12,
                                        borderBottom: `1px solid ${tema.border}`,
                                        paddingBottom: 14,
                                        margin: idx === 0 ? "16px 0 16px" : "36px 0 16px",
                                    }}>
                                        <h2 style={{
                                            margin: 0,
                                            fontFamily: SERIF,
                                            fontSize: "calc(1.55rem * var(--fd-scale, 1))",
                                            fontWeight: 600,
                                            letterSpacing: "-0.01em",
                                            color: tema.text,
                                            textTransform: "none",
                                        }}>
                                            {tCategoria(sec.nombre)}
                                        </h2>
                                        <span style={{
                                            fontSize: "0.68rem",
                                            fontWeight: 600,
                                            textTransform: "uppercase",
                                            letterSpacing: "0.2em",
                                            color: `color-mix(in srgb, ${tema.text} 30%, transparent)`,
                                            whiteSpace: "nowrap",
                                        }}>
                                            {total === 1
                                                ? t("comun.opcion", { n: 1 })
                                                : t("comun.opciones", { n: total })}
                                        </span>
                                    </div>

                                    {sec.productosDirectos.length > 0 && (
                                        <div className="sfmc-grid" style={{ marginBottom: sec.subsecciones.length ? 28 : 0 }}>
                                            {sec.productosDirectos.map(renderCard)}
                                        </div>
                                    )}
                                    {sec.subsecciones.map(sub => (
                                        <div key={sub.nombre} style={{ marginTop: 22 }}>
                                            <h3 style={{
                                                margin: "0 0 12px",
                                                fontFamily: SERIF,
                                                fontSize: "calc(1.08rem * var(--fd-scale, 1))",
                                                fontWeight: 600,
                                                letterSpacing: "0.06em",
                                                textTransform: "uppercase",
                                                color: tema.primaryDark,
                                            }}>
                                                {tCategoria(sub.nombre)}
                                            </h3>
                                            <div className="sfmc-grid">
                                                {sub.productos.map(renderCard)}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )
                        })}
                    </div>
                )}
            </main>
        </>
    )
}
