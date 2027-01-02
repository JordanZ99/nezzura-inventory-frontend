// ==============================================================================
// src/components/personalizacion/SeccionPlantilla.tsx
// Sección "Plantilla": dirección visual del catálogo público (repertorio
// curado), diseños a medida bloqueados y paleta de colores del catálogo.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import SeccionHeader from "@/components/ui/SeccionHeader"
import { SeccionTipografia } from "./SeccionTipografia"
import { normalizarTema } from "@/lib/temas"
import type { Categoria } from "@/lib/api"
import type { PropsSeccionConfig } from "./tipos"

const TEMPLATES_OPTS = [
    {
        value: "editorial",
        label: "Editorial",
        icon: "Newspaper",
        desc: "Portada con titulares, historia del negocio y guía. Para marcas con carácter.",
    },
    {
        value: "vitrina",
        label: "Vitrina",
        icon: "Store",
        desc: "Escaparate de fotos grandes y tipografía fina. Para tiendas y colecciones cuidadas.",
    },
    {
        value: "carta",
        label: "Carta",
        icon: "BookOpen",
        desc: "Menú impreso a pantalla completa, con o sin fotos en los platillos. Para restaurantes.",
    },
    {
        value: "comic",
        label: "Comic",
        icon: "Palette",
        desc: "Colorida, divertida y con stickers. Para regalos, coleccionables y marcas jóvenes.",
    },
]

// Plantillas anteriores: siguen renderizando para los tenants que las tienen
// guardadas, pero dejan de ofrecerse a catálogos nuevos.
const TEMPLATES_LEGADO: Record<string, { label: string; desc: string }> = {
    "grid-clasico": { label: "Grid Clásico (anterior)", desc: "Tu catálogo actual sigue funcionando. Puedes conservarlo o pasar a una plantilla nueva." },
    "grid-card": { label: "Grid Card (anterior)", desc: "Diseño anterior; se conserva mientras lo tengas activo." },
    "menu": { label: "Menú (anterior)", desc: "Carta anterior sin miniaturas." },
    "menu-fotos": { label: "Menú con fotos (anterior)", desc: "Carta anterior con miniaturas." },
}

const PERSONALIZADOS_NOMBRES: Record<string, string> = {
    "santa-fe": "Santa Fe · Carta dorada",
    "menu-pdf": "Menú PDF",
}

const TEMAS_OPTS = [
    { key: "default", label: "Steel Slate", colors: ["#3a7dbf", "#5e87a4"] },
    { key: "midnightSlate", label: "Midnight Slate", colors: ["#1f2321", "#1e6456"] },
    { key: "strawberry", label: "Strawberry Pink", colors: ["#f33376", "#fa30df"] },
    { key: "cozyYellow", label: "Cozy Yellow", colors: ["#FEED90", "#D5553F"] },
    { key: "botanical", label: "Botanic Green", colors: ["#24a85b", "#5ec967"] },
    { key: "cottonCandy", label: "Cotton Candy", colors: ["#f472b6", "#7dd3fc"] },
    { key: "golden-grill", label: "Golden Grill", colors: ["#0a0908", "#c9973f"] },
    { key: "coffe-brown", label: "Coffe brown", colors: ["#170e0a", "#ff7a4d"] },
]

/** Mini maqueta de cada dirección visual (se dibuja con el mismo tamaño en todas
 *  para que el selector se lea como una galería y no como una lista técnica). */
function MiniPreview({ tipo }: { tipo: string }) {
    return (
        <svg width="76" height="56" viewBox="0 0 76 56" aria-hidden="true" style={{ flexShrink: 0, borderRadius: 8, display: "block" }}>
            {tipo === "editorial" && (
                <>
                    <rect width="76" height="56" fill="#170e0e" />
                    <rect x="44" y="8" width="26" height="32" fill="#efe8dc" />
                    <rect x="47" y="12" width="10" height="10" fill="#d9cdbd" />
                    <rect x="6" y="8" width="32" height="4" fill="#efe8dc" />
                    <rect x="6" y="16" width="30" height="9" fill="#efe8dc" />
                    <rect x="6" y="27" width="22" height="9" fill="#ff7a4d" />
                    <rect x="6" y="42" width="18" height="5" rx="2.5" fill="#ff7a4d" />
                    <rect x="44" y="44" width="26" height="2" fill="#efe8dc" opacity="0.35" />
                </>
            )}
            {tipo === "vitrina" && (
                <>
                    <rect width="76" height="56" fill="#f6f1e7" />
                    <rect x="40" y="7" width="30" height="34" fill="#2d2a26" />
                    <rect x="44" y="11" width="22" height="26" fill="#b9ad98" />
                    <rect x="6" y="10" width="30" height="7" fill="#2d2a26" />
                    <rect x="6" y="20" width="26" height="7" fill="#8d8273" />
                    <rect x="6" y="31" width="20" height="2" fill="#2d2a26" />
                    <rect x="6" y="37" width="26" height="12" fill="#e6ddcd" />
                    <rect x="40" y="45" width="30" height="3" fill="#2d2a26" opacity="0.6" />
                    <rect x="6" y="52" width="12" height="2" fill="#2d2a26" opacity="0.35" />
                </>
            )}
            {tipo === "carta" && (
                <>
                    <rect width="76" height="56" fill="#f4eee1" />
                    <rect x="30" y="5" width="16" height="16" rx="8" fill="none" stroke="#8a2e1e" strokeWidth="1.4" />
                    <rect x="35" y="12" width="6" height="2" fill="#8a2e1e" />
                    <rect x="22" y="25" width="32" height="3" fill="#211a14" />
                    {[31, 37, 43, 49].map((y, i) => (
                        <g key={y}>
                            <rect x="10" y={y} width={i % 2 ? 22 : 28} height="1.6" fill="#211a14" opacity="0.75" />
                            <rect x="42" y={y} width="24" height="1.6" fill="#211a14" opacity="0.35" />
                            <rect x="57" y={y} width="9" height="1.6" fill="#8a2e1e" opacity="0.8" />
                        </g>
                    ))}
                </>
            )}
            {tipo === "comic" && (
                <>
                    <rect width="76" height="56" fill="#ffe58a" />
                    <rect x="5" y="16" width="30" height="33" rx="4" fill="#ff7a4d" stroke="#1d1710" strokeWidth="2" />
                    <circle cx="20" cy="29" r="7" fill="#fff7e0" stroke="#1d1710" strokeWidth="1.6" />
                    <rect x="11" y="40" width="18" height="3" fill="#1d1710" />
                    <g transform="rotate(6 54 31)">
                        <rect x="40" y="15" width="30" height="33" rx="4" fill="#fff7e0" stroke="#1d1710" strokeWidth="2" />
                        <rect x="45" y="20" width="20" height="16" rx="2" fill="#8fd3c7" stroke="#1d1710" strokeWidth="1.4" />
                        <rect x="45" y="40" width="14" height="3" fill="#1d1710" />
                    </g>
                    <rect x="58" y="6" width="13" height="7" rx="3.5" fill="#1d1710" transform="rotate(-10 64 9)" />
                    <rect x="4" y="7" width="16" height="5" rx="2.5" fill="#1d1710" />
                </>
            )}
            {tipo === "legado" && (
                <>
                    <rect width="76" height="56" fill="#e9ecef" />
                    <rect x="6" y="8" width="18" height="16" rx="3" fill="#c5ccd3" />
                    <rect x="29" y="8" width="18" height="16" rx="3" fill="#c5ccd3" />
                    <rect x="52" y="8" width="18" height="16" rx="3" fill="#c5ccd3" />
                    <rect x="6" y="34" width="18" height="16" rx="3" fill="#d5dbe0" />
                    <rect x="29" y="34" width="18" height="16" rx="3" fill="#d5dbe0" />
                    <rect x="52" y="34" width="18" height="16" rx="3" fill="#d5dbe0" />
                </>
            )}
        </svg>
    )
}

interface Props extends PropsSeccionConfig {
    /** Categorías del tenant: el selector de sección marmoleada usa sus nombres */
    categoriasCatalogo?: Categoria[]
}

const tarjetaBase: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 14,
    padding: "12px 14px",
    borderRadius: 12,
    textAlign: "left",
    width: "100%",
}

export function SeccionPlantilla({ catalogoConfig, setCatalogoConfig, autoguardar, autoguardarDebounce, campoGuardando, renderGuardado, categoriasCatalogo = [] }: Props) {
    // 'bazar' es el nombre previo de Comic (mig 119): se muestra como Comic.
    const templateActual = catalogoConfig?.template === "bazar"
        ? "comic"
        : (catalogoConfig?.template || "grid-clasico")
    const esPersonalizado = templateActual === "personalizado"
    const personalizadoId = catalogoConfig?.personalizado_id || "menu-pdf"
    const nombrePersonalizado = PERSONALIZADOS_NOMBRES[personalizadoId] || personalizadoId
    const legadoActual = TEMPLATES_LEGADO[templateActual]
    // El panel marmoleado es exclusivo de la capa personalizada de Santa Fe.
    const esSantaFe = esPersonalizado && personalizadoId === "santa-fe"
    const seccionActual = catalogoConfig?.seccion_destacada || ""
    const seccionEnLista = categoriasCatalogo.some(c => c.nombre === seccionActual)

    const elegirTemplate = (value: string) => {
        setCatalogoConfig(prev => prev ? { ...prev, template: value } : null)
        autoguardar("template", { template: value })
    }

    return (
        <>
            <SeccionHeader icono="LayoutTemplate" titulo="Plantilla" />

            {/* Selector de plantilla (repertorio curado) o diseño a medida */}
            {esPersonalizado ? (
                <div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
                        <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>Diseño a medida</span>
                    </div>
                    <div style={{ ...tarjetaBase, border: "2px solid var(--border-accent)", background: "var(--primary-soft)" }}>
                        <MiniPreview tipo="editorial" />
                        <div style={{ minWidth: 0 }}>
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)" }}>
                                <Icon name="Lock" size={13} color="var(--text-accent)" /> {nombrePersonalizado}
                            </span>
                            <p style={{ margin: "2px 0 0", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                                Diseño administrado por Nezzura. Puedes editar contenido, categorías, idiomas y canasta; para cambiar la dirección visual escríbenos.
                            </p>
                        </div>
                    </div>
                </div>
            ) : (
                <div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
                        <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>Dirección visual</span>
                        {renderGuardado("template")}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {legadoActual && (
                            <div
                                aria-current="true"
                                style={{
                                    ...tarjetaBase,
                                    border: "2px solid var(--border-accent)",
                                    background: "var(--primary-soft)",
                                }}
                            >
                                <MiniPreview tipo="legado" />
                                <div style={{ minWidth: 0 }}>
                                    <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)" }}>{legadoActual.label}</span>
                                    <p style={{ margin: "2px 0 0", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 500 }}>{legadoActual.desc}</p>
                                </div>
                                <div style={{ marginLeft: "auto" }}>
                                    <Icon name="CircleCheck" size={20} color="var(--text-accent)" />
                                </div>
                            </div>
                        )}
                        {TEMPLATES_OPTS.map(t => {
                            const activo = templateActual === t.value
                            return (
                                <button
                                    key={t.value}
                                    type="button"
                                    onClick={() => elegirTemplate(t.value)}
                                    aria-pressed={activo}
                                    style={{
                                        ...tarjetaBase,
                                        border: `2px solid ${activo ? "var(--border-accent)" : "var(--border-default)"}`,
                                        background: activo ? "var(--primary-soft)" : "var(--surface-sunken)",
                                        cursor: "pointer",
                                        transition: "all 0.2s",
                                    }}
                                >
                                    <MiniPreview tipo={t.value} />
                                    <div style={{ minWidth: 0 }}>
                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)" }}>
                                            <Icon name={t.icon as any} size={15} color={activo ? "var(--text-accent)" : "var(--text-secondary)"} /> {t.label}
                                        </span>
                                        <p style={{ margin: "2px 0 0", fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: 500 }}>{t.desc}</p>
                                    </div>
                                    {activo && (
                                        <div style={{ marginLeft: "auto" }}>
                                            <Icon name="CircleCheck" size={20} color="var(--text-accent)" />
                                        </div>
                                    )}
                                </button>
                            )
                        })}
                    </div>
                </div>
            )}

            {/* ── Sección destacada con panel marmoleado (personalizado Santa Fe) ── */}
            {esSantaFe && (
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

            {/* Tipografía: en Plantilla porque forma parte de la dirección visual
                (pares por plantilla/presets en full-page; fuente display legada). */}
            <SeccionTipografia
                catalogoConfig={catalogoConfig}
                setCatalogoConfig={setCatalogoConfig}
                autoguardar={autoguardar}
                autoguardarDebounce={autoguardarDebounce}
                campoGuardando={campoGuardando}
                renderGuardado={renderGuardado}
            />
        </>
    )
}
