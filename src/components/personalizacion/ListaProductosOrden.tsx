// ==============================================================================
// src/components/personalizacion/ListaProductosOrden.tsx
// Ajuste manual del orden de platillos por categoría en el catálogo público
// (migración 105). Por defecto el catálogo ordena alfabéticamente; aquí el
// dueño puede fijar un orden manual arrastrando los productos de una categoría.
// Mismo patrón de drag & drop que ListaCategoriasVisibles (@dnd-kit).
// ==============================================================================

import { useEffect, useState } from "react"
import {
    DndContext, closestCenter, PointerSensor, useSensor, useSensors,
    type DragEndEvent,
} from "@dnd-kit/core"
import {
    SortableContext, useSortable, arrayMove, verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import Icon from "@/components/ui/Icon"
import type { Categoria } from "@/lib/api"
import type { Producto } from "@/types"

interface Props {
    productos: Producto[]
    categorias: Categoria[]
    guardando: boolean
    onReordenar: (categoria: string, nuevaLista: Producto[]) => Promise<boolean>
    onRestablecer: (categoria: string) => Promise<boolean>
}

/** Productos visibles del catálogo que pertenecen a la categoría, en su orden actual. */
function productosDeCategoria(productos: Producto[], categoria: string): Producto[] {
    const deCat = productos.filter(p =>
        (p.categoria || []).includes(categoria) &&
        p.visible_en_catalogo !== false &&
        String(p.estado || "").toLowerCase() !== "inactivo"
    )
    return [...deCat].sort((a, b) => {
        const oa = a.orden_catalogo ?? null
        const ob = b.orden_catalogo ?? null
        if (oa !== null && ob !== null && oa !== ob) return oa - ob
        if (oa !== null && ob === null) return -1
        if (oa === null && ob !== null) return 1
        return a.producto.localeCompare(b.producto, "es", { sensitivity: "base" })
    })
}

function FilaProducto({ p, indice, guardando }: { p: Producto; indice: number; guardando: boolean }) {
    const id = String(p.id ?? p.producto)
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id,
        disabled: guardando,
    })
    return (
        <div
            ref={setNodeRef}
            style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "8px 10px",
                borderRadius: 10,
                border: `1px solid ${p.orden_catalogo != null ? "var(--border-accent)" : "var(--border-default)"}`,
                background: p.orden_catalogo != null ? "var(--primary-soft)" : "var(--surface-sunken)",
                transform: CSS.Transform.toString(transform),
                transition,
                zIndex: isDragging ? 10 : 1,
                opacity: isDragging ? 0.75 : 1,
                boxShadow: isDragging ? "0 8px 20px rgba(0,0,0,0.25)" : "none",
            }}
        >
            <span
                {...attributes}
                {...listeners}
                title="Arrastra para cambiar el orden"
                style={{
                    touchAction: "none",
                    cursor: guardando ? "wait" : "grab",
                    display: "flex",
                    color: "var(--text-secondary)",
                    flexShrink: 0,
                }}
            >
                <Icon name="GripVertical" size={15} />
            </span>
            <span style={{
                width: 22,
                flexShrink: 0,
                textAlign: "right",
                fontSize: "0.68rem",
                fontWeight: 800,
                color: "var(--text-secondary)",
                fontVariantNumeric: "tabular-nums",
            }}>
                {indice + 1}
            </span>
            <span style={{
                flex: 1,
                minWidth: 0,
                fontSize: "0.78rem",
                fontWeight: 600,
                color: "var(--text-primary)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
            }}>
                {p.producto}
            </span>
            {p.orden_catalogo != null && (
                <span
                    title="Orden manual fijado"
                    style={{
                        fontSize: "0.6rem",
                        fontWeight: 800,
                        letterSpacing: "0.06em",
                        textTransform: "uppercase",
                        color: "var(--text-accent)",
                        flexShrink: 0,
                    }}
                >
                    Manual
                </span>
            )}
        </div>
    )
}

export function ListaProductosOrden({ productos, categorias, guardando, onReordenar, onRestablecer }: Props) {
    const [categoriaSel, setCategoriaSel] = useState("")
    const [items, setItems] = useState<Producto[]>([])

    const categoriasDisponibles = categorias.filter(c =>
        c.visible_en_catalogo !== false &&
        productos.some(p =>
            (p.categoria || []).includes(c.nombre) &&
            p.visible_en_catalogo !== false &&
            String(p.estado || "").toLowerCase() !== "inactivo"
        )
    )
    const catActiva = categoriasDisponibles.some(c => c.nombre === categoriaSel)
        ? categoriaSel
        : (categoriasDisponibles[0]?.nombre || "")

    useEffect(() => {
        setItems(productosDeCategoria(productos, catActiva))
    }, [productos, catActiva])

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
    )

    function alSoltar(e: DragEndEvent) {
        const { active, over } = e
        if (!over || active.id === over.id) return
        const vieja = items.findIndex(p => String(p.id ?? p.producto) === String(active.id))
        const nueva = items.findIndex(p => String(p.id ?? p.producto) === String(over.id))
        if (vieja < 0 || nueva < 0) return
        const nuevaLista = arrayMove(items, vieja, nueva)
        setItems(nuevaLista)
        void onReordenar(catActiva, nuevaLista)
    }

    const hayOrdenManual = items.some(p => p.orden_catalogo != null)

    if (categoriasDisponibles.length === 0) return null

    return (
        <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, margin: "0 0 6px" }}>
                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>
                    Orden de platillos
                </span>
                {guardando && (
                    <span style={{ fontSize: "0.65rem", fontWeight: 700, color: "var(--text-accent)" }}>
                        Guardando…
                    </span>
                )}
            </div>
            <p style={{ fontSize: "0.72rem", color: "var(--text-secondary)", margin: "0 0 10px", fontWeight: 500 }}>
                Por defecto se ordenan alfabéticamente. Elige una categoría y arrastra para fijar un orden manual en el menú público.
            </p>

            <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
                <select
                    value={catActiva}
                    onChange={e => setCategoriaSel(e.target.value)}
                    disabled={guardando}
                    aria-label="Categoría para ordenar platillos"
                    style={{
                        flex: 1,
                        minWidth: 150,
                        padding: "8px 10px",
                        borderRadius: 10,
                        border: "1.5px solid var(--border-default)",
                        background: "var(--surface-sunken)",
                        color: "var(--text-primary)",
                        fontSize: "0.78rem",
                        fontWeight: 600,
                        cursor: "pointer",
                    }}
                >
                    {categoriasDisponibles.map(c => (
                        <option key={c.id} value={c.nombre}>{c.nombre}</option>
                    ))}
                </select>
                <button
                    type="button"
                    onClick={() => void onRestablecer(catActiva)}
                    disabled={guardando || !hayOrdenManual}
                    title="Quitar el orden manual de esta categoría y volver al alfabético"
                    style={{
                        padding: "8px 12px",
                        borderRadius: 10,
                        border: "1.5px solid var(--border-default)",
                        background: "var(--surface-sunken)",
                        color: hayOrdenManual ? "var(--text-primary)" : "var(--text-secondary)",
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        cursor: guardando || !hayOrdenManual ? "not-allowed" : "pointer",
                        opacity: guardando || !hayOrdenManual ? 0.55 : 1,
                        whiteSpace: "nowrap",
                    }}
                >
                    Orden alfabético
                </button>
            </div>

            {items.length === 0 ? (
                <p style={{ fontSize: "0.74rem", color: "var(--text-secondary)", margin: 0 }}>
                    No hay platillos visibles en esta categoría.
                </p>
            ) : (
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={alSoltar}>
                    <SortableContext
                        items={items.map(p => String(p.id ?? p.producto))}
                        strategy={verticalListSortingStrategy}
                    >
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            {items.map((p, idx) => (
                                <FilaProducto
                                    key={String(p.id ?? p.producto)}
                                    p={p}
                                    indice={idx}
                                    guardando={guardando}
                                />
                            ))}
                        </div>
                    </SortableContext>
                </DndContext>
            )}
        </div>
    )
}
