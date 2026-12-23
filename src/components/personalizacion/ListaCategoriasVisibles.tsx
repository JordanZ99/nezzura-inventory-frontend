// ==============================================================================
// src/components/personalizacion/ListaCategoriasVisibles.tsx
// Lista de categorías del catálogo con toggle de visibilidad (click en el ojo),
// REORDENAMIENTO por drag & drop (@dnd-kit, orden persistido en
// categorias.orden — mismo patrón que la parrilla de mesas) y editor de
// título/nota públicos para la plantilla Menú (migración 101).
// El drag solo inicia desde el asa (GripVertical); el resto de la fila es el
// botón de visibilidad, para que no compitan los gestos.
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

interface Props {
    categoriasCatalogo: Categoria[]
    categoriaToggling: string | null
    toggleCategoria: (categoria: string) => void
    onReordenar: (nuevaLista: Categoria[]) => void
    onActualizarMeta: (categoria: string, meta: { titulo_publico: string; nota: string }) => Promise<boolean>
}

function FilaCategoria({
    cat, categoriaToggling, toggleCategoria, onActualizarMeta,
}: {
    cat: Categoria
    categoriaToggling: string | null
    toggleCategoria: (categoria: string) => void
    onActualizarMeta: (categoria: string, meta: { titulo_publico: string; nota: string }) => Promise<boolean>
}) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cat.id })
    const visible = cat.visible_en_catalogo !== false
    const [abierto, setAbierto] = useState(false)
    const [titulo, setTitulo] = useState(cat.titulo_publico || "")
    const [nota, setNota] = useState(cat.nota || "")
    const [guardando, setGuardando] = useState(false)

    // Si la lista se recarga (p. ej. tras guardar), el borrador sigue al dato.
    useEffect(() => {
        if (!abierto) {
            setTitulo(cat.titulo_publico || "")
            setNota(cat.nota || "")
        }
    }, [cat.titulo_publico, cat.nota, abierto])

    async function guardarMeta() {
        setGuardando(true)
        const ok = await onActualizarMeta(cat.nombre, {
            titulo_publico: titulo.trim(),
            nota: nota.trim(),
        })
        setGuardando(false)
        if (ok) setAbierto(false)
    }

    return (
        <div
            ref={setNodeRef}
            style={{
                borderRadius: 10,
                border: `1.5px solid ${visible ? "var(--primary-mid)" : "var(--border-primary)"}`,
                background: visible ? "var(--primary-soft)" : "var(--bg-card2)",
                transition,
                transform: CSS.Transform.toString(transform),
                zIndex: isDragging ? 10 : 1,
                opacity: isDragging ? 0.7 : visible ? 1 : 0.6,
                boxShadow: isDragging ? "0 8px 24px rgba(0,0,0,0.25)" : "none",
            }}
        >
            <div style={{ display: "flex", alignItems: "center", padding: "12px 14px" }}>
                {/* Asa de arrastre: única zona que inicia el drag */}
                <span
                    {...attributes}
                    {...listeners}
                    title="Arrastra para reordenar"
                    style={{
                        touchAction: "none",
                        cursor: "grab",
                        display: "flex",
                        padding: "4px 6px 4px 2px",
                        marginRight: 6,
                        flexShrink: 0,
                        color: "var(--text-muted)",
                    }}
                >
                    <Icon name="GripVertical" size={16} />
                </span>

                <button
                    onClick={() => toggleCategoria(cat.nombre)}
                    disabled={categoriaToggling === cat.nombre}
                    style={{
                        flex: 1,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        background: "none",
                        border: "none",
                        padding: 0,
                        cursor: categoriaToggling === cat.nombre ? "wait" : "pointer",
                        textAlign: "left",
                        width: "100%",
                        color: "inherit",
                    }}
                >
                    <div>
                        <span style={{
                            fontWeight: 700,
                            fontSize: "0.82rem",
                            color: visible ? "var(--text-main)" : "var(--text-muted)",
                        }}>
                            {cat.nombre}
                        </span>
                        <span style={{
                            fontSize: "0.7rem",
                            color: "var(--text-muted)",
                            marginLeft: 8,
                            fontWeight: 500,
                        }}>
                            ({cat.total_productos} productos)
                        </span>
                        {(cat.titulo_publico || cat.nota) && (
                            <p style={{
                                margin: "3px 0 0",
                                fontSize: "0.68rem",
                                color: "var(--text-muted)",
                                fontWeight: 500,
                                lineHeight: 1.35,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                maxWidth: 280,
                            }}>
                                Menú: “{cat.titulo_publico || cat.nombre}”{cat.nota ? " · con nota" : ""}
                            </p>
                        )}
                    </div>
                    <Icon
                        name={visible ? "Eye" : "EyeOff"}
                        size={18}
                        color={visible ? "var(--primary-mid)" : "var(--text-muted)"}
                    />
                </button>

                {/* Editor de título y nota públicos (migración 101) */}
                <button
                    type="button"
                    onClick={() => setAbierto(v => !v)}
                    title="Editar título y nota del menú"
                    aria-expanded={abierto}
                    style={{
                        display: "flex", alignItems: "center", justifyContent: "center",
                        width: 30, height: 30, marginLeft: 8, borderRadius: 8,
                        border: "1px solid var(--border-primary)", background: "var(--bg-card2)",
                        color: "var(--text-muted)", cursor: "pointer", flexShrink: 0,
                    }}
                >
                    <Icon name={abierto ? "ChevronUp" : "Pencil"} size={15} />
                </button>
            </div>

            {abierto && (
                <div style={{
                    display: "flex", flexDirection: "column", gap: 8,
                    padding: "0 14px 12px 42px",
                }}>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <span style={{ fontSize: "0.66rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                            Título en el menú
                        </span>
                        <input
                            className="input-primary"
                            value={titulo}
                            maxLength={80}
                            placeholder={cat.nombre}
                            onChange={e => setTitulo(e.target.value)}
                            style={{ fontSize: "0.8rem" }}
                        />
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <span style={{ fontSize: "0.66rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                            Nota de la sección
                        </span>
                        <textarea
                            className="input-primary"
                            value={nota}
                            maxLength={1200}
                            rows={2}
                            placeholder="Texto que aparece una sola vez bajo el título (opcional)"
                            onChange={e => setNota(e.target.value)}
                            style={{ fontSize: "0.8rem", resize: "vertical", minHeight: 56, lineHeight: 1.45 }}
                        />
                    </label>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button
                            type="button"
                            onClick={guardarMeta}
                            disabled={guardando}
                            style={{
                                padding: "7px 14px", borderRadius: 8, border: "none",
                                background: "var(--primary-mid)", color: "var(--on-primary)",
                                fontWeight: 700, fontSize: "0.75rem",
                                cursor: guardando ? "wait" : "pointer", opacity: guardando ? 0.7 : 1,
                            }}
                        >
                            {guardando ? "Guardando…" : "Guardar textos"}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setTitulo(cat.titulo_publico || "")
                                setNota(cat.nota || "")
                                setAbierto(false)
                            }}
                            disabled={guardando}
                            style={{
                                padding: "7px 12px", borderRadius: 8,
                                border: "1px solid var(--border-primary)",
                                background: "transparent", color: "var(--text-muted)",
                                fontWeight: 700, fontSize: "0.75rem", cursor: "pointer",
                            }}
                        >
                            Cancelar
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}

export function ListaCategoriasVisibles({ categoriasCatalogo, categoriaToggling, toggleCategoria, onReordenar, onActualizarMeta }: Props) {
    // Orden local (optimista) para que el drag no "salte" mientras se guarda
    const [ordenLocal, setOrdenLocal] = useState<Categoria[]>(categoriasCatalogo)
    useEffect(() => { setOrdenLocal(categoriasCatalogo) }, [categoriasCatalogo])

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
    )

    function alSoltar(e: DragEndEvent) {
        const { active, over } = e
        if (!over || active.id === over.id) return
        const vieja = ordenLocal.findIndex(c => c.id === active.id)
        const nueva = ordenLocal.findIndex(c => c.id === over.id)
        if (vieja < 0 || nueva < 0) return
        const nuevoOrden = arrayMove(ordenLocal, vieja, nueva)
        setOrdenLocal(nuevoOrden)
        onReordenar(nuevoOrden)
    }

    return (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={alSoltar}>
            <SortableContext items={ordenLocal.map(c => c.id)} strategy={verticalListSortingStrategy}>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {ordenLocal.map(cat => (
                        <FilaCategoria
                            key={cat.id}
                            cat={cat}
                            categoriaToggling={categoriaToggling}
                            toggleCategoria={toggleCategoria}
                            onActualizarMeta={onActualizarMeta}
                        />
                    ))}
                </div>
            </SortableContext>
        </DndContext>
    )
}
