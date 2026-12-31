// ==============================================================================
// src/hooks/useConfigCatalogo.ts
// Dominio "Catálogo": configuración del catálogo público con AUTO-GUARDADO
// (inmediato para toggles/selectores, con debounce de 650ms para textos),
// flush de los pendientes al desmontar, visibilidad de categorías y la
// tarjeta Compartir (link, QR, copiar/compartir). El estado vive aquí y se
// expone setCatalogoConfig/ejecutarGuardado para que useBanners (misma
// instancia) pueda subir banners y guardarlos en el mismo objeto.
// ==============================================================================

import { useState, useEffect, useRef } from "react"
import { api, type CatalogoConfig, type Categoria } from "@/lib/api"
import type { Producto } from "@/types"
import { useToast } from "@/components/ui/Toast"
import { useQueryClient } from "@tanstack/react-query"
import { useTenant } from "@/contexts/TenantContext"
import { obtenerModo } from "@/lib/local/modo"
import {
    getConfigCatalogo as getConfigCatalogoLocal,
    getCategorias as getCategoriasLocal,
    getInventario as getInventarioLocal,
    actualizarConfigCatalogo as actualizarConfigCatalogoLocal,
    toggleVisibilidadCategoria as toggleVisibilidadCategoriaLocal,
    reordenarCategorias as reordenarCategoriasLocal,
    crearCategoria as crearCategoriaLocal,
    actualizarCategoriaCatalogo as actualizarCategoriaCatalogoLocal,
    actualizarOrdenProductosCatalogo as actualizarOrdenProductosLocal,
} from "@/lib/local/repos/inventario"
import { inventarioQueryKeys } from "@/lib/inventarioQueries"
import { nombreCatalogo, nombreCatalogoMin, tituloCatalogo } from "@/lib/nombre-catalogo"
import { urlSitio } from "@/lib/config"

/**
 * Guarda la config del catálogo según el modo: API en nube, espejo local en
 * `perfil.catalogo_config` en offline/demo. Centraliza el branch que usan el
 * autoguardado, el flush al desmontar y el propio hook.
 */
async function guardarConfigCatalogo(data: Record<string, unknown>) {
    if (obtenerModo() === "nube") return api.actualizarConfigCatalogo(data)
    return actualizarConfigCatalogoLocal(data)
}

/**
 * Hook de configuración del catálogo. Recibe la tab activa para cargar la
 * config solo la primera vez que el usuario abre la pestaña "catálogo".
 */
export function useConfigCatalogo(tab: string) {
    const { mostrarMsg } = useToast()
    const { tenant } = useTenant()
    const queryClient = useQueryClient()
    const etiquetaCatalogo = nombreCatalogo(tenant?.giro)
    const etiquetaCatalogoMin = nombreCatalogoMin(tenant?.giro)

    // ── Configuración del catálogo público ──
    const [catalogoConfig, setCatalogoConfig] = useState<CatalogoConfig | null>(null)
    const [cargandoCatalogo, setCargandoCatalogo] = useState(false)
    /** Error de carga de la config del catálogo (p. ej. 403 sin permiso `ajustes`). */
    const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null)
    // Contador para reintentar la carga tras un error.
    const [recargaCatalogo, setRecargaCatalogo] = useState(0)
    const configCargadaRef = useRef(false)

    // ── Tarjeta Compartir ──
    const [linkCopiado, setLinkCopiado] = useState(false)
    const [qrDescargado, setQrDescargado] = useState(false)
    const qrCanvasRef = useRef<HTMLCanvasElement>(null)

    // ── Visibilidad de categorías en el catálogo ──
    const [categoriasCatalogo, setCategoriasCatalogo] = useState<Categoria[]>([])
    const [categoriaToggling, setCategoriaToggling] = useState<string | null>(null)
    const [reordenandoCats, setReordenandoCats] = useState(false)
    // Productos para el ajuste manual del orden de platillos por categoría
    const [productosCatalogo, setProductosCatalogo] = useState<Producto[]>([])
    const [reordenandoProductos, setReordenandoProductos] = useState(false)

    // ── Auto-guardado: cada control se guarda solo al cambiar ──
    // "campoGuardando" indica qué control se está guardando ahora mismo (spinner).
    const [campoGuardando, setCampoGuardando] = useState<string | null>(null)
    const debounceRef = useRef<Record<string, { timer: ReturnType<typeof setTimeout>; data: () => Record<string, any> }>>({})

    async function ejecutarGuardado(campo: string, data: Record<string, any>): Promise<boolean> {
        setCampoGuardando(campo)
        try {
            await guardarConfigCatalogo(data)
            if (obtenerModo() === "nube" && tenant?.tenant_id) {
                await queryClient.invalidateQueries({
                    queryKey: inventarioQueryKeys.configCatalogo(tenant.tenant_id),
                    refetchType: "active",
                })
            }
            return true
        } catch (err: any) {
            mostrarMsg(false, `${err.message || "Error guardando configuración"}`)
            return false
        } finally {
            setCampoGuardando(prev => prev === campo ? null : prev)
        }
    }

    /** Guarda al instante (toggles y selectores) */
    function autoguardar(campo: string, data: Record<string, any>) {
        if (debounceRef.current[campo]) { clearTimeout(debounceRef.current[campo].timer); delete debounceRef.current[campo] }
        void ejecutarGuardado(campo, data)
    }

    /** Guarda con debounce (textos: título, subtítulo, anuncio) */
    function autoguardarDebounce(campo: string, data: () => Record<string, any>) {
        if (debounceRef.current[campo]) clearTimeout(debounceRef.current[campo].timer)
        setCampoGuardando(campo)
        debounceRef.current[campo] = {
            timer: setTimeout(() => {
                delete debounceRef.current[campo]
                void ejecutarGuardado(campo, data())
            }, 650),
            data,
        }
    }

    // ── Al salir de la página: flushear los guardados pendientes para no perder cambios ──
    useEffect(() => {
        return () => {
            Object.values(debounceRef.current).forEach(({ timer, data }) => {
                clearTimeout(timer)
                try { void guardarConfigCatalogo(data()) } catch { /* el unmount ya no puede mostrar errores */ }
            })
        }
    }, [])

    /** Indicador "Guardando…" junto al control que se está guardando */
    function renderGuardado(campo: string) {
        if (campoGuardando !== campo) return null
        return (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: "0.65rem", fontWeight: 700, color: "var(--text-accent)", whiteSpace: "nowrap" }}>
                <style>{`@keyframes cataSpin { to { transform: rotate(360deg) } }`}</style>
                <div style={{
                    width: 11, height: 11, borderRadius: "50%",
                    border: "2px solid var(--border-subtle)",
                    borderTopColor: "var(--border-accent)",
                    animation: "cataSpin 0.8s linear infinite",
                }} />
                Guardando…
            </span>
        )
    }

    // ── Cargar configuración del catálogo ──
    useEffect(() => {
        async function loadCatalogo() {
            setCargandoCatalogo(true)
            setErrorCatalogo(null)
            try {
                // Demo/offline: lee el espejo local (IndexedDB). Nube: API.
                const esLocal = obtenerModo() !== "nube"
                let config: CatalogoConfig
                let cats: Categoria[]
                let prods: Producto[]
                if (esLocal) {
                    ;[config, cats, prods] = await Promise.all([
                        getConfigCatalogoLocal(),
                        getCategoriasLocal(),
                        getInventarioLocal(),
                    ])
                } else {
                    ;[config, cats, prods] = await Promise.all([
                        api.getConfigCatalogo(),
                        api.getCategorias(),
                        api.getInventario(),
                    ])
                }
                setCatalogoConfig(config)
                setCategoriasCatalogo(cats)
                setProductosCatalogo(prods)
            } catch (e: unknown) {
                // Se guarda el mensaje para mostrar un fallback en vez de
                // renderizar la configuración con datos nulos.
                console.error(`Error cargando config del ${etiquetaCatalogoMin}:`, e)
                setErrorCatalogo(e instanceof Error ? e.message : `No se pudo cargar la configuración del ${etiquetaCatalogoMin}`)
            } finally {
                setCargandoCatalogo(false)
            }
        }
        if (tab === "catalogo" && !configCargadaRef.current) {
            configCargadaRef.current = true
            loadCatalogo()
        }
    }, [tab, recargaCatalogo]);

    /** Vuelve a intentar la carga de la configuración del catálogo. */
    function reintentarCatalogo() {
        configCargadaRef.current = false
        setRecargaCatalogo(n => n + 1)
    }

    // ── Alternar visibilidad de una categoría ──
    async function toggleCategoria(categoria: string) {
        setCategoriaToggling(categoria)
        try {
            const esLocal = obtenerModo() !== "nube"
            const res = esLocal
                ? await toggleVisibilidadCategoriaLocal(categoria)
                : await api.toggleVisibilidadCategoria(categoria)
            // Actualizar la lista local
            setCategoriasCatalogo(prev =>
                prev.map(c =>
                    c.nombre === categoria
                        ? { ...c, visible_en_catalogo: res.visible_en_catalogo }
                        : c
                )
            )
            if (!esLocal && tenant?.tenant_id) {
                await queryClient.invalidateQueries({
                    queryKey: inventarioQueryKeys.categorias(tenant.tenant_id),
                    refetchType: "active",
                })
            }
            mostrarMsg(true, res.mensaje || "Visibilidad actualizada")
        } catch (err: any) {
            mostrarMsg(false, `${err.message || "Error al cambiar visibilidad"}`)
        } finally {
            setCategoriaToggling(null)
        }
    }

    // ── Reordenar categorías (drag & drop en Personalización) ──
    // Optimista: primero se acomoda la lista local (feedback inmediato) y
    // luego se persiste el nuevo orden 1..N en el backend.
    async function reordenarCategorias(nuevaLista: Categoria[]) {
        const anterior = categoriasCatalogo
        // El drag ahora reordena un nivel (raíces o hijas de un mismo padre):
        // se actualizan solo esas categorías sin perder el resto del árbol.
        const porId = new Map(nuevaLista.map((c, i) => [c.id, { ...c, orden: i + 1 }]))
        setCategoriasCatalogo(prev => prev.map(c => porId.get(c.id) ?? c))
        setReordenandoCats(true)
        try {
            const esLocal = obtenerModo() !== "nube"
            const ordenes = nuevaLista.map((c, i) => ({ id: c.id, orden: i + 1 }))
            const res = esLocal
                ? await reordenarCategoriasLocal(ordenes)
                : await api.reordenarCategorias(ordenes)
            if (res && res.ok === false) throw new Error(res.mensaje || "Error al reordenar")
            if (!esLocal && tenant?.tenant_id) {
                await queryClient.invalidateQueries({
                    queryKey: inventarioQueryKeys.categorias(tenant.tenant_id),
                    refetchType: "active",
                })
            }
        } catch (err: any) {
            setCategoriasCatalogo(anterior)
            mostrarMsg(false, `${err.message || "Error al reordenar categorías"}`)
        } finally {
            setReordenandoCats(false)
        }
    }

    // ── Crear una subsección bajo una sección existente (migración 110) ──
    async function crearSubcategoria(padre: Categoria, nombre: string): Promise<boolean> {
        const limpio = nombre.trim()
        if (!limpio) return false
        try {
            const esLocal = obtenerModo() !== "nube"
            const res = esLocal
                ? await crearCategoriaLocal(limpio, padre.id)
                : await api.crearCategoria(limpio, padre.id)
            if (res && res.ok === false) throw new Error(res.mensaje || "Error al crear la subsección")
            const cats = esLocal ? await getCategoriasLocal() : await api.getCategorias()
            setCategoriasCatalogo(cats)
            if (!esLocal && tenant?.tenant_id) {
                await queryClient.invalidateQueries({
                    queryKey: inventarioQueryKeys.categorias(tenant.tenant_id),
                    refetchType: "active",
                })
            }
            mostrarMsg(true, res?.mensaje || `Subsección "${limpio}" creada`)
            return true
        } catch (err: any) {
            mostrarMsg(false, `${err.message || "Error al crear la subsección"}`)
            return false
        }
    }

    // ── Textos públicos de una categoría (migración 101) ──
    // Optimista como el reordenamiento: el editor de Personalización muestra
    // el cambio al instante y vuelve atrás si el backend lo rechaza.
    async function actualizarMetaCategoria(
        categoria: string,
        meta: { titulo_publico: string; nota: string },
    ): Promise<boolean> {
        const anterior = categoriasCatalogo
        setCategoriasCatalogo(prev =>
            prev.map(c => (c.nombre === categoria ? { ...c, ...meta } : c))
        )
        try {
            const esLocal = obtenerModo() !== "nube"
            const res = esLocal
                ? await actualizarCategoriaCatalogoLocal(categoria, meta)
                : await api.actualizarCategoriaCatalogo(categoria, meta)
            if (res && res.ok === false) throw new Error(res.mensaje || "Error al guardar la categoría")
            if (!esLocal && tenant?.tenant_id) {
                await queryClient.invalidateQueries({
                    queryKey: inventarioQueryKeys.categorias(tenant.tenant_id),
                    refetchType: "active",
                })
            }
            mostrarMsg(true, res?.mensaje || "Categoría actualizada")
            return true
        } catch (err: any) {
            setCategoriasCatalogo(anterior)
            mostrarMsg(false, `${err.message || "Error al guardar la categoría"}`)
            return false
        }
    }

    // ── Orden manual de platillos por categoría (migración 105) ──
    // Optimista: el arrastre se ve al instante y se revierte si el backend
    // rechaza el guardado. La lista que llega ya está en el orden final 1..N.
    async function reordenarProductos(categoria: string, nuevaLista: Producto[]): Promise<boolean> {
        const anterior = productosCatalogo
        const esLocal = obtenerModo() !== "nube"
        if (esLocal) {
            setProductosCatalogo(prev => prev.map(p => {
                if (!(p.categoria || []).includes(categoria)) return p
                const idx = nuevaLista.findIndex(x => x.producto === p.producto)
                return { ...p, orden_catalogo: idx >= 0 ? idx + 1 : null }
            }))
            setReordenandoProductos(true)
            try {
                const nombres = new Set(nuevaLista.map(p => p.producto))
                const restantes = anterior.filter(p =>
                    (p.categoria || []).includes(categoria) && !nombres.has(p.producto))
                await actualizarOrdenProductosLocal([
                    ...nuevaLista.map((p, i) => ({ producto: p.producto, orden: i + 1 })),
                    ...restantes.map(p => ({ producto: p.producto, orden: null })),
                ])
                mostrarMsg(true, "Orden de platillos actualizado")
                return true
            } catch (err: any) {
                setProductosCatalogo(anterior)
                mostrarMsg(false, `${err.message || "Error al guardar el orden de platillos"}`)
                return false
            } finally {
                setReordenandoProductos(false)
            }
        }
        setProductosCatalogo(prev => prev.map(p => {
            if (!(p.categoria || []).includes(categoria)) return p
            const idx = nuevaLista.findIndex(x => x.id === p.id)
            return { ...p, orden_catalogo: idx >= 0 ? idx + 1 : null }
        }))
        setReordenandoProductos(true)
        try {
            const res = await api.reordenarProductos(
                categoria,
                nuevaLista.map((p, i) => ({ id: Number(p.id), orden: i + 1 })),
            )
            if (res && res.ok === false) throw new Error(res.mensaje || "Error al guardar el orden")
            mostrarMsg(true, res?.mensaje || "Orden de platillos actualizado")
            return true
        } catch (err: any) {
            setProductosCatalogo(anterior)
            mostrarMsg(false, `${err.message || "Error al guardar el orden de platillos"}`)
            return false
        } finally {
            setReordenandoProductos(false)
        }
    }

    /** Limpia el orden manual de una categoría: vuelve al alfabético por defecto. */
    async function restablecerOrdenProductos(categoria: string): Promise<boolean> {
        const anterior = productosCatalogo
        const esLocal = obtenerModo() !== "nube"
        setProductosCatalogo(prev => prev.map(p =>
            (p.categoria || []).includes(categoria) ? { ...p, orden_catalogo: null } : p
        ))
        setReordenandoProductos(true)
        try {
            if (esLocal) {
                const afectados = anterior.filter(p => (p.categoria || []).includes(categoria))
                await actualizarOrdenProductosLocal(afectados.map(p => ({ producto: p.producto, orden: null })))
            } else {
                const res = await api.reordenarProductos(categoria, [])
                if (res && res.ok === false) throw new Error(res.mensaje || "Error al restablecer el orden")
            }
            mostrarMsg(true, "Orden alfabético restablecido")
            return true
        } catch (err: any) {
            setProductosCatalogo(anterior)
            mostrarMsg(false, `${err.message || "Error al restablecer el orden"}`)
            return false
        } finally {
            setReordenandoProductos(false)
        }
    }

    const CATALOGO_LINK = catalogoConfig?.slug
        ? urlSitio(`/catalogo/${catalogoConfig.slug}`)
        : ""

    /**
     * Cambia el enlace público del catálogo (migración 112). El backend valida
     * disponibilidad y conserva el slug anterior como alias; aquí solo se
     * actualiza el estado local para que link y QR se redibujen al instante.
     */
    async function cambiarSlug(slug: string): Promise<{ ok: boolean; slug?: string; mensaje?: string }> {
        if (obtenerModo() !== "nube") {
            return { ok: false, mensaje: "El enlace de la demo es fijo (/catalogo/demo)." }
        }
        try {
            const res = await api.actualizarConfigCatalogo({ slug })
            if (res.ok) {
                const nuevo = res.slug || slug
                setCatalogoConfig(prev => prev ? { ...prev, slug: nuevo } : prev)
                if (tenant?.tenant_id) {
                    await queryClient.invalidateQueries({
                        queryKey: inventarioQueryKeys.configCatalogo(tenant.tenant_id),
                        refetchType: "active",
                    })
                }
                return { ok: true, slug: nuevo, mensaje: res.mensaje }
            }
            return { ok: false, mensaje: res.mensaje || "No se pudo actualizar el enlace" }
        } catch (err: any) {
            return { ok: false, mensaje: err?.message || "No se pudo actualizar el enlace" }
        }
    }

    // ── Copiar link del catálogo ──
    async function copiarLink(slug: string) {
        const url = urlSitio(`/catalogo/${slug}`)
        try {
            await navigator.clipboard.writeText(url)
            setLinkCopiado(true)
            setTimeout(() => setLinkCopiado(false), 2500)
        } catch {
            // Fallback para navegadores sin clipboard API
            const textarea = document.createElement("textarea")
            textarea.value = url
            document.body.appendChild(textarea)
            textarea.select()
            document.execCommand("copy")
            document.body.removeChild(textarea)
            setLinkCopiado(true)
            setTimeout(() => setLinkCopiado(false), 2500)
        }
    }

    // ── Descargar QR como PNG ──
    async function descargarQR() {
        const canvas = qrCanvasRef.current
        if (!canvas) return

        try {
            // Convertir canvas a Blob (PNG)
            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"))
            if (!blob) return

            // Crear URL temporal y disparar descarga
            const url = URL.createObjectURL(blob)
            const a = document.createElement("a")
            a.href = url
            a.download = `catalogo-${catalogoConfig?.slug || "qr"}.png`
            document.body.appendChild(a)
            a.click()
            document.body.removeChild(a)

            // Limpiar la URL temporal
            setTimeout(() => URL.revokeObjectURL(url), 5000)

            setQrDescargado(true)
            setTimeout(() => setQrDescargado(false), 2500)
        } catch (e) {
            console.error("Error descargando QR:", e)
        }
    }

    // ── Compartir link (nativo) ──
    async function compartirLink() {
        if (!CATALOGO_LINK) return

        const shareData = {
            title: tituloCatalogo(catalogoConfig?.titulo, tenant?.giro) || etiquetaCatalogo,
            text: `¡Mira el ${etiquetaCatalogoMin} de ${catalogoConfig?.titulo || "Nezzura Digital"}!`,
            url: CATALOGO_LINK,
        }

        // navigator.share() solo disponible en HTTPS y moviles
        if (typeof navigator !== "undefined" && navigator.share) {
            try {
                await navigator.share(shareData)
            } catch (e: any) {
                // Si el usuario cancela, no hacer nada
                if (e.name !== "AbortError") {
                    console.error("Error al compartir:", e)
                }
            }
        } else {
            // Fallback: copiar al portapapeles y mostrar mensaje
            await copiarLink(catalogoConfig!.slug)
        }
    }

    return {
        // Estado
        catalogoConfig,
        setCatalogoConfig,
        cargandoCatalogo,
        errorCatalogo,
        reintentarCatalogo,
        categoriasCatalogo,
        categoriaToggling,
        campoGuardando,
        linkCopiado,
        qrDescargado,
        qrCanvasRef,
        CATALOGO_LINK,
        // Auto-guardado
        ejecutarGuardado,
        autoguardar,
        autoguardarDebounce,
        renderGuardado,
        // Visibilidad de categorías
        toggleCategoria,
        reordenarCategorias,
        reordenandoCats,
        crearSubcategoria,
        actualizarMetaCategoria,
        productosCatalogo,
        reordenarProductos,
        restablecerOrdenProductos,
        reordenandoProductos,
        // Compartir
        cambiarSlug,
        copiarLink,
        descargarQR,
        compartirLink,
    }
}
