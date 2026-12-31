// ==============================================================================
// src/components/personalizacion/SeccionPlantilla.tsx
// Sección "Plantilla": plantilla visual (grid clásico / menú carta) y tema de
// colores del catálogo público.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import SeccionHeader from "@/components/ui/SeccionHeader"
import { normalizarTema } from "@/lib/temas"
import type { Categoria } from "@/lib/api"
import type { PropsSeccionConfig } from "./tipos"

const TEMPLATES_OPTS = [
    { value: "grid-clasico", label: "Grid Clásico", icon: "LayoutGrid", desc: "Tarjetas con imagen, nombre y precio. Ideal para tiendas." },
    { value: "grid-card", label: "Grid Card", icon: "NotebookText", desc: "Cards agrupadas por categorías. Ideal para restaurantes." },
    { value: "menu", label: "Menú", icon: "BookOpen", desc: "Carta sin imágenes: secciones, descripción y precio." },
    { value: "menu-fotos", label: "Menú con fotos", icon: "Images", desc: "Carta índice con miniaturas 3:4 en los platillos que tienen foto." },
    { value: "editorial", label: "Editorial", icon: "Newspaper", desc: "Portada con titulares gigantes, mosaico editorial y guía de preparación." },
]

const TEMAS_OPTS = [
    { key: "default", label: "Steel Slate", colors: ["#3a7dbf", "#5e87a4"] },
    { key: "midnightSlate", label: "Midnight Slate", colors: ["#1f2321", "#1e6456"] },
    { key: "strawberry", label: "Strawberry Pink", colors: ["#f33376", "#fa30df"] },
    { key: "cozyYellow", label: "Cozy Yellow", colors: ["#FEED90", "#D5553F"] },
    { key: "botanical", label: "Botanic Green", colors: ["#24a85b", "#5ec967"] },
    { key: "cottonCandy", label: "Cotton Candy", colors: ["#f472b6", "#7dd3fc"] },
    { key: "blackGrill", label: "Black Grill", colors: ["#1b1b1b", "#3b3b3b"] },
    { key: "dorado-ladrillo", label: "Dorado sobre Ladrillo", colors: ["#0a0908", "#c9973f"] },
    { key: "coffe-brown", label: "Coffe brown", colors: ["#170e0a", "#ff7a4d"] },
]

interface Props extends PropsSeccionConfig {
    /** Categorías del tenant: el selector de sección marmoleada usa sus nombres */
    categoriasCatalogo?: Categoria[]
}

export function SeccionPlantilla({ catalogoConfig, setCatalogoConfig, autoguardar, renderGuardado, categoriasCatalogo = [] }: Props) {
    // El panel marmoleado solo existe en la plantilla Menú + tema Dorado sobre Ladrillo.
    // Se ofrece un selector de categoría (una sola) en vez de un campo libre para
    // evitar erratas que dejarían la sección sin destacar.
    const esMenuDorado = (catalogoConfig?.template === "menu" || catalogoConfig?.template === "menu-fotos") && normalizarTema(catalogoConfig?.tema) === "dorado-ladrillo"
    // Si la sección guardada ya no existe en la lista (p. ej. renombrada), se
    // conserva como opción visible para no perderla silenciosamente.
    const seccionActual = catalogoConfig?.seccion_destacada || ""
    const seccionEnLista = categoriasCatalogo.some(c => c.nombre === seccionActual)
    return (
        <>
            <SeccionHeader icono="LayoutTemplate" titulo="Plantilla" />

            {/* Selector de Template */}
            <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
                    <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>Plantilla Visual</span>
                    {renderGuardado("template")}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {TEMPLATES_OPTS.map(t => (
                        <button
                            key={t.value}
                            onClick={() => { setCatalogoConfig(prev => prev ? { ...prev, template: t.value } : null); autoguardar("template", { template: t.value }) }}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 14,
                                padding: "14px 16px",
                                borderRadius: 12,
                                border: `2px solid ${catalogoConfig?.template === t.value ? "var(--border-accent)" : "var(--border-default)"}`,
                                background: catalogoConfig?.template === t.value ? "var(--primary-soft)" : "var(--surface-sunken)",
                                cursor: "pointer",
                                textAlign: "left",
                                transition: "all 0.2s",
                                width: "100%",
                            }}
                        >
                            <Icon name={t.icon as any} size={24} color={catalogoConfig?.template === t.value ? "var(--text-accent)" : "var(--text-secondary)"} />
                            <div>
                                <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)" }}>{t.label}</span>
                                <p style={{ margin: "2px 0 0", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 500 }}>{t.desc}</p>
                            </div>
                            {catalogoConfig?.template === t.value && (
                                <div style={{ marginLeft: "auto" }}>
                                    <Icon name="CircleCheck" size={20} color="var(--text-accent)" />
                                </div>
                            )}
                        </button>
                    ))}
                </div>
            </div>

            {/* ── Sección destacada con panel marmoleado (mig 100) ── */}
            {esMenuDorado && (
                <div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
                        <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>
                            Sección con panel marmoleado
                        </span>
                        {renderGuardado("seccion_destacada")}
                    </div>
                    <p style={{ fontSize: "0.72rem", color: "var(--text-secondary)", margin: "0 0 10px", fontWeight: 500 }}>
                        Elige la categoría que se dibuja dentro del bloque de mármol (ideal para bebidas o coctelería).
                    </p>
                    <select
                        value={seccionActual}
                        onChange={e => {
                            const valor = e.target.value
                            setCatalogoConfig(prev => prev ? { ...prev, seccion_destacada: valor } : null)
                            autoguardar("seccion_destacada", { seccion_destacada: valor })
                        }}
                        style={{
                            width: "100%", padding: "12px 14px", borderRadius: 12,
                            border: "2px solid var(--border-default)",
                            background: "var(--surface-sunken)", color: "var(--text-primary)",
                            fontSize: "0.85rem", fontWeight: 600, cursor: "pointer",
                        }}
                    >
                        <option value="">Ninguna</option>
                        {categoriasCatalogo.map(c => (
                            <option key={c.id} value={c.nombre}>{c.nombre}</option>
                        ))}
                        {seccionActual && !seccionEnLista && (
                            <option value={seccionActual}>{seccionActual} (no está en la lista)</option>
                        )}
                    </select>
                </div>
            )}

            {/* Paleta del catálogo (no confundir con el tema del gestor en Apariencia) */}
            <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
                    <h2 className="ajustes-seccion-titulo">Paleta del catálogo</h2>
                    {renderGuardado("tema")}
                </div>
                <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                    {TEMAS_OPTS.map(t => (
                        <button
                            key={t.key}
                            onClick={() => { setCatalogoConfig(prev => prev ? { ...prev, tema: t.key } : null); autoguardar("tema", { tema: t.key }) }}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                padding: "8px 14px",
                                borderRadius: 10,
                                border: `2px solid ${normalizarTema(catalogoConfig?.tema) === t.key ? "var(--border-accent)" : "transparent"}`,
                                background: "var(--surface-sunken)",
                                cursor: "pointer",
                                transition: "all 0.15s",
                            }}
                        >
                            <div style={{
                                width: 22, height: 22,
                                borderRadius: "50%",
                                background: `linear-gradient(135deg, ${t.colors[0]}, ${t.colors[1]})`,
                                border: "2px solid rgba(255,255,255,0.5)",
                                flexShrink: 0,
                            }} />
                            <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-primary)" }}>{t.label}</span>
                        </button>
                    ))}
                </div>
            </div>
        </>
    )
}
