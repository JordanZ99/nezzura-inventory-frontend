import { useState, type Dispatch, type SetStateAction } from "react"
import Icon from "@/components/ui/Icon"
import { CargandoBloque } from "@/components/ui/Loader"
import type { Categoria } from "@/lib/api"

interface Props {
    nuevaCatNombre: string
    setNuevaCatNombre: Dispatch<SetStateAction<string>>
    guardarNuevaCategoria: (parentId?: string | null) => Promise<void>
    guardando: boolean
    cargandoCats: boolean
    categorias: Categoria[]
    catEditandoId: string | null
    setCatEditandoId: Dispatch<SetStateAction<string | null>>
    catEditandoNombre: string
    setCatEditandoNombre: Dispatch<SetStateAction<string>>
    guardarEditarCategoria: (viejoNombre: string) => Promise<void>
    cancelarEditarCategoria: () => void
    iniciarEditarCategoria: (cat: { id: string; nombre: string }) => void
    confirmEliminarCat: string | null
    setConfirmEliminarCat: Dispatch<SetStateAction<string | null>>
}

/** Card "Gestionar Categorías" de la pestaña Nuevo. */
export default function CardGestionCategorias({
    nuevaCatNombre, setNuevaCatNombre,
    guardarNuevaCategoria,
    guardando,
    cargandoCats,
    categorias,
    catEditandoId, setCatEditandoId,
    catEditandoNombre, setCatEditandoNombre,
    guardarEditarCategoria, cancelarEditarCategoria, iniciarEditarCategoria,
    confirmEliminarCat, setConfirmEliminarCat,
}: Props) {
    // Sección padre opcional: vacío = categoría raíz; con valor = subsección
    // (migración 110). Solo se ofrecen raíces porque la jerarquía es de 1 nivel.
    const [padreId, setPadreId] = useState("")
    const raices = categorias.filter(c => !c.parent_id && !c.padre)
    const hijasDe = (id: string) => categorias.filter(c => c.parent_id === id)
    const listaOrdenada = raices.flatMap(r => [r, ...hijasDe(r.id)])
    return (
        <div className="card fade-up md:flex-1" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
            <h2 style={{ margin: "0 0 4px", fontSize: "1rem", fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                <Icon name="Tags" size={20} color="var(--text-accent)" />
                Gestionar Categorías
            </h2>
            <p style={{ fontSize: "0.72rem", color: "var(--text-secondary)", margin: 0, fontWeight: 600, flexShrink: 0 }}>
                Crea, renombra o elimina las categorías de tu inventario.
            </p>

            {/* Input para crear nueva categoría — fijo arriba */}
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
                <input
                    type="text"
                    placeholder={padreId ? "Nombre de la subsección..." : "Nombre de la nueva categoría..."}
                    value={nuevaCatNombre}
                    onChange={e => setNuevaCatNombre(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") guardarNuevaCategoria(padreId || null) }}
                    style={{
                        flex: 1,
                        padding: "8px 12px",
                        borderRadius: 10,
                        border: "1px solid var(--border-default)",
                        fontSize: "0.8rem",
                        outline: "none",
                        background: "var(--surface-sunken)",
                        color: "var(--text-primary)"
                    }}
                />
                <button
                    onClick={() => guardarNuevaCategoria(padreId || null)}
                    disabled={!nuevaCatNombre.trim() || guardando}
                    style={{
                        background: nuevaCatNombre.trim() && !guardando ? "var(--accent-fill)" : "var(--surface-sunken)",
                        color: nuevaCatNombre.trim() && !guardando ? "var(--text-on-brand)" : "var(--text-secondary)",
                        border: "none", borderRadius: 10,
                        padding: "8px 16px", fontWeight: 700, fontSize: "0.78rem",
                        cursor: nuevaCatNombre.trim() && !guardando ? "pointer" : "not-allowed",
                        transition: "all 0.15s",
                        whiteSpace: "nowrap",
                        display: "flex", alignItems: "center", gap: 6
                    }}
                >
                    <Icon name="Plus" size={16} color={nuevaCatNombre.trim() && !guardando ? "#fff" : "var(--text-secondary)"} /> Crear
                </button>
            </div>
            <select
                value={padreId}
                onChange={e => setPadreId(e.target.value)}
                disabled={guardando}
                aria-label="Sección padre de la nueva categoría"
                style={{
                    padding: "6px 8px", borderRadius: 10,
                    border: "1px solid var(--border-default)",
                    background: "var(--surface-sunken)", color: "var(--text-primary)",
                    fontSize: "0.72rem", fontWeight: 600,
                }}
            >
                <option value="">Crear como sección principal</option>
                {raices.map(r => (
                    <option key={r.id} value={r.id}>Subsección de {r.nombre}</option>
                ))}
            </select>

            {/* Separador */}
            <div style={{ height: 1, background: "var(--border-subtle)", margin: "4px 0", flexShrink: 0 }} />

            {/* Lista de categorías existentes — scrollable si sobran */}
            {cargandoCats ? (
                <CargandoBloque mensaje="Cargando categorías…" compacto style={{ padding: 20 }} />
            ) : categorias.length === 0 ? (
                <div style={{ textAlign: "center", padding: "24px 16px", background: "var(--surface-sunken)", borderRadius: 12 }}>
                    <p style={{ fontSize: "0.8rem", color: "var(--text-secondary)", margin: 0, fontWeight: 600 }}>
                        Aún no hay categorías. ¡Crea la primera!
                    </p>
                </div>
            ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, overflowY: "auto", flex: 1, minHeight: 0, scrollbarWidth: "thin" }}>
                    {listaOrdenada.map(cat => {
                        const editando = catEditandoId === cat.id
                        const esHija = !!cat.parent_id
                        return (
                            <div
                                key={cat.id}
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                    padding: esHija ? "7px 10px 7px 24px" : "8px 12px",
                                    marginLeft: esHija ? 14 : 0,
                                    borderRadius: 10,
                                    background: "var(--surface-sunken)",
                                    transition: "all 0.15s"
                                }}
                                onMouseEnter={e => { e.currentTarget.style.background = "var(--border-subtle)" }}
                                onMouseLeave={e => { e.currentTarget.style.background = "var(--surface-sunken)" }}
                            >
                                {editando ? (
                                    /* Modo edición: input inline */
                                    <>
                                        <input
                                            type="text"
                                            value={catEditandoNombre}
                                            onChange={e => setCatEditandoNombre(e.target.value)}
                                            onKeyDown={e => {
                                                if (e.key === "Enter") guardarEditarCategoria(cat.nombre)
                                                if (e.key === "Escape") cancelarEditarCategoria()
                                            }}
                                            autoFocus
                                            style={{
                                                flex: 1,
                                                padding: "4px 8px",
                                                borderRadius: 6,
                                                border: "2px solid var(--border-accent)",
                                                fontSize: "0.78rem",
                                                outline: "none",
                                                background: "var(--surface-page)",
                                                color: "var(--text-primary)"
                                            }}
                                        />
                                        <button
                                            onClick={() => guardarEditarCategoria(cat.nombre)}
                                            disabled={guardando || !catEditandoNombre.trim()}
                                            style={{
                                                background: "var(--accent-fill)", color: "var(--text-on-brand)",
                                                border: "none", borderRadius: 8,
                                                padding: "4px 10px", fontSize: "0.7rem", fontWeight: 700,
                                                cursor: guardando || !catEditandoNombre.trim() ? "not-allowed" : "pointer",
                                                display: "flex", alignItems: "center", gap: 4
                                            }}
                                        >
                                            <Icon name="Check" size={14} color="var(--text-on-brand)" />
                                        </button>
                                        <button
                                            onClick={cancelarEditarCategoria}
                                            style={{
                                                background: "var(--surface-sunken)", color: "var(--text-secondary)",
                                                border: "none", borderRadius: 8,
                                                padding: "4px 10px", fontSize: "0.7rem", fontWeight: 700,
                                                cursor: "pointer"
                                            }}
                                        >
                                            <Icon name="X" size={14} color="var(--text-secondary)" />
                                        </button>
                                    </>
                                ) : (
                                    /* Modo vista: nombre + contador + acciones */
                                    <>
                                        <Icon name="Tag" size={16} color="var(--text-accent)" />
                                        <span style={{ flex: 1, fontWeight: 600, fontSize: "0.8rem", color: "var(--text-primary)" }}>
                                            {esHija ? "↳ " : ""}{cat.nombre}
                                        </span>
                                        <span style={{
                                            fontSize: "0.62rem",
                                            fontWeight: 700,
                                            color: "var(--text-brand)",
                                            background: "var(--surface-page)",
                                            borderRadius: 8,
                                            padding: "2px 8px",
                                            whiteSpace: "nowrap"
                                        }}>
                                            {cat.total_productos} prod.
                                        </span>
                                        <button
                                            onClick={() => iniciarEditarCategoria(cat)}
                                            title={`Renombrar "${cat.nombre}"`}
                                            style={{
                                                background: "none", border: "none",
                                                cursor: "pointer", padding: 4,
                                                borderRadius: 6,
                                                display: "flex", alignItems: "center",
                                                opacity: 0.5, transition: "opacity 0.15s"
                                            }}
                                            onMouseEnter={e => { e.currentTarget.style.opacity = "1" }}
                                            onMouseLeave={e => { e.currentTarget.style.opacity = "0.5" }}
                                        >
                                            <Icon name="Pencil" size={14} color="var(--text-accent)" />
                                        </button>
                                        <button
                                            onClick={() => setConfirmEliminarCat(cat.nombre)}
                                            title={`Eliminar "${cat.nombre}"`}
                                            style={{
                                                background: "none", border: "none",
                                                cursor: "pointer", padding: 4,
                                                borderRadius: 6,
                                                display: "flex", alignItems: "center",
                                                opacity: 0.4, transition: "opacity 0.15s"
                                            }}
                                            onMouseEnter={e => { e.currentTarget.style.opacity = "1"; e.currentTarget.style.color = "#e74c3c" }}
                                            onMouseLeave={e => { e.currentTarget.style.opacity = "0.4"; e.currentTarget.style.color = "" }}
                                        >
                                            <Icon name="Trash2" size={14} color="#e74c3c" />
                                        </button>
                                    </>
                                )}
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
