// ==============================================================================
// src/components/personalizacion/ListaCategoriasVisibles.tsx
// Lista de secciones y subsecciones del catálogo (migración 110):
// - toggle de visibilidad (click en el ojo)
// - REORDENAMIENTO por drag & drop (@dnd-kit) entre HERMANAS: raíces entre
//   raíces y subsecciones dentro de su misma sección padre
// - editor de título/nota públicos por categoría (migración 101)
// - alta rápida de una subsección dentro de cada sección
// El drag solo inicia desde el asa (GripVertical).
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
    onCrearSubcategoria: (padre: Categoria, nombre: string) => Promise<boolean>
}

function esRaiz(c: Categoria): boolean {
    return !c.parent_id && !c.padre
}

/** Ordena hermanas igual que el backend: orden numérico y luego alfabético. */
function ordenarGrupo(lista: Categoria[]): Categoria[] {
    return [...lista].sort((a, b) => {
        const oa = a.orden ?? 999999
        const ob = b.orden ?? 999999
        return (oa - ob) || a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" })
    })
}

/** Arma la lista plana en orden de lectura: raíz y debajo sus subsecciones. */
function aplanar(categorias: Categoria[]): Categoria[] {
    const raices = ordenarGrupo(categorias.filter(esRaiz))
    const hijasDe = (padreId: string) =>
        ordenarGrupo(categorias.filter(c => !esRaiz(c) && c.parent_id === padreId))
    return raices.flatMap(r => [r, ...hijasDe(r.id)])
}

function FilaCategoria({
    cat, esHija, categoriaToggling, toggleCategoria, onActualizarMeta,
}: {
    cat: Categoria
    esHija: boolean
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
                border: `1.5px solid ${visible ? "var(--border-accent)" : "var(--border-default)"}`,
                background: visible ? "var(--primary-soft)" : "var(--surface-sunken)",
                transition,
                transform: CSS.Transform.toString(transform),
                zIndex: isDragging ? 10 : 1,
                opacity: isDragging ? 0.7 : visible ? 1 : 0.6,
                boxShadow: isDragging ? "0 8px 24px rgba(0,0,0,0.25)" : "none",
                marginLeft: esHija ? 26 : 0,
            }}
        >
            <div style={{ display: "flex", alignItems: "center", padding: esHija ? "10px 12px 10px 10px" : "12px 14px" }}>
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
                        color: "var(--text-secondary)",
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
                            fontWeight: esHija ? 600 : 700,
                            fontSize: esHija ? "0.78rem" : "0.82rem",
                            color: visible ? "var(--text-primary)" : "var(--text-secondary)",
                        }}>
                            {esHija ? "↳ " : ""}{cat.nombre}
                        </span>
                        <span style={{
                            fontSize: "0.7rem",
                            color: "var(--text-secondary)",
                            marginLeft: 8,
                            fontWeight: 500,
                        }}>
                            ({cat.total_productos} productos)
                        </span>
                        {(cat.titulo_publico || cat.nota) && (
                            <p style={{
                                margin: "3px 0 0",
                                fontSize: "0.68rem",
                                color: "var(--text-secondary)",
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
                        color={visible ? "var(--text-accent)" : "var(--text-secondary)"}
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
                        border: "1px solid var(--border-default)", background: "var(--surface-sunken)",
                        color: "var(--text-secondary)", cursor: "pointer", flexShrink: 0,
                    }}
                >
                    <Icon name={abierto ? "ChevronUp" : "Pencil"} size={15} />
                </button>
            </div>

            {abierto && (
                <div style={{
                    display: "flex", flexDirection: "column", gap: 8,
                    padding: `0 14px 12px ${esHija ? 34 : 42}px`,
                }}>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <span style={{ fontSize: "0.66rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>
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
                        <span style={{ fontSize: "0.66rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>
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
                                background: "var(--accent-fill)", color: "var(--text-on-brand)",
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
                                border: "1px solid var(--border-default)",
                                background: "transparent", color: "var(--text-secondary)",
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

function NuevaSubseccion({
    padre, onCrearSubcategoria,
}: {
    padre: Categoria
    onCrearSubcategoria: (padre: Categoria, nombre: string) => Promise<boolean>
}) {
    const [abierto, setAbierto] = useState(false)
    const [nombre, setNombre] = useState("")
    const [guardando, setGuardando] = useState(false)

    async function crear() {
        const limpio = nombre.trim()
        if (!limpio || guardando) return
        setGuardando(true)
        const ok = await onCrearSubcategoria(padre, limpio)
        setGuardando(false)
        if (ok) {
            setNombre("")
            setAbierto(false)
        }
    }

    if (!abierto) {
        return (
            <button
                type="button"
                onClick={() => setAbierto(true)}
                style={{
                    marginLeft: 26, padding: "6px 10px", borderRadius: 8,
                    border: "1px dashed var(--border-default)", background: "transparent",
                    color: "var(--text-secondary)", fontSize: "0.7rem", fontWeight: 700,
                    cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 5,
                }}
            >
                <Icon name="Plus" size={13} /> Subsección en {padre.nombre}
            </button>
        )
    }

    return (
        <div style={{ marginLeft: 26, display: "flex", gap: 6, alignItems: "center" }}>
            <input
                className="input-primary"
                autoFocus
                value={nombre}
                maxLength={100}
                placeholder="Nombre de la subsección…"
                onChange={e => setNombre(e.target.value)}
                onKeyDown={e => {
                    if (e.key === "Enter") void crear()
                    if (e.key === "Escape") { setAbierto(false); setNombre("") }
                }}
                style={{ fontSize: "0.75rem", padding: "6px 9px", flex: 1, minWidth: 0 }}
            />
            <button
                type="button"
                onClick={() => void crear()}
                disabled={guardando || !nombre.trim()}
                style={{
                    padding: "6px 10px", borderRadius: 8, border: "none",
                    background: nombre.trim() && !guardando ? "var(--accent-fill)" : "var(--surface-sunken)",
                    color: nombre.trim() && !guardando ? "var(--text-on-brand)" : "var(--text-secondary)",
                    fontSize: "0.7rem", fontWeight: 700,
                    cursor: guardando || !nombre.trim() ? "not-allowed" : "pointer",
                }}
            >
                {guardando ? "Creando…" : "Crear"}
            </button>
            <button
                type="button"
                onClick={() => { setAbierto(false); setNombre("") }}
                style={{
                    padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border-default)",
                    background: "transparent", color: "var(--text-secondary)", cursor: "pointer",
                }}
                aria-label="Cancelar"
            >
                <Icon name="X" size={13} />
            </button>
        </div>
    )
}

export function ListaCategoriasVisibles({
    categoriasCatalogo, categoriaToggling, toggleCategoria, onReordenar, onActualizarMeta, onCrearSubcategoria,
}: Props) {
    const [ordenLocal, setOrdenLocal] = useState<Categoria[]>(aplanar(categoriasCatalogo))
    useEffect(() => { setOrdenLocal(aplanar(categoriasCatalogo)) }, [categoriasCatalogo])

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
    )

    const raices = ordenarGrupo(ordenLocal.filter(esRaiz))
    const hijasDe = (padreId: string) =>
        ordenarGrupo(ordenLocal.filter(c => !esRaiz(c) && c.parent_id === padreId))
    const leerEnOrden = (lista: Categoria[]): Categoria[] =>
        lista.flatMap(r => [r, ...hijasDe(r.id)])

    function alSoltar(e: DragEndEvent) {
        const { active, over } = e
        if (!over || active.id === over.id) return
        const activa = ordenLocal.find(c => c.id === active.id)
        const sobre = ordenLocal.find(c => c.id === over.id)
        if (!activa || !sobre) return
        if ((activa.parent_id ?? null) !== (sobre.parent_id ?? null)) return

        if (esRaiz(activa)) {
            const vieja = raices.findIndex(c => c.id === activa.id)
            const nueva = raices.findIndex(c => c.id === sobre.id)
            if (vieja < 0 || nueva < 0) return
            const raicesNuevas = arrayMove(raices, vieja, nueva)
            const mapa = new Map(ordenLocal.map(c => [c.id, c]))
            const hijos = ordenLocal.filter(c => !esRaiz(c))
            const nuevaLista = leerEnOrden([...raicesNuevas, ...hijos].map(c => mapa.get(c.id) || c))
            setOrdenLocal(nuevaLista)
            onReordenar(raicesNuevas)
        } else {
            const padreId = activa.parent_id as string
            const grupo = hijasDe(padreId)
            const vieja = grupo.findIndex(c => c.id === activa.id)
            const nueva = grupo.findIndex(c => c.id === sobre.id)
            if (vieja < 0 || nueva < 0) return
            const hijasNuevas = arrayMove(grupo, vieja, nueva)
            const mapa = new Map(hijasNuevas.map((c, i) => [c.id, { ...c, orden: i + 1 }]))
            setOrdenLocal(prev => aplanar(prev.map(c => mapa.get(c.id) ?? c)))
            onReordenar(hijasNuevas)
        }
    }

    return (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={alSoltar}>
            <SortableContext items={leerEnOrden(ordenLocal).map(c => c.id)} strategy={verticalListSortingStrategy}>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {raices.map(raiz => (
                        <div key={raiz.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <FilaCategoria
                                cat={raiz}
                                esHija={false}
                                categoriaToggling={categoriaToggling}
                                toggleCategoria={toggleCategoria}
                                onActualizarMeta={onActualizarMeta}
                            />
                            {hijasDe(raiz.id).map(hija => (
                                <FilaCategoria
                                    key={hija.id}
                                    cat={hija}
                                    esHija
                                    categoriaToggling={categoriaToggling}
                                    toggleCategoria={toggleCategoria}
                                    onActualizarMeta={onActualizarMeta}
                                />
                            ))}
                            <NuevaSubseccion padre={raiz} onCrearSubcategoria={onCrearSubcategoria} />
                        </div>
                    ))}
                </div>
            </SortableContext>
        </DndContext>
    )
}
