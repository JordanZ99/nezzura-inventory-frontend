"use client"
// ==============================================================================
// src/components/CatalogoModalProducto.tsx
// Modal de detalle de producto estilo "post de Instagram".
// - Header con logo + nombre del negocio + botón cerrar
// - Carrusel de fotos (principal + extras) con flechas, swipe táctil y dots
// - Contador "1 / N" sobre la foto
// - Precio, categorías, stock y descripción completa
// Respeta las opciones del catálogo: mostrar_precios, mostrar_stock, mostrar_categorias.
// ==============================================================================

import { useCallback, useEffect, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import SlidingPills from "@/components/ui/SlidingPills"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import { useCanasta } from "@/hooks/useCanastaCatalogo"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"
import { fmtMoneda } from "@/lib/formato"
import { resolverUrlImagenCatalogo } from "@/lib/catalogo-utils"
import { FUENTE_DISPLAY as SERIF, FUENTE_MONO as MONO } from "@/lib/catalogo-fuentes"
import type { CatalogoConfigPublico, PaletaTema, ProductoPublico } from "@/types"

interface Props {
    producto: ProductoPublico
    config: CatalogoConfigPublico
    tema: PaletaTema
    giro?: string
    onClose: () => void
    // Modo Grid Card: lista visible para navegar platillos con las flechas
    // laterales + callback para mostrar otro producto.
    listaNavegable?: ProductoPublico[]
    onNavegar?: (p: ProductoPublico) => void
}

function resolverImagen(url: string): string {
    return resolverUrlImagenCatalogo(url)
}

/** "3" para enteros, "2.5" para fracciones (sin ceros de más). */
function textoStock(n: number): string {
    return Number.isInteger(n) ? String(n) : String(parseFloat(n.toFixed(3)))
}

/**
 * Descarga una imagen como archivo (fetch → blob → a[download]).
 * Fallback: abre la imagen en otra pestaña si el fetch falla.
 */
async function descargarImagen(url: string, nombre: string) {
    try {
        const res = await fetch(url)
        if (!res.ok) throw new Error("HTTP " + res.status)
        const blob = await res.blob()
        // Extensión según el tipo del blob (o la URL como fallback)
        let ext = ""
        if (blob.type === "image/png") ext = ".png"
        else if (blob.type === "image/webp") ext = ".webp"
        else if (blob.type === "image/jpeg") ext = ".jpg"
        else {
            try {
                const m = new URL(url).pathname.match(/\.([a-zA-Z0-9]+)$/)
                if (m) ext = "." + m[1].toLowerCase()
            } catch { /* URL inválida */ }
        }
        if (!ext) ext = ".jpg"
        const objUrl = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = objUrl
        a.download = `${nombre}${ext}`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        setTimeout(() => URL.revokeObjectURL(objUrl), 3000)
    } catch {
        // Fallback: abrir la imagen para guardarla manualmente
        window.open(url, "_blank")
    }
}

export default function CatalogoModalProducto({ producto, config, tema, giro, onClose, listaNavegable, onNavegar }: Props) {
    const { t, tCategoria } = useCatalogoI18n()
    const variaciones = producto.variaciones || []
    // Si el producto tiene variaciones, las agotadas no se pueden elegir (se
    // muestran deshabilitadas con su badge "Agotado"). Compuestos y servicios
    // no tienen inventario propio: sus variaciones siempre están disponibles.
    const esSinStockVar = producto.tipo_producto !== undefined && producto.tipo_producto !== "stock"
    const stockPorVar = variaciones.length > 0 && !esSinStockVar
    // Estilo AliExpress: NINGUNA variación seleccionada por defecto. Se ven las
    // fotos base primero; al elegir una variación, el precio cambia y el
    // carrusel salta a la foto de esa variación (si tiene).
    const [variacionSel, setVariacionSel] = useState("")
    const variacionActual = variaciones.find(v => v.nombre === variacionSel) || null
    // Precio sin selección: "desde $X" (mínimo) si hay precios distintos;
    // si todas cuestan lo mismo, se muestra el precio sin prefijo.
    // Con stock por variación, el mínimo considera solo las disponibles
    // (misma semántica que minPrecioDisponible del grid).
    const preciosMin = (stockPorVar ? variaciones.filter(v => (v.stock ?? 0) > 0) : variaciones).map(v => v.precio)
    const hayPreciosDistintos = new Set(preciosMin).size > 1
    const precioMinimo = preciosMin.length > 0 ? Math.min(...preciosMin) : producto.precio_venta
    const precioMostrado = variacionActual ? variacionActual.precio : precioMinimo
    const sufijoMostrado = variacionActual ? "" : producto.sufijo_precio

    // ── Canasta (migración 083) ──
    // El modal agrega la variación EXACTA elegida (o el producto base si no
    // tiene variaciones). Si hay variaciones y ninguna elegida, el botón
    // queda deshabilitado pidiendo la elección: nunca se agrega "cualquiera".
    // OJO: este bloque va DESPUÉS de variacionSel/precioMostrado (los usa).
    const canasta = useCanasta()
    const [agregadoModal, setAgregadoModal] = useState(false)
    const requiereEleccion = variaciones.length > 0 && !variacionSel

    const agregarACanasta = () => {
        if (requiereEleccion) return
        canasta.agregar({
            producto: producto.producto,
            variacion: variacionSel || undefined,
            precio: precioMostrado,
            imagen: producto.imagen !== "No hay foto" ? producto.imagen : undefined,
            sufijo_precio: sufijoMostrado,
        })
        setAgregadoModal(true)
        setTimeout(() => setAgregadoModal(false), 1200)
    }

    // ── Rango por lote (mismo producto comprado a precios distintos) ──
    // Solo aplica SIN variaciones: con variaciones gobierna el "desde $X" de
    // las presentaciones y el desglose de lotes se omite. Con stock total 0
    // no hay rango que mostrar (el backend ya no envía precios sin stock).
    const preciosLote = variaciones.length === 0
        ? (producto.precios || []).filter(x => (x.stock ?? 0) > 0)
        : []
    const hayRangoLotes = new Set(preciosLote.map(x => x.precio)).size > 1
    const minLote = hayRangoLotes ? Math.min(...preciosLote.map(x => x.precio)) : 0
    const maxLote = hayRangoLotes ? Math.max(...preciosLote.map(x => x.precio)) : 0

    // Galería estilo AliExpress: fotos BASE primero (portada + extras), después
    // las fotos de TODAS las variaciones (deduplicadas, sin "No hay foto").
    const galeria = (() => {
        const lista: string[] = []
        const agregar = (u: string) => {
            if (!u || u === "No hay foto") return
            const resuelta = resolverImagen(u)
            if (resuelta && !lista.includes(resuelta)) lista.push(resuelta)
        }
        agregar(producto.imagen)
        ;(producto.imagenes || []).forEach(agregar)
        variaciones.forEach(v => agregar(v.foto ?? ""))
        return lista
    })()

    // ¿El producto tiene alguna foto para mostrar? (principal + extras + variaciones).
    // Sin fotos el modal reduce a una card de solo info (sin contenedor de imagen).
    const conFoto = galeria.length > 0

    const [indice, setIndice] = useState(0)
    const touchX = useRef<number | null>(null)
    // Controla el swap: primero se ve la w_600 (ya en caché desde el grid) y
    // cuando la w_1200 termina de cargar, la reemplaza al instante (sin fundido).
    const [imagenLista, setImagenLista] = useState(false)

    // Al cambiar de variación, saltar a la foto de esa variación (estilo
    // AliExpress). Si la variación no tiene foto, el carrusel se queda donde está.
    useEffect(() => {
        const v = variaciones.find(x => x.nombre === variacionSel)
        if (!v?.foto) return
        const idx = galeria.indexOf(resolverImagen(v.foto))
        if (idx >= 0) setIndice(idx)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [variacionSel])

    const anterior = () => setIndice(i => Math.max(0, i - 1))
    const siguiente = () => setIndice(i => Math.min(galeria.length - 1, i + 1))

    const indiceSeguro = galeria.length > 0 ? Math.min(indice, galeria.length - 1) : 0
    const fotoActual = galeria.length > 0 ? galeria[indiceSeguro] : ""
    // Versión optimizada SOLO para mostrar (ahorra bandwidth): la descarga
    // sigue usando fotoActual (URL original en máxima calidad).
    const fotoActualOptimizada = optimizarImagenCloudinary(fotoActual, 1200)
    // Primer stage: la misma w_600 del grid (ya en caché del navegador → instantáneo)
    const fotoRapida = optimizarImagenCloudinary(fotoActual, 600)

    // ── Alta natural de la imagen (modo Grid Card) ──
    // Al cargar mide naturalWidth/naturalHeight y da al contenedor esa
    // proporción exacta: el modal crece con la imagen y nunca la recorta.
    const [dimFoto, setDimFoto] = useState<{ w: number; h: number } | null>(null)
    // La w_600 solo mide (si disparara el swap, se vería vacío hasta la w_1200)
    const medirRapida = (e: React.SyntheticEvent<HTMLImageElement>) => {
        const img = e.currentTarget
        if (!dimFoto && img.naturalWidth > 0 && img.naturalHeight > 0) {
            setDimFoto({ w: img.naturalWidth, h: img.naturalHeight })
        }
    }
    // La w_1200 mide y habilita el swap visual
    const medirFoto = (e: React.SyntheticEvent<HTMLImageElement>) => {
        setImagenLista(true)
        const img = e.currentTarget
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            setDimFoto({ w: img.naturalWidth, h: img.naturalHeight })
        }
    }

    // Al cambiar de foto (producto o swipe), volver al estado "cargando"
    // para que el swap se repita con cada imagen nueva.
    useEffect(() => {
        setImagenLista(false)
        setDimFoto(null)
    }, [fotoActualOptimizada])

    // Al cambiar de platillo (flechas del teclado o flechas laterales del modal),
    // volver a la foto de portada y limpiar la variación seleccionada, como si
    // el nuevo platillo se abriera desde cero.
    useEffect(() => {
        setIndice(0)
        setVariacionSel("")
    }, [producto])

    // Servicios y compuestos no tienen inventario propio: nunca se "agotan"
    const esSinStock = producto.tipo_producto !== undefined && producto.tipo_producto !== "stock"
    const agotado = !esSinStock && producto.stock_total <= 0
    // Nombre base para los archivos descargados + descarga de todas las fotos
    const nombreBase = (producto.producto || "foto").replace(/[^a-zA-Z0-9áéíóúñÑ\s-]/g, "").trim() || "foto"
    const descargarTodas = () => {
        galeria.forEach((url, i) => {
            setTimeout(() => descargarImagen(url, i === 0 ? nombreBase : `${nombreBase} (${i + 1})`), i * 400)
        })
    }

    const estiloFlecha: React.CSSProperties = {
        position: "absolute",
        top: "50%",
        transform: "translateY(-50%)",
        width: 34, height: 34,
        borderRadius: "50%",
        border: "none",
        background: "rgba(0,0,0,0.45)",
        color: "#fff",
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transition: "background 0.15s",
    }

    // Deteca pantallas chicas (<640px, mismo breakpoint que las media queries
    // del modo Grid Card). En móvil el modal split colapsa (la foto no tiene
    // ancho y sus hijos son absolutas) → se reusa el modal estilo IG que sí
    // está probado en móvil. Componente que solo monta tras click de usuario,
    // por lo que leer window en el initializer no genera mismatch de SSR.
    const [esPantallaChica, setEsPantallaChica] = useState(
        () => typeof window !== "undefined" && window.matchMedia("(max-width: 639.98px)").matches
    )
    useEffect(() => {
        const mq = window.matchMedia("(max-width: 639.98px)")
        const actualizar = () => setEsPantallaChica(mq.matches)
        actualizar()
        mq.addEventListener("change", actualizar)
        return () => mq.removeEventListener("change", actualizar)
    }, [])

    // Teclado del modal: Escape cierra; flechas en dos niveles:
    //   ← / →         = FOTO del carrusel (si el platillo tiene >1 foto)
    //   Shift+← / →   = PLATILLO anterior/siguiente de la lista del menú
    // Si el platillo solo tiene 1 foto, ← / → salta directo al platillo:
    // el caso común (carta con una foto por platillo) se siente igual que antes.
    const onTeclaGlobal = useCallback((e: KeyboardEvent) => {
        if (e.key === "Escape") {
            onClose()
            return
        }
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
        const lista = listaNavegable || []
        const idxLista = lista.findIndex(p => p.producto === producto.producto)
        const puedeNavegarPlatillo = lista.length > 1 && idxLista >= 0
        const navegarPlatillo = () => {
            if (!puedeNavegarPlatillo) return
            const destino = e.key === "ArrowLeft" ? lista[idxLista - 1] : lista[idxLista + 1]
            if (destino) {
                e.preventDefault()
                onNavegar?.(destino)
            }
        }
        if (e.shiftKey) {
            navegarPlatillo()
            return
        }
        if (galeria.length > 1) {
            e.preventDefault()
            if (e.key === "ArrowLeft") setIndice(i => Math.max(0, i - 1))
            else setIndice(i => Math.min(galeria.length - 1, i + 1))
            return
        }
        navegarPlatillo()
    }, [onClose, listaNavegable, producto.producto, galeria.length, onNavegar])

    // Bloquear el scroll de la página (body + html) mientras el modal está abierto
    // y registrar el manejo del teclado
    useEffect(() => {
        const prevBody = document.body.style.overflow
        const prevHtml = document.documentElement.style.overflow
        document.body.style.overflow = "hidden"
        document.documentElement.style.overflow = "hidden"
        window.addEventListener("keydown", onTeclaGlobal)
        return () => {
            document.body.style.overflow = prevBody
            document.documentElement.style.overflow = prevHtml
            window.removeEventListener("keydown", onTeclaGlobal)
        }
    }, [onTeclaGlobal])

    // Viewport vivo para que el modal split nunca supere el alto disponible:
    // una foto vertical ya no empuja el modal más allá de la pantalla y obliga
    // a hacer scroll exterior. Se recalcula al redimensionar u orientar.
    const [ventana, setVentana] = useState(() => ({
        ancho: typeof window !== "undefined" ? window.innerWidth : 1280,
        alto: typeof window !== "undefined" ? window.innerHeight : 800,
    }))
    useEffect(() => {
        const actualizar = () => setVentana({ ancho: window.innerWidth, alto: window.innerHeight })
        window.addEventListener("resize", actualizar)
        window.addEventListener("orientationchange", actualizar)
        return () => {
            window.removeEventListener("resize", actualizar)
            window.removeEventListener("orientationchange", actualizar)
        }
    }, [])

    // Geometría del modal de escritorio: la foto conserva su relación natural
    // pero se reduce si su alto excede el máximo visible; el modal se estrecha
    // con ella para que foto + info quepan completos sin scrollbar exterior.
    // El panel de info conserva ~45% (con mínimo legible) y hace scroll solo
    // por dentro si el contenido es más alto que la foto.
    const altoMaxModal = Math.max(320, Math.min(ventana.alto * 0.88, ventana.alto - 24))
    const anchoMaxModal = Math.min(960, Math.max(320, ventana.ancho - 24))
    const anchoInfo = Math.min(432, Math.max(300, Math.round(anchoMaxModal * 0.45)))
    const relacionFoto = dimFoto && dimFoto.h > 0 ? dimFoto.w / dimFoto.h : 1
    const anchoFotoBase = Math.max(200, anchoMaxModal - anchoInfo)
    const altoFoto = Math.min(anchoFotoBase / relacionFoto, altoMaxModal)
    const anchoFoto = Math.round(altoFoto * relacionFoto)
    const anchoModal = Math.min(anchoMaxModal, anchoInfo + anchoFoto)

    // ══════════════════════════════════════════════════════════════════════
    // MODAL DE PRODUCTO (escritorio) — port del DishModal de Santa Fé:
    // foto grande a la izquierda (55%, badge de categoría abajo), info a la
    // derecha (desc, dashed, precio serif grande, variaciones, tags, footer).
    // Es el modal DEFAULT de TODAS las plantillas (grid-clasico, grid-card,
    // menu): eligió grid-card y el resto de catálogos lo reusa.
    // En pantallas chicas el split colapsa (la foto no tiene ancho y sus
    // hijos son absolutos) → se usa el modal IG (más abajo), probado en móvil.
    // ══════════════════════════════════════════════════════════════════════
    if (!esPantallaChica) {
        return (
            <div
                style={{
                    position: "fixed", inset: 0, zIndex: 10000,
                    display: "flex", alignItems: "flex-start", justifyContent: "center",
                    background: "rgba(0,0,0,0.8)",
                    backdropFilter: "blur(4px)",
                    WebkitBackdropFilter: "blur(4px)",
                    padding: 12, overflowX: "hidden",
                }}
                onClick={onClose}
            >
                <style>{`@keyframes cataPop { from { opacity: 0; transform: scale(0.97); } to { opacity: 1; transform: none; } } .cata-modal-carrusel::-webkit-scrollbar { display: none; }`}</style>

                {/* Contenedor relativo para las flechas laterales (port SF) */}
                <div style={{ position: "relative", margin: "auto", width: "100%", maxWidth: anchoModal }}>
                    {/* Flechas prev/next: navegan entre PLATILLOS de la lista visible */}
                    {(() => {
                        const lista = listaNavegable || []
                        const idx = lista.findIndex(p => p.producto === producto.producto)
                        const hayNav = lista.length > 1 && idx >= 0
                        return hayNav ? (
                            <>
                                {idx > 0 && (
                                    <button
                                        onClick={e => { e.stopPropagation(); onNavegar?.(lista[idx - 1]) }}
                                        aria-label={t("modal.platillo_anterior")}
                                        title={t("modal.platillo_anterior_title")}
                                        style={{
                                            position: "absolute", top: "50%", right: "calc(100% + 12px)",
                                            transform: "translateY(-50%)", zIndex: 30,
                                            width: 46, height: 46, borderRadius: 999,
                                            border: "none", background: "rgba(0,0,0,0.6)",
                                            color: "rgba(255,255,255,0.7)", cursor: "pointer",
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                            transition: "background 0.15s, color 0.15s",
                                        }}
                                        onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.85)"; e.currentTarget.style.color = "#fff" }}
                                        onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.6)"; e.currentTarget.style.color = "rgba(255,255,255,0.7)" }}
                                    >
                                        <Icon name="ChevronLeft" size={24} />
                                    </button>
                                )}
                                {idx < lista.length - 1 && (
                                    <button
                                        onClick={e => { e.stopPropagation(); onNavegar?.(lista[idx + 1]) }}
                                        aria-label={t("modal.platillo_siguiente")}
                                        title={t("modal.platillo_siguiente_title")}
                                        style={{
                                            position: "absolute", top: "50%", left: "calc(100% + 12px)",
                                            transform: "translateY(-50%)", zIndex: 30,
                                            width: 46, height: 46, borderRadius: 999,
                                            border: "none", background: "rgba(0,0,0,0.6)",
                                            color: "rgba(255,255,255,0.7)", cursor: "pointer",
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                            transition: "background 0.15s, color 0.15s",
                                        }}
                                        onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.85)"; e.currentTarget.style.color = "#fff" }}
                                        onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.6)"; e.currentTarget.style.color = "rgba(255,255,255,0.7)" }}
                                    >
                                        <Icon name="ChevronRight" size={24} />
                                    </button>
                                )}
                            </>
                        ) : null
                    })()}

                <div
                    onClick={e => e.stopPropagation()}
                    style={{
                        background: tema.bg,
                        borderRadius: 16,
                        border: `1px solid ${tema.border}`,
                        boxShadow: "0 25px 60px rgba(0,0,0,0.6)",
                        maxWidth: anchoModal,
                        width: "100%",
                        margin: "auto",
                        maxHeight: altoMaxModal,
                        overflow: "hidden",
                        display: "flex",
                        flexDirection: "column",
                        animation: "cataPop 0.22s ease-out",
                    }}
                >
                    <div className="sfmc-form-split" style={{ maxHeight: altoMaxModal, minHeight: 0 }}>
                    <style>{`.sfmc-form-split { display: flex; flex-direction: column; } @media (min-width: 640px) { .sfmc-form-split { flex-direction: row; } }
/* Medidas del modal: el ancho de la foto y del modal se calculan en JS con
   la relación natural de la imagen y el alto visible para evitar scroll
   exterior en fotos verticales. Esta regla es solo el fallback inicial. */
.sfmc-modal-foto { aspect-ratio: 1 / 1; }
/* Flechas de FOTO del carrusel: solo se revelan al pasar el cursor por la
   foto (o al enfocarlas con Tab) para saturar menos el modal. El swipe
   táctil sigue funcionando en tabletas sin hover. */
.sfmc-btn-foto { opacity: 0; transition: opacity .2s ease; }
.sfmc-modal-foto:hover .sfmc-btn-foto { opacity: 1; }
.sfmc-btn-foto:focus-visible { opacity: 1; }`}</style>

                    {/* IZQUIERDA: foto protagonista (su altura natural define la del modal).
                        Sin fotos se omite por completo: el modal queda como card de solo info. */}
                    {conFoto && (
                    <div
                        className="sfmc-modal-foto"
                        style={{
                            position: "relative",
                            overflow: "hidden",
                            background: tema.bgCard,
                            flexShrink: 0,
                            touchAction: "pan-y",
                            alignSelf: "flex-start",
                            width: anchoFoto,
                            height: altoFoto,
                        }}
                        onTouchStart={e => { touchX.current = e.touches[0].clientX }}
                        onTouchEnd={e => {
                            if (touchX.current === null) return
                            const dx = e.changedTouches[0].clientX - touchX.current
                            touchX.current = null
                            if (Math.abs(dx) > 40) (dx < 0 ? siguiente() : anterior())
                        }}
                    >
                        {fotoActual ? (
                            <div style={{ position: "absolute", inset: 0 }}>
                                <img
                                    src={fotoRapida}
                                    alt=""
                                    aria-hidden
                                    onLoad={medirRapida}
                                    style={{
                                        position: "absolute", inset: 0,
                                        width: "100%", height: "100%",
                                        objectFit: "cover",
                                        display: imagenLista ? "none" : "block",
                                    }}
                                />
                                <img
                                    src={fotoActualOptimizada}
                                    alt={producto.producto}
                                    onLoad={medirFoto}
                                    style={{
                                        position: "absolute", inset: 0,
                                        width: "100%", height: "100%",
                                        objectFit: "cover",
                                        display: imagenLista ? "block" : "none",
                                    }}
                                />
                            </div>
                        ) : (
                            <div style={{
                                width: "100%", height: "100%",
                                display: "flex", alignItems: "center", justifyContent: "center",
                                opacity: 0.2,
                            }}>
                                <Icon name="Package" size={56} color={tema.textMuted} />
                            </div>
                        )}
                        {/* Gradiente inferior (port SF) */}
                        <div style={{
                            position: "absolute", inset: 0, pointerEvents: "none",
                            background: `linear-gradient(to top, ${tema.bg}33, transparent)`,
                        }} />

                        {/* Cerrar (sobre la foto, como SF) */}
                        <button
                            onClick={onClose}
                            aria-label={t("comun.cerrar")}
                            style={{
                                position: "absolute", top: 8, right: 8, zIndex: 10,
                                width: 34, height: 34, borderRadius: "50%",
                                border: "none", background: "rgba(0,0,0,0.6)",
                                color: "rgba(255,255,255,0.85)", cursor: "pointer",
                                display: "flex", alignItems: "center", justifyContent: "center",
                                transition: "background 0.15s",
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.8)" }}
                            onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.6)" }}
                        >
                            <Icon name="X" size={18} />
                        </button>

                        {/* Descargar foto (si el tenant lo permite) */}
                        {config.permitir_descarga && fotoActual && (
                            <button
                                onClick={e => { e.stopPropagation(); descargarImagen(fotoActual, nombreBase) }}
                                aria-label={t("modal.descargar_foto")}
                                title={t("modal.descargar_foto")}
                                style={{
                                    position: "absolute", top: 8, left: 8, zIndex: 10,
                                    width: 34, height: 34, borderRadius: "50%",
                                    border: "none", background: "rgba(0,0,0,0.45)",
                                    color: "#fff", cursor: "pointer",
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    transition: "background 0.15s",
                                }}
                                onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.7)" }}
                                onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.45)" }}
                            >
                                <Icon name="Download" size={16} />
                            </button>
                        )}

                        {/* Flechas del carrusel (solo si hay más de una foto).
                            Se rotulan con hint para descubrirlas al hover. */}
                        {galeria.length > 1 && indiceSeguro > 0 && (
                            <button
                                onClick={e => { e.stopPropagation(); anterior() }}
                                aria-label={t("modal.foto_anterior")}
                                title={t("modal.foto_anterior_title")}
                                className="sfmc-btn-foto"
                                style={{ ...estiloFlecha, left: 10 }}
                                onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.7)" }}
                                onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.45)" }}
                            >
                                <Icon name="ChevronLeft" size={18} />
                            </button>
                        )}
                        {galeria.length > 1 && indiceSeguro < galeria.length - 1 && (
                            <button
                                onClick={e => { e.stopPropagation(); siguiente() }}
                                aria-label={t("modal.foto_siguiente")}
                                title={t("modal.foto_siguiente_title")}
                                className="sfmc-btn-foto"
                                style={{ ...estiloFlecha, right: 10 }}
                                onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.7)" }}
                                onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.45)" }}
                            >
                                <Icon name="ChevronRight" size={18} />
                            </button>
                        )}

                        {/* Badge de sección (bottom-left, port SF) */}
                        <span style={{
                            position: "absolute", bottom: 12, left: 12,
                            background: "rgba(0,0,0,0.5)", color: "rgba(255,255,255,0.7)",
                            backdropFilter: "blur(4px)",
                            fontSize: "0.62rem", fontWeight: 600,
                            textTransform: "uppercase", letterSpacing: 1,
                            padding: "4px 12px", borderRadius: 999,
                        }}>
                            {(producto.categoria && tCategoria(producto.categoria[0])) || config.titulo || t(giro === "restaurante" ? "view.nombre_menu" : "view.nombre_catalogo")}
                        </span>

                        {/* Contador de fotos */}
                        {galeria.length > 1 && (
                            <span style={{
                                position: "absolute", top: 12, left: 54,
                                background: "rgba(0,0,0,0.5)", color: "#fff",
                                fontSize: "0.66rem", fontWeight: 700,
                                padding: "3px 10px", borderRadius: 12,
                            }}>
                                {indiceSeguro + 1} / {galeria.length}
                            </span>
                        )}
                    </div>
                    )}

                    {/* DERECHA: info */}
                    <div
                        className="sfmc-form-info"
                        style={{
                            flex: 1,
                            minWidth: 0,
                            minHeight: 0,
                            maxHeight: altoMaxModal,
                            overflow: "hidden",
                            ...(conFoto ? {} : { width: "100%" }),
                            display: "flex",
                            flexDirection: "column",
                            background: tema.bg,
                        }}
                    >
                        {/* Header: solo el nombre (sin ícono decorativo: el catálogo
                            público atiende a cualquier giro y UtensilsCrossed solo
                            tendría sentido para restaurantes) */}
                        <div style={{
                            display: "flex", alignItems: "center", gap: 12,
                            padding: "16px 20px",
                            borderBottom: `1px solid ${tema.border}`,
                        }}>
                            <div style={{ minWidth: 0 }}>
                                <p style={{
                                    margin: 0, fontSize: "0.9rem", fontWeight: 700,
                                    letterSpacing: 0.3, color: tema.text,
                                    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                                }}>
                                    {producto.producto}
                                </p>
                                {sufijoMostrado && (
                                    <p style={{ margin: 0, fontSize: "0.72rem", color: tema.textMuted }}>
                                        {t("comun.por", { sufijo: sufijoMostrado })}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Contenido deslizable */}
                        <div className="cata-modal-carrusel" style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "16px 20px" }}>
                            {/* Variaciones (selector, igual que en el modo IG): primero el
                                selector para que el precio de abajo refleje la elección */}
                            {variaciones.length > 0 && (
                                <SlidingPills
                                    items={variaciones.map(v => {
                                        const agotada = stockPorVar && (v.stock ?? 0) <= 0
                                        // Tamaño propio (066): pill "X cm" junto al nombre,
                                        // salvo que el nombre ya lo mencione (ej. "30 cm").
                                        const muestraTamano = v.tamano_cm != null && !/cm/i.test(v.nombre)
                                        return {
                                            value: v.nombre,
                                            disabled: agotada,
                                            label: (
                                                <>
                                                    {v.nombre}
                                                    {muestraTamano && (
                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: "0.66rem", fontWeight: 600, opacity: 0.8 }}>
                                                            <Icon name="Ruler" size={11} /> {Number(v.tamano_cm)} cm
                                                        </span>
                                                    )}
                                                    {stockPorVar && !agotada && (
                                                        <span style={{ fontSize: "0.66rem", fontWeight: 600, opacity: 0.75 }}>{t("comun.unidades", { n: v.stock ?? 0 })}</span>
                                                    )}
                                                    {agotada
                                                        ? <span style={{ color: "#ef4444", fontWeight: 800, fontSize: "0.7rem" }}>{t("comun.agotado")}</span>
                                                        : (config.mostrar_precios && <span style={{ fontWeight: 800, opacity: 0.88 }}>{fmtMoneda(v.precio)}</span>)}
                                                </>
                                            ),
                                        }
                                    })}
                                    value={variacionSel}
                                    onChange={setVariacionSel}
                                    ariaLabel={t("modal.variaciones")}
                                    activeBackground={tema.primary}
                                    activeColor="var(--text-on-accent)"
                                    inactiveColor={tema.text}
                                    radius={999}
                                    padding="7px 14px"
                                    fontSize="0.78rem"
                                    wrap
                                    style={{ marginBottom: 14 }}
                                />
                            )}

                            {producto.descripcion && (
                                <p style={{
                                    margin: 0, fontSize: "0.9rem",
                                    lineHeight: 1.7, fontWeight: 500,
                                    whiteSpace: "pre-wrap",
                                    color: `color-mix(in srgb, ${tema.text} 70%, transparent)`,
                                }}>
                                    {producto.descripcion}
                                </p>
                            )}

                            {/* Divisor dashed (port SF) */}
                            <div style={{ margin: "16px 0", borderTop: `1px dashed color-mix(in srgb, ${tema.text} 22%, transparent)` }} />

                            {/* Precio grande (port SF) */}
                            {config.mostrar_precios && (
                                <div>
                                    <p style={{
                                        margin: 0,
                                        fontFamily: MONO,
                                        fontSize: "0.56rem",
                                        letterSpacing: "0.25em",
                                        textTransform: "uppercase",
                                        color: `color-mix(in srgb, ${tema.text} 35%, transparent)`,
                                    }}>
                                        {t("comun.precio")}
                                    </p>
                                    <p style={{
                                        margin: "4px 0 0",
                                        fontFamily: SERIF,
                                        fontSize: "calc(1.9rem * var(--fd-scale, 1))",
                                        fontWeight: 600,
                                        lineHeight: 1,
                                        fontVariantNumeric: "tabular-nums",
                                        color: tema.primaryDark,
                                    }}>
                                        {hayRangoLotes
                                            ? <>{fmtMoneda(minLote)} – {fmtMoneda(maxLote)}</>
                                            : (<>
                                                {variaciones.length > 0 && !variacionActual && hayPreciosDistintos && (
                                                    <span style={{ fontSize: "0.85rem", fontWeight: 600, opacity: 0.65, marginRight: 4 }}>{t("comun.desde")} </span>
                                                )}
                                                {fmtMoneda(precioMostrado)}
                                            </>)}
                                    </p>
                                </div>
                            )}

                            {/* Disponible por precio: lotes con stock a distintos
                                precios (mismo producto comprado a distinto costo).
                                Sin variaciones. Si el tenant oculta el stock,
                                se muestran solo los precios sin unidades. */}
                            {config.mostrar_precios && hayRangoLotes && (
                                <div style={{ marginTop: 12 }}>
                                    <p style={{
                                        margin: 0, fontFamily: MONO, fontSize: "0.56rem",
                                        letterSpacing: "0.25em", textTransform: "uppercase",
                                        color: `color-mix(in srgb, ${tema.text} 35%, transparent)`,
                                    }}>
                                        {t("modal.disponible_por_precio")}
                                    </p>
                                    <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 6 }}>
                                        {preciosLote.slice(0, 5).map(x => (
                                            <span key={x.precio} style={{
                                                borderRadius: 999, border: `1px solid ${tema.border}`,
                                                background: `color-mix(in srgb, ${tema.text} 4%, transparent)`,
                                                color: tema.textMuted,
                                                padding: "4px 12px", fontSize: "0.72rem", fontWeight: 700,
                                            }}>
                                                {fmtMoneda(x.precio)}{config.mostrar_stock && <> · {t("comun.unidades", { n: textoStock(x.stock) })}</>}
                                            </span>
                                        ))}
                                        {preciosLote.length > 5 && (
                                            <span style={{
                                                alignSelf: "center", fontSize: "0.68rem",
                                                fontWeight: 600, color: tema.textMuted, opacity: 0.8,
                                            }}>
                                                {t("modal.precios_mas", { n: preciosLote.length - 5 })}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Tags (port SF): categorías + nombre del negocio */}
                            {config.mostrar_categorias && (producto.categoria || []).length > 0 && (
                                <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 8 }}>
                                     {(producto.categoria || ["Otros"]).map(c => (
                                         <span key={c} style={{
                                             borderRadius: 999,
                                             border: `1px solid ${tema.border}`,
                                             background: `color-mix(in srgb, ${tema.text} 4%, transparent)`,
                                             color: `color-mix(in srgb, ${tema.text} 50%, transparent)`,
                                             padding: "4px 12px", fontSize: "0.68rem", fontWeight: 600,
                                         }}>{tCategoria(c)}</span>
                                     ))}
                                    <span style={{
                                        borderRadius: 999,
                                        border: `1px solid color-mix(in srgb, ${tema.primary} 20%, transparent)`,
                                        background: `color-mix(in srgb, ${tema.primary} 4%, transparent)`,
                                        color: `color-mix(in srgb, ${tema.primary} 70%, transparent)`,
                                        padding: "4px 12px", fontSize: "0.68rem", fontWeight: 600,
                                    }}>{config.titulo || t(giro === "restaurante" ? "view.nombre_menu" : "view.nombre_catalogo")}</span>
                                    {producto.tamano_cm != null && (
                                        <span style={{
                                            borderRadius: 999,
                                            border: `1px solid color-mix(in srgb, ${tema.primary} 20%, transparent)`,
                                            background: `color-mix(in srgb, ${tema.primary} 4%, transparent)`,
                                            color: `color-mix(in srgb, ${tema.primary} 70%, transparent)`,
                                            padding: "4px 12px", fontSize: "0.68rem", fontWeight: 600,
                                            display: "inline-flex", alignItems: "center", gap: 4,
                                        }}>
                                            <Icon name="Ruler" size={12} />
                                            {Number(producto.tamano_cm)} cm
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Footer: stock */}
                        <div style={{
                            borderTop: `1px solid ${tema.border}`,
                            padding: "14px 20px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 10,
                        }}>
                            {config.mostrar_stock && !esSinStock ? (
                                <span style={{
                                    fontSize: "0.72rem", fontWeight: 700,
                                    color: agotado ? "#ef4444" : tema.textMuted,
                                    background: agotado ? "rgba(239,68,68,0.12)" : tema.bgCard,
                                    padding: "5px 14px", borderRadius: 999,
                                }}>
                                    {agotado ? t("comun.agotado") : t("comun.en_stock", { n: producto.stock_total })}
                                </span>
                            ) : <span />}
                            {/* Canasta (migración 083): misma regla que el modal IG —
                                con variaciones sin elegir, pide la elección primero */}
                            {canasta.habilitada && !agotado && (
                                <button
                                    onClick={agregarACanasta}
                                    disabled={requiereEleccion}
                                    style={{
                                        display: "flex", alignItems: "center", gap: 7,
                                        padding: "9px 16px", borderRadius: 999,
                                        border: "none", flexShrink: 0,
                                        background: requiereEleccion ? tema.border : tema.primary,
                                        color: requiereEleccion ? tema.textMuted : "var(--text-on-accent)",
                                        fontWeight: 800, fontSize: "0.8rem",
                                        cursor: requiereEleccion ? "not-allowed" : "pointer",
                                        transition: "filter 0.15s",
                                    }}
                                >
                                    <Icon name={agregadoModal ? "Check" : "ShoppingBasket"} size={16} />
                                    {requiereEleccion
                                        ? t("comun.elige_opcion")
                                        : agregadoModal ? t("comun.agregado") : t("comun.agregar_canasta")}
                                </button>
                            )}
                            {/* Descargar todas las fotos (si el tenant lo permite) */}
                            {config.permitir_descarga && galeria.length > 1 && (
                                <button
                                    onClick={descargarTodas}
                                    style={{
                                        display: "flex", alignItems: "center", gap: 6,
                                        padding: "7px 14px", borderRadius: 999,
                                        border: `1px solid ${tema.border}`,
                                        background: tema.bgCard, color: tema.textMuted,
                                        fontWeight: 700, fontSize: "0.72rem", cursor: "pointer",
                                        transition: "background 0.15s",
                                    }}
                                >
                                    <Icon name="Download" size={13} />
                                    {t("modal.descargar_todas", { n: galeria.length })}
                                </button>
                            )}
                        </div>
                    </div>
                    </div>
                </div>
                </div>
            </div>
        )
    }

    return (
        <div
            style={{
                position: "fixed", inset: 0, zIndex: 10000,
                display: "flex", alignItems: "center", justifyContent: "center",
                background: "rgba(0,0,0,0.6)",
                backdropFilter: "blur(4px)",
                WebkitBackdropFilter: "blur(4px)",
                padding: 16,
            }}
            onClick={onClose}
        >
            <style>{`@keyframes cataPop { from { opacity: 0; transform: translateY(14px) scale(0.98); } to { opacity: 1; transform: none; } } .cata-modal-carrusel::-webkit-scrollbar { display: none; }`}</style>

            <div
                onClick={e => e.stopPropagation()}
                style={{
                    background: tema.bgCard,
                    borderRadius: 20,
                    maxWidth: 480,
                    width: "100%",
                    maxHeight: "92vh",
                    overflowY: "auto",
                    scrollbarWidth: "none",
                    boxShadow: "0 24px 80px rgba(0,0,0,0.35)",
                    border: `1px solid ${tema.border}`,
                    animation: "cataPop 0.22s ease-out",
                }}
            >
                {/* ── Header estilo post: logo + negocio + cerrar ── */}
                <div style={{
                    display: "flex", alignItems: "center", gap: 10,
                    padding: "12px 16px",
                    borderBottom: `1px solid ${tema.border}`,
                }}>
                    {config.logo ? (
                        <img
                            src={optimizarImagenCloudinary(resolverImagen(config.logo), 100)}
                            alt=""
                            style={{
                                width: 34, height: 34, borderRadius: "50%",
                                objectFit: "cover",
                                border: `1px solid ${tema.border}`,
                                background: "#fff",
                            }}
                        />
                    ) : (
                        <div style={{
                            width: 34, height: 34, borderRadius: "50%",
                            background: tema.gradient,
                            display: "flex", alignItems: "center", justifyContent: "center",
                            flexShrink: 0,
                        }}>
                            <Icon name="Store" size={16} color="#fff" />
                        </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{
                            margin: 0, fontWeight: 800, fontSize: "0.85rem",
                            color: tema.text,
                            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        }}>
                            {config.titulo || t(giro === "restaurante" ? "view.nombre_menu" : "view.nombre_catalogo")}
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        aria-label={t("comun.cerrar")}
                        style={{
                            width: 32, height: 32, borderRadius: "50%",
                            border: "none", background: tema.bg,
                            color: tema.textMuted, cursor: "pointer",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            transition: "background 0.15s", flexShrink: 0,
                        }}
                        onMouseEnter={e => { e.currentTarget.style.background = tema.border }}
                        onMouseLeave={e => { e.currentTarget.style.background = tema.bg }}
                    >
                        <Icon name="X" size={18} />
                    </button>
                </div>

                {/* ── Foto: carrusel con swipe + flechas (relación global 1:1 o 4:5).
                    Sin fotos el bloque se omite: solo queda la card de info ── */}
                {conFoto && (
                <div
                    className="cata-modal-carrusel"
                    style={{
                        position: "relative",
                        // Menú con fotos: la ficha móvil muestra la foto completa
                        // a su proporción natural (ej. picaña horizontal o vertical
                        // 9:16); el resto conserva la relación global 1:1 / 4:5.
                        aspectRatio: config.template === "menu-fotos"
                            ? (dimFoto ? `${dimFoto.w} / ${dimFoto.h}` : "3 / 4")
                            : (config.relacion_imagen === "4:5" ? "4 / 5" : "1"),
                        background: config.template === "menu-fotos" ? tema.bgCard : "#000",
                        overflow: "hidden",
                        touchAction: "pan-y",
                    }}
                    onTouchStart={e => { touchX.current = e.touches[0].clientX }}
                    onTouchEnd={e => {
                        if (touchX.current === null) return
                        const dx = e.changedTouches[0].clientX - touchX.current
                        touchX.current = null
                        if (Math.abs(dx) > 40) (dx < 0 ? siguiente() : anterior())
                    }}
                >
                    {fotoActual ? (
                        <div style={{ position: "absolute", inset: 0 }}>
                            {/* Primer stage: w_600 (la misma del grid, en caché) → instantáneo.
                                Se reemplaza al instante (sin fundido) cuando la w_1200 está lista. */}
                            <img
                                src={fotoRapida}
                                alt=""
                                aria-hidden
                                onLoad={medirRapida}
                                style={{
                                    position: "absolute", inset: 0,
                                    width: "100%", height: "100%",
                                    objectFit: "contain",
                                    display: imagenLista ? "none" : "block",
                                }}
                            />
                            {/* Segundo stage: w_1200 de calidad. Se mantiene oculta (display none) para
                                descargar en segundo plano; al terminar, reemplaza a la w_600 al
                                instante. Si falla, la w_600 sigue visible (no se revela una imagen rota). */}
                            <img
                                src={fotoActualOptimizada}
                                alt={producto.producto}
                                onLoad={medirFoto}
                                style={{
                                    position: "absolute", inset: 0,
                                    width: "100%", height: "100%",
                                    objectFit: "contain",
                                    display: imagenLista ? "block" : "none",
                                }}
                            />
                        </div>
                    ) : (
                        <div style={{
                            width: "100%", height: "100%",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            background: tema.bg,
                        }}>
                            <Icon name="Package" size={56} color={tema.textMuted} />
                        </div>
                    )}

                    {/* Flechas (solo si hay más de una foto) */}
                    {galeria.length > 1 && (
                        <>
                            {indiceSeguro > 0 && (
                                <button
                                    onClick={e => { e.stopPropagation(); anterior() }}
                                    aria-label={t("modal.foto_anterior")}
                                    style={{ ...estiloFlecha, left: 10 }}
                                    onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.7)" }}
                                    onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.45)" }}
                                >
                                    <Icon name="ChevronLeft" size={20} />
                                </button>
                            )}
                            {indiceSeguro < galeria.length - 1 && (
                                <button
                                    onClick={e => { e.stopPropagation(); siguiente() }}
                                    aria-label={t("modal.foto_siguiente")}
                                    style={{ ...estiloFlecha, right: 10 }}
                                    onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.7)" }}
                                    onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.45)" }}
                                >
                                    <Icon name="ChevronRight" size={20} />
                                </button>
                            )}
                        </>
                    )}

                    {/* Contador */}
                    {galeria.length > 1 && (
                        <span style={{
                            position: "absolute", top: 10, right: 10,
                            background: "rgba(0,0,0,0.5)", color: "#fff",
                            fontSize: "0.7rem", fontWeight: 700,
                            padding: "3px 10px", borderRadius: 12,
                        }}>
                            {indiceSeguro + 1} / {galeria.length}
                        </span>
                    )}

                    {/* Descargar foto actual (solo si el tenant lo permite) */}
                    {config.permitir_descarga && fotoActual && (
                        <button
                            onClick={e => { e.stopPropagation(); descargarImagen(fotoActual, nombreBase) }}
                            aria-label={t("modal.descargar_foto")}
                            title={t("modal.descargar_foto")}
                            style={{
                                position: "absolute", top: 10, left: 10,
                                width: 34, height: 34, borderRadius: "50%",
                                border: "none", background: "rgba(0,0,0,0.45)",
                                color: "#fff", cursor: "pointer",
                                display: "flex", alignItems: "center", justifyContent: "center",
                                transition: "background 0.15s",
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = "rgba(0,0,0,0.7)" }}
                            onMouseLeave={e => { e.currentTarget.style.background = "rgba(0,0,0,0.45)" }}
                        >
                            <Icon name="Download" size={18} />
                        </button>
                    )}
                </div>
                )}

                {/* Dots de posición */}
                {galeria.length > 1 && (
                    <div style={{ display: "flex", justifyContent: "center", gap: 5, padding: "10px 0 0" }}>
                        {galeria.map((_, i) => (
                            <button
                                key={i}
                                onClick={() => setIndice(i)}
                                aria-label={`Foto ${i + 1}`}
                                style={{
                                    width: indiceSeguro === i ? 18 : 7,
                                    height: 7, borderRadius: 4,
                                    border: "none", padding: 0, cursor: "pointer",
                                    background: indiceSeguro === i ? tema.primary : tema.border,
                                    transition: "all 0.2s",
                                }}
                            />
                        ))}
                    </div>
                )}

                {/* Descargar todas las fotos (solo si el tenant lo permite) */}
                {config.permitir_descarga && galeria.length > 1 && (
                    <div style={{ display: "flex", justifyContent: "center", marginTop: 10 }}>
                        <button
                            onClick={descargarTodas}
                            style={{
                                display: "flex", alignItems: "center", gap: 6,
                                padding: "6px 14px", borderRadius: 10,
                                border: `1px solid ${tema.border}`,
                                background: tema.bg, color: tema.primaryDark,
                                fontWeight: 700, fontSize: "0.75rem", cursor: "pointer",
                                transition: "background 0.15s",
                            }}
                            onMouseEnter={e => { e.currentTarget.style.background = tema.border }}
                            onMouseLeave={e => { e.currentTarget.style.background = tema.bg }}
                        >
                            <Icon name="Download" size={14} />
                            {t("modal.descargar_todas", { n: galeria.length })}
                        </button>
                    </div>
                )}

                {/* ── Cuerpo del post ── */}
                <div style={{ padding: "14px 18px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
                    {/* Nombre (grande, sin negritas) */}
                    <h3 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 500, color: tema.text, lineHeight: 1.25 }}>
                        {producto.producto}
                    </h3>

                    {/* Precio + stock */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                        {config.mostrar_precios ? (
                            <span style={{ fontSize: "1.5rem", fontWeight: 800, color: tema.primaryDark, lineHeight: 1 }}>
                                {hayRangoLotes
                                    ? <>{fmtMoneda(minLote)} – {fmtMoneda(maxLote)}</>
                                    : (<>
                                        {variaciones.length > 0 && !variacionActual && hayPreciosDistintos && (
                                            <span style={{ fontSize: "0.85rem", fontWeight: 700, opacity: 0.7, marginRight: 4 }}>{t("comun.desde")} </span>
                                        )}
                                        {fmtMoneda(precioMostrado)}
                                    </>)}
                                {sufijoMostrado && (
                                    <span style={{ fontSize: "1rem", fontWeight: 700, opacity: 0.75, marginLeft: 6 }}>
                                        {t("comun.por", { sufijo: sufijoMostrado })}
                                    </span>
                                )}
                            </span>
                        ) : <span />}
                        {config.mostrar_stock && !esSinStock && (
                            <span style={{
                                fontSize: "0.72rem", fontWeight: 700,
                                color: agotado ? "#ef4444" : tema.textMuted,
                                background: agotado ? "rgba(239,68,68,0.12)" : tema.bg,
                                padding: "4px 12px", borderRadius: 12,
                            }}>
                                {agotado ? t("comun.agotado") : t("comun.en_stock", { n: producto.stock_total })}
                            </span>
                        )}
                    </div>

                    {/* Canasta (migración 083): agrega la variación elegida o el
                        producto base. Con variaciones sin elegir, pide la elección. */}
                    {canasta.habilitada && !agotado && (
                        <button
                            onClick={agregarACanasta}
                            disabled={requiereEleccion}
                            style={{
                                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                                width: "100%", padding: "12px 16px", borderRadius: 12,
                                border: "none",
                                background: requiereEleccion ? tema.border : tema.primary,
                                color: requiereEleccion ? tema.textMuted : "var(--text-on-accent)",
                                fontWeight: 800, fontSize: "0.88rem",
                                cursor: requiereEleccion ? "not-allowed" : "pointer",
                                transition: "filter 0.15s",
                            }}
                        >
                            <Icon name={agregadoModal ? "Check" : "ShoppingBasket"} size={18} />
                            {requiereEleccion
                                ? t("comun.elige_opcion_agregar")
                                : agregadoModal ? t("comun.agregado_canasta") : t("comun.agregar_canasta")}
                        </button>
                    )}

                    {/* Disponible por precio: lotes con stock a distintos precios
                        (mismo producto comprado a distinto costo). Sin variaciones. */}
                    {config.mostrar_precios && hayRangoLotes && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            {preciosLote.slice(0, 5).map(x => (
                                <span key={x.precio} style={{
                                    borderRadius: 12, background: tema.bg,
                                    color: tema.textMuted,
                                    padding: "5px 12px", fontSize: "0.75rem", fontWeight: 700,
                                }}>
                                    {fmtMoneda(x.precio)}{config.mostrar_stock && <> · {t("comun.unidades", { n: textoStock(x.stock) })}</>}
                                </span>
                            ))}
                            {preciosLote.length > 5 && (
                                <span style={{
                                    alignSelf: "center", fontSize: "0.7rem",
                                    fontWeight: 600, color: tema.textMuted,
                                }}>
                                    {t("modal.precios_mas", { n: preciosLote.length - 5 })}
                                </span>
                            )}
                        </div>
                    )}

                    {/* Selector de variación (siempre visible si el producto tiene,
                        incluso con precios ocultos — Fase 6) */}
                    {variaciones.length > 0 && (
                        <SlidingPills
                            items={variaciones.map(v => {
                                const agotada = stockPorVar && (v.stock ?? 0) <= 0
                                // Tamaño propio (066): pill "X cm" junto al nombre,
                                // salvo que el nombre ya lo mencione (ej. "30 cm").
                                const muestraTamano = v.tamano_cm != null && !/cm/i.test(v.nombre)
                                return {
                                    value: v.nombre,
                                    disabled: agotada,
                                    label: (
                                        <>
                                            {v.nombre}
                                            {muestraTamano && (
                                                <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: "0.66rem", fontWeight: 600, opacity: 0.8 }}>
                                                    <Icon name="Ruler" size={11} /> {Number(v.tamano_cm)} cm
                                                </span>
                                            )}
                                            {stockPorVar && !agotada && (
                                                <span style={{ fontSize: "0.66rem", fontWeight: 600, opacity: 0.75 }}>{t("comun.unidades", { n: v.stock ?? 0 })}</span>
                                            )}
                                            {agotada
                                                ? <span style={{ color: "#ef4444", fontWeight: 800, fontSize: "0.7rem" }}>{t("comun.agotado")}</span>
                                                : (config.mostrar_precios && <span style={{ fontWeight: 800, opacity: 0.88 }}>{fmtMoneda(v.precio)}</span>)}
                                        </>
                                    ),
                                }
                            })}
                            value={variacionSel}
                            onChange={setVariacionSel}
                            ariaLabel={t("modal.variaciones")}
                            activeBackground={tema.primary}
                            activeColor="var(--text-on-accent)"
                            inactiveColor={tema.text}
                            radius={20}
                            padding="7px 14px"
                            fontSize="0.78rem"
                            wrap
                        />
                    )}

                    {/* Categorías */}
                    {config.mostrar_categorias && (producto.categoria || []).length > 0 && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            {(producto.categoria || ["Otros"]).map(c => (
                                <span key={c} style={{
                                    fontSize: "0.68rem", fontWeight: 700,
                                    color: tema.primary,
                                    background: `color-mix(in srgb, ${tema.primary} 8%, transparent)`,
                                    borderRadius: 8, padding: "3px 10px",
                                }}>
                                    {tCategoria(c)}
                                </span>
                            ))}
                            {producto.tamano_cm != null && (
                                <span style={{
                                    fontSize: "0.68rem", fontWeight: 700,
                                    color: tema.primary,
                                    background: `color-mix(in srgb, ${tema.primary} 8%, transparent)`,
                                    borderRadius: 8, padding: "3px 10px",
                                    display: "inline-flex", alignItems: "center", gap: 4,
                                }}>
                                    <Icon name="Ruler" size={12} />
                                    {Number(producto.tamano_cm)} cm
                                </span>
                            )}
                        </div>
                    )}

                    {/* Divisor estilo post */}
                    <div style={{ height: 1, background: tema.border, margin: "2px 0" }} />

                    {/* Descripción completa */}
                    {producto.descripcion && (
                        <p style={{
                            margin: 0, fontSize: "0.88rem",
                            color: tema.textMuted, lineHeight: 1.55, fontWeight: 500,
                            whiteSpace: "pre-wrap",
                        }}>
                            {producto.descripcion}
                        </p>
                    )}
                </div>
            </div>
        </div>
    )
}
