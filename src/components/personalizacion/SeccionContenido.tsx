// ==============================================================================
// src/components/personalizacion/SeccionContenido.tsx
// Sección "Contenido": título, subtítulo y barra de anuncios (guardado con
// debounce por ser textos).
// ==============================================================================

import SeccionHeader from "@/components/ui/SeccionHeader"
import { useNombreCatalogo } from "@/hooks/useNombreCatalogo"
import type { PropsSeccionConfig } from "./tipos"

export function SeccionContenido({ catalogoConfig, setCatalogoConfig, autoguardarDebounce, renderGuardado }: PropsSeccionConfig) {
    const { Nombre, nombreMin } = useNombreCatalogo()
    // La frase de portada la leen Editorial, Vitrina y Comic (estas dos últimas
    // ya la usaban en su hero; antes solo se podía editar en Editorial).
    const templateActual = catalogoConfig?.template === "bazar" ? "comic" : (catalogoConfig?.template || "")
    const usaFrasePortada = ["editorial", "vitrina", "comic"].includes(templateActual)
    return (
        <>
            <SeccionHeader icono="FileText" titulo="Contenido" />
            {/* Título */}
            <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                    <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>Título del {Nombre}</span>
                    {renderGuardado("titulo")}
                </div>
                <input
                    className="input-primary"
                    placeholder="Ej: Nuestros productos"
                    value={catalogoConfig?.titulo || ""}
                    onChange={e => { setCatalogoConfig(prev => prev ? { ...prev, titulo: e.target.value } : null); autoguardarDebounce("titulo", () => ({ titulo: e.target.value })) }}
                    maxLength={60}
                    style={{ fontSize: "0.85rem" }}
                />
            </div>

            {/* Subtítulo */}
            <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                    <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>Subtítulo</span>
                    {renderGuardado("subtitulo")}
                </div>
                <input
                    className="input-primary"
                    placeholder="Ej: Los mejores productos de la región"
                    value={catalogoConfig?.subtitulo || ""}
                    onChange={e => { setCatalogoConfig(prev => prev ? { ...prev, subtitulo: e.target.value } : null); autoguardarDebounce("subtitulo", () => ({ subtitulo: e.target.value })) }}
                    maxLength={120}
                    style={{ fontSize: "0.85rem" }}
                />
            </div>

            {/* Frase de portada (mig 115): Editorial, Vitrina y Comic */}
            {usaFrasePortada && (
                <div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                        <label
                            htmlFor="catalogo-frase-hero"
                            style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}
                        >
                            Frase de portada
                        </label>
                        {renderGuardado("frase_hero")}
                    </div>
                    <input
                        id="catalogo-frase-hero"
                        name="frase_hero"
                        className="input-primary"
                        placeholder="Ej: Café con altura."
                        value={catalogoConfig?.frase_hero || ""}
                        onChange={e => {
                            setCatalogoConfig(prev => prev ? { ...prev, frase_hero: e.target.value } : null)
                            autoguardarDebounce("frase_hero", () => ({ frase_hero: e.target.value }))
                        }}
                        maxLength={100}
                        aria-describedby="catalogo-frase-hero-ayuda"
                        style={{ fontSize: "0.85rem" }}
                    />
                    <p id="catalogo-frase-hero-ayuda" style={{ margin: "4px 0 0", fontSize: "0.68rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                        Titular de la portada; la última palabra recibe el acento de la plantilla. Vacío = usa el título del {nombreMin}.
                    </p>
                </div>
            )}

            {/* ── Barra de anuncios ── */}
            <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                    <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>Barra de anuncios</span>
                    {renderGuardado("anuncio_texto")}
                </div>
                <input
                    className="input-primary"
                    placeholder="Ej: 🚚 Envíos gratis desde $500"
                    value={catalogoConfig?.anuncio_texto || ""}
                    onChange={e => { setCatalogoConfig(prev => prev ? { ...prev, anuncio_texto: e.target.value } : null); autoguardarDebounce("anuncio_texto", () => ({ anuncio_texto: e.target.value })) }}
                    maxLength={120}
                    style={{ fontSize: "0.85rem" }}
                />
                <p style={{ margin: "4px 0 0", fontSize: "0.68rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                    Franja que aparece arriba del {nombreMin}. Vacío = oculta.
                </p>
            </div>

            {/* ── Mensaje de cierre (migración 101) ── */}
            <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                    <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase" }}>Mensaje de cierre</span>
                    {renderGuardado("mensaje_cierre")}
                </div>
                <input
                    className="input-primary"
                    placeholder="Ej: GRACIAS POR TU VISITA"
                    value={catalogoConfig?.mensaje_cierre || ""}
                    onChange={e => { setCatalogoConfig(prev => prev ? { ...prev, mensaje_cierre: e.target.value } : null); autoguardarDebounce("mensaje_cierre", () => ({ mensaje_cierre: e.target.value })) }}
                    maxLength={160}
                    style={{ fontSize: "0.85rem" }}
                />
                <p style={{ margin: "4px 0 0", fontSize: "0.68rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                    Texto grande al final del {nombreMin} en la plantilla Menú. Vacío = no se muestra.
                </p>
            </div>
        </>
    )
}
