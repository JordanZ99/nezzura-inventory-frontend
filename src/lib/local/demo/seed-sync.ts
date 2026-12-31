// ==============================================================================
// src/lib/local/demo/seed-sync.ts
// [TEMPORAL] Captura el estado editable de la demo para guardarlo en la seed.
//
// Lee IndexedDB (`nezzura_local_demo`) y lo convierte al formato de definiciones
// de `seed.ts` (DefProducto / CategoriaLocal / PerfilLocal). El resultado se
// envía a /api/demo-seed (solo disponible en `next dev`) que escribe
// `seed.overrides.json`; al commitearse, `sembrarDemo` y `construirCatalogoDemo`
// aplican esos overrides y la demo de producción los muestra a todos.
//
// Qué se guarda: perfil del negocio, categorías, productos (con variaciones,
// lotes/stock, recetas, visibilidad e imagen propia si cambió) y sus fotos de
// variación si difieren de las generadas por nombre. NO se guardan ventas,
// gastos, clientes ni movimientos (el seed los vuelve a generar).
// ==============================================================================

import { abrirDB } from "../db"
import type {
    CategoriaLocal,
    LoteLocal,
    PerfilLocal,
    ProductoLocal,
    RecetaLocal,
    VariacionLocal,
} from "../db"
import { hoyLocal } from "./fechas"
import { imagenProductoDemo, imagenVariacionDemo } from "./imagenes"
import {
    DEF_PRODUCTOS,
    type DefLote,
    type DefProducto,
    type DefReceta,
    type DefVariacion,
} from "./seed"

export interface SnapshotSeedDemo {
    perfil: PerfilLocal
    categorias: CategoriaLocal[]
    productos: DefProducto[]
}

const MS_DIA = 86_400_000

function diasDesdeHoy(fecha: string | undefined, hoy: string): number {
    const f = (fecha || hoy).slice(0, 10)
    const t = Date.parse(`${f}T00:00:00`)
    const h = Date.parse(`${hoy}T00:00:00`)
    if (!Number.isFinite(t) || !Number.isFinite(h)) return 0
    return Math.max(0, Math.round((h - t) / MS_DIA))
}

function aDefLote(l: LoteLocal, hoy: string): DefLote {
    return {
        costo: Number(l.costo) || 0,
        precio: Number(l.precio_venta) || 0,
        stock: Number(l.stock_lote) || 0,
        diasAtras: diasDesdeHoy(l.fecha_entrada, hoy),
    }
}

function costoPromedio(lotes: LoteLocal[]): number | null {
    const conStock = lotes.filter(l => (l.stock_lote || 0) > 0)
    const usados = conStock.length ? conStock : lotes
    if (!usados.length) return null
    const stockTotal = usados.reduce((s, l) => s + Math.max(0, l.stock_lote || 0), 0)
    if (stockTotal <= 0) {
        return usados.reduce((s, l) => s + (l.costo || 0), 0) / usados.length
    }
    return usados.reduce((s, l) => s + (l.costo || 0) * Math.max(0, l.stock_lote || 0), 0) / stockTotal
}

/** Convierte la foto/producto actual de la demo al formato DefProducto[]. */
export async function capturarSeedDemo(): Promise<SnapshotSeedDemo | null> {
    const d = abrirDB()
    const perfil = await d.perfil.get(1)
    if (!perfil) return null

    const [categoriasRaw, productosRaw, variacionesRaw, lotesRaw, recetasRaw] = await Promise.all([
        d.categorias.toArray(),
        d.productos.toArray(),
        d.variaciones.toArray(),
        d.lotes.toArray(),
        d.recetas.toArray(),
    ])
    const hoy = hoyLocal()
    const basePorNombre = new Map(DEF_PRODUCTOS.map(p => [p.producto, p]))

    const categorias = categoriasRaw
        .slice()
        .sort((a, b) => ((a.orden ?? 999) - (b.orden ?? 999)) || a.nombre.localeCompare(b.nombre, "es"))
        .map(c => ({ ...c }))

    const productos: DefProducto[] = productosRaw
        .slice()
        .sort((a, b) => a.producto.localeCompare(b.producto, "es"))
        .map((p: ProductoLocal): DefProducto => {
            const base = basePorNombre.get(p.producto)
            const tipo: NonNullable<DefProducto["tipo"]> =
                p.tipo_producto === "servicio" || p.tipo_producto === "compuesto" ? p.tipo_producto : "stock"
            const pLotes = lotesRaw
                .filter(l => l.producto === p.producto && l.estado === "Activo")
                .sort((a, b) => a.fecha_entrada.localeCompare(b.fecha_entrada) || a.id_lote.localeCompare(b.id_lote))
            const pVars = variacionesRaw
                .filter((v: VariacionLocal) => v.producto === p.producto)
                .sort((a, b) => (a.id ?? 0) - (b.id ?? 0))

            const def: DefProducto = {
                producto: p.producto,
                descripcion: p.descripcion || "",
                categorias: Array.isArray(p.categorias) ? [...p.categorias] : [],
                codigo: p.codigo_interno || base?.codigo || "",
                ubicacion: p.ubicacion || base?.ubicacion || "",
                peso: base?.peso ?? 1,
                tipo,
            }
            if (p.visible_en_catalogo === false) def.visible = false
            if (p.orden_catalogo != null) def.orden_catalogo = p.orden_catalogo
            if (p.estado === "Inactivo") def.estado = "Inactivo"

            if (tipo !== "stock") {
                def.costo_servicio = p.costo_servicio ?? p.costo ?? base?.costo_servicio ?? 0
                def.precio_servicio = p.precio_servicio ?? p.precio_venta ?? base?.precio_servicio ?? 0
                if (tipo === "compuesto") {
                    const recetas = recetasRaw
                        .filter((r: RecetaLocal) => r.producto === p.producto)
                        .sort((a, b) => a.material.localeCompare(b.material, "es") || (a.variacion_id ?? 0) - (b.variacion_id ?? 0))
                    def.receta = recetas.map((r): DefReceta => {
                        const varNombre = r.variacion_id
                            ? variacionesRaw.find((v: VariacionLocal) => v.id === r.variacion_id)?.nombre
                            : undefined
                        return {
                            material: r.material,
                            ...(varNombre ? { variacion: varNombre } : {}),
                            cantidad: Number(r.cantidad) || 0,
                        }
                    })
                }
            }

            if (pVars.length) {
                def.variaciones = pVars.map((v): DefVariacion => {
                    const vlotes = pLotes.filter(l =>
                        (v.id != null && l.variacion_id === v.id) ||
                        (!l.variacion_id && l.variacion === v.nombre))
                    const costo = costoPromedio(vlotes) ?? base?.variaciones?.find(bv => bv.nombre === v.nombre)?.costo ?? 0
                    const dv: DefVariacion = {
                        nombre: v.nombre,
                        precio: Number(v.precio) || 0,
                        costo: Math.round(costo * 100) / 100,
                        lotes: vlotes.map(l => aDefLote(l, hoy)),
                    }
                    const fotoDefault = imagenVariacionDemo(p.producto, v.nombre)
                    if (v.foto && v.foto !== fotoDefault) dv.foto = v.foto
                    return dv
                })
            } else if (tipo === "stock") {
                const lotes = pLotes.filter(l => !l.variacion_id && !l.variacion)
                def.lotes = lotes.map(l => aDefLote(l, hoy))
                const ultimo = lotes[lotes.length - 1]
                def.precioVenta = ultimo?.precio_venta ?? base?.precioVenta ?? 0
                def.costoVenta = ultimo?.costo ?? base?.costoVenta ?? 0
            }

            const imagenDefault = imagenProductoDemo(p.producto)
            if (p.imagen && p.imagen !== imagenDefault) def.imagen = p.imagen
            return def
        })

    return { perfil: { ...perfil }, categorias, productos }
}

export function serializarSnapshot(snap: SnapshotSeedDemo): string {
    return JSON.stringify(snap)
}
