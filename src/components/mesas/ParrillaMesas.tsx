// ==============================================================================
// src/components/mesas/ParrillaMesas.tsx
// Vista principal del POS restaurante: grid de mesas arrastrables (drag & drop
// con @dnd-kit, la posición se guarda en mesas.orden) + tile "＋ Mesa".
// Colores por estado: Libre/Disponible (verde) · Ocupada (ámbar) · Cuenta (morado).
// Tocar una mesa abre su panel (PanelMesa) para pedir/cobrar.
// ==============================================================================

import { useEffect, useState } from "react"
import {
    DndContext, closestCenter, PointerSensor, useSensor, useSensors,
    type DragEndEvent,
} from "@dnd-kit/core"
import {
    SortableContext, useSortable, arrayMove, rectSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import Icon from "@/components/ui/Icon"
import { CargandoBloque } from "@/components/ui/Loader"
import type { Mesa } from "@/lib/api"
import { etiquetaEstadoMesa } from "@/lib/estadoMesa"
import { fmtMoneda } from "@/lib/formato"

interface Props {
    mesas: Mesa[]
    cargando: boolean
    onAbrirMesa: (mesa: Mesa) => void
    onNuevaMesa: () => void
    onEditarMesa: (mesa: Mesa) => void
    onReordenar: (ordenNuevo: { id: string; orden: number }[]) => void
    /** Solo gerente/dueño: el mesero no crea, edita ni borra mesas. */
    puedeGestionar: boolean
}

// Colores por estado (borde superior de la tarjeta + pill)
const ESTILO_ESTADO: Record<Mesa["estado"], { color: string; bg: string }> = {
    "Libre": { color: "#2e7d32", bg: "#e8f5e9" },
    "Ocupada": { color: "#b45309", bg: "#fef3c7" },
    "Cuenta": { color: "#6d28d9", bg: "#ede9fe" },
}

function TarjetaMesa({ mesa, onAbrir, onEditar, puedeGestionar, puedeArrastrar }: {
    mesa: Mesa
    onAbrir: (mesa: Mesa) => void
    onEditar: (mesa: Mesa) => void
    puedeGestionar: boolean
    puedeArrastrar: boolean
}) {
    // Arrastrar solo con mouse en escritorio (puntero fino) y con permiso de
    // gestión. En táctil el drag robaba el gesto de scroll vertical: la página
    // no bajaba y sin querer se reordenaban las mesas. Sin listeners y con
    // touch-action de manipulación el dedo hace scroll y el tap abre la mesa.
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
        id: mesa.id,
        disabled: !puedeArrastrar,
    })
    const estilo = ESTILO_ESTADO[mesa.estado] ?? ESTILO_ESTADO["Libre"]

    return (
        <div
            ref={setNodeRef}
            {...(puedeArrastrar ? attributes : {})}
            {...(puedeArrastrar ? listeners : {})}
            onClick={() => onAbrir(mesa)}
            className="card fade-up"
            style={{
                transform: CSS.Transform.toString(transform),
                transition,
                opacity: isDragging ? 0.55 : 1,
                zIndex: isDragging ? 10 : 1,
                padding: 12,
                cursor: puedeArrastrar ? "grab" : "pointer",
                touchAction: puedeArrastrar ? "none" : "manipulation",
                borderTop: `4px solid ${estilo.color}`,
                position: "relative",
                minHeight: 118,
                display: "flex", flexDirection: "column", gap: 6,
            }}
        >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                <p style={{ margin: 0, fontWeight: 800, fontSize: "1rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {mesa.nombre}
                </p>
                {puedeGestionar && (
                    <button
                        onClick={e => { e.stopPropagation(); onEditar(mesa) }}
                        onPointerDown={e => e.stopPropagation()}
                        title="Editar mesa"
                        style={{ background: "none", border: "none", cursor: "pointer", padding: 2, display: "flex", flexShrink: 0 }}
                    >
                        <Icon name="Pencil" size={14} color="var(--text-secondary)" />
                    </button>
                )}
            </div>
            <span style={{
                alignSelf: "flex-start",
                fontSize: "0.62rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5,
                color: estilo.color, background: estilo.bg, borderRadius: 6, padding: "2px 8px",
            }}>
                {etiquetaEstadoMesa(mesa.estado)}
            </span>
            {mesa.estado !== "Libre" ? (
                <div style={{ marginTop: "auto" }}>
                    <p style={{ margin: 0, fontSize: "0.78rem", fontWeight: 700, color: "var(--text-secondary)" }}>
                        {mesa.num_items} artículo(s)
                    </p>
                    <p style={{ margin: 0, fontWeight: 800, fontSize: "1.05rem", color: "var(--text-brand)" }}>
                        {fmtMoneda(mesa.total)}
                    </p>
                    {mesa.mesero_nombre && (
                        <p style={{ margin: "2px 0 0", fontSize: "0.68rem", fontWeight: 700, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            <Icon name="UserRound" size={11} /> {mesa.mesero_nombre}
                        </p>
                    )}
                </div>
            ) : (
                // La pill ya dice "Disponible": aquí solo se muestra la
                // capacidad si existe, para no repetir la misma palabra.
                mesa.capacidad ? (
                    <p style={{ margin: "auto 0", fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)" }}>
                        {mesa.capacidad} pax
                    </p>
                ) : null
            )}
        </div>
    )
}

/** true solo con mouse/trackpad (puntero fino con hover), nunca en teléfono/tablet táctil. */
function usePunteroFino(): boolean {
    const [fino, setFino] = useState(false)
    useEffect(() => {
        if (typeof window === "undefined" || typeof window.matchMedia !== "function") return
        const mq = window.matchMedia("(hover: hover) and (pointer: fine)")
        const actualizar = () => setFino(mq.matches)
        actualizar()
        mq.addEventListener("change", actualizar)
        return () => mq.removeEventListener("change", actualizar)
    }, [])
    return fino
}

export function ParrillaMesas({ mesas, cargando, onAbrirMesa, onNuevaMesa, onEditarMesa, onReordenar, puedeGestionar }: Props) {
    // Orden local (optimista) para que el drag no "salte" mientras llega el refetch
    const [ordenLocal, setOrdenLocal] = useState<Mesa[]>(mesas)
    useEffect(() => { setOrdenLocal(mesas) }, [mesas])
    const punteroFino = usePunteroFino()
    const puedeArrastrar = puedeGestionar && punteroFino

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
    )

    function alSoltar(e: DragEndEvent) {
        if (!puedeArrastrar) return
        const { active, over } = e
        if (!over || active.id === over.id) return
        const vieja = ordenLocal.findIndex(m => m.id === active.id)
        const nueva = ordenLocal.findIndex(m => m.id === over.id)
        if (vieja < 0 || nueva < 0) return
        const nuevo = arrayMove(ordenLocal, vieja, nueva)
        setOrdenLocal(nuevo)
        onReordenar(nuevo.map((m, i) => ({ id: m.id, orden: i + 1 })))
    }

    if (cargando) {
        return <CargandoBloque mensaje="Cargando mesas…" tamano="lg" style={{ padding: 40 }} />
    }

    return (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={alSoltar}>
            <SortableContext items={ordenLocal.map(m => m.id)} strategy={rectSortingStrategy}>
                <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
                    gap: 12,
                }}>
                    {ordenLocal.map(m => (
                        <TarjetaMesa key={m.id} mesa={m} onAbrir={onAbrirMesa} onEditar={onEditarMesa}
                            puedeGestionar={puedeGestionar} puedeArrastrar={puedeArrastrar} />
                    ))}
                    {/* Tile para crear mesa (solo gerente/dueño) */}
                    {puedeGestionar && (
                        <button
                            onClick={onNuevaMesa}
                            title="Agregar mesa"
                            style={{
                                textAlign: "center",
                                padding: 12,
                                cursor: "pointer",
                                borderRadius: 16,
                                border: "2px dashed var(--border-default)",
                                background: "var(--surface-card)",
                                display: "flex", flexDirection: "column",
                                alignItems: "center", justifyContent: "center",
                                minHeight: 118, gap: 8,
                            }}
                            onMouseEnter={e => { e.currentTarget.style.borderColor = "var(--border-accent)" }}
                            onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--border-default)" }}
                        >
                            <Icon name="Plus" size={30} color="var(--text-accent)" />
                            <span style={{ fontWeight: 700, fontSize: "0.8rem", color: "var(--text-primary)" }}>Mesa</span>
                        </button>
                    )}
                </div>
            </SortableContext>
        </DndContext>
    )
}
