"use client"
// ==============================================================================
// src/components/personalizacion/SeccionEditorial.tsx
// Configuración específica de la plantilla Editorial (migración 115):
// título de la sección de productos y test de recomendación editable.
// Solo se muestra en Diseño del catálogo cuando template === "editorial".
// ==============================================================================

import { useId } from "react"
import Icon from "@/components/ui/Icon"
import SeccionHeader from "@/components/ui/SeccionHeader"
import Switch from "@/components/ui/Switch"
import {
    EDITORIAL_GUIA_DEFAULTS,
    EDITORIAL_GUIA_OPCIONES_DEFAULT,
    EDITORIAL_GUIA_RESULTADOS_DEFAULT,
} from "@/lib/editorial-defaults"
import { BannerUploader } from "./BannerUploader"
import type { TargetBanner } from "@/hooks/useBanners"
import type { EditorialGuia, EditorialGuiaOpcion, EditorialSobre } from "@/types"
import type { PropsSeccionConfig } from "./tipos"

/** Props de subida de imagen que aporta useBanners (diseno/page.tsx). */
interface PropsSeccionEditorial extends PropsSeccionConfig {
    sobreInputRef?: React.RefObject<HTMLInputElement>
    subiendoSobre?: boolean
    handleBannerFile?: (e: React.ChangeEvent<HTMLInputElement>, target: TargetBanner) => void
    quitarBanner?: (target: TargetBanner) => void
}

interface GuiaEditable {
    mostrar: boolean
    nav: string
    titulo: string
    etiqueta: string
    resultados: string[]
    opciones: EditorialGuiaOpcion[]
}

function guiaEditable(catalogoConfig: PropsSeccionConfig["catalogoConfig"]): GuiaEditable {
    const guardada = catalogoConfig?.editorial_guia
    return {
        mostrar: guardada?.mostrar !== false,
        nav: guardada?.nav ?? EDITORIAL_GUIA_DEFAULTS.nav,
        titulo: guardada?.titulo ?? EDITORIAL_GUIA_DEFAULTS.titulo,
        etiqueta: guardada?.etiqueta ?? EDITORIAL_GUIA_DEFAULTS.etiqueta,
        resultados: Array.isArray(guardada?.resultados)
            ? [...guardada.resultados]
            : [...EDITORIAL_GUIA_RESULTADOS_DEFAULT],
        opciones: Array.isArray(guardada?.opciones)
            ? guardada.opciones.map(op => ({ ...op }))
            : EDITORIAL_GUIA_OPCIONES_DEFAULT.map(op => ({ ...op })),
    }
}

function sobreEditable(catalogoConfig: PropsSeccionConfig["catalogoConfig"]): EditorialSobre {
    const guardada = catalogoConfig?.editorial_sobre
    return {
        mostrar: guardada?.mostrar !== false,
        titulo: guardada?.titulo ?? "",
        texto: guardada?.texto ?? "",
        imagen: guardada?.imagen ?? "",
    }
}

const etiquetaCampo: React.CSSProperties = {
    display: "block",
    marginBottom: 6,
    fontSize: "0.7rem",
    fontWeight: 700,
    color: "var(--text-secondary)",
    textTransform: "uppercase",
}

const ayudaCampo: React.CSSProperties = {
    margin: "4px 0 0",
    fontSize: "0.68rem",
    color: "var(--text-secondary)",
    fontWeight: 500,
    lineHeight: 1.45,
}

const botonSecundario: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 38,
    padding: "8px 12px",
    borderRadius: 10,
    border: "1px solid var(--border-default)",
    background: "var(--surface-sunken)",
    color: "var(--text-primary)",
    fontSize: "0.76rem",
    fontWeight: 700,
    cursor: "pointer",
}

export function SeccionEditorial({
    catalogoConfig,
    setCatalogoConfig,
    autoguardar,
    autoguardarDebounce,
    renderGuardado,
    sobreInputRef,
    subiendoSobre,
    handleBannerFile,
    quitarBanner,
}: PropsSeccionEditorial) {
    const idBase = useId()
    if (catalogoConfig?.template !== "editorial") return null

    const guia = guiaEditable(catalogoConfig)
    const sobre = sobreEditable(catalogoConfig)

    const guardarSobre = (siguiente: EditorialSobre, debounce = false) => {
        setCatalogoConfig(prev => prev ? { ...prev, editorial_sobre: siguiente } : prev)
        // Igual que la guía: mientras se escribe se manda con debounce; los
        // toggles y acciones puntuales guardan al instante.
        if (debounce) {
            autoguardarDebounce("editorial_sobre", () => ({ editorial_sobre: siguiente }))
        } else {
            autoguardar("editorial_sobre", { editorial_sobre: siguiente })
        }
    }

    const guardarGuia = (siguiente: EditorialGuia, debounce = false) => {
        setCatalogoConfig(prev => prev ? { ...prev, editorial_guia: siguiente } : prev)
        // Mientras el usuario vacía un campo para reescribirlo no mandamos
        // estados intermedios inválidos al backend (nombres/resultados vacíos).
        const valida = (siguiente.resultados ?? []).every(r => r.trim().length > 0) &&
            (siguiente.opciones ?? []).every(op => op.nombre.trim().length > 0)
        if (!valida) return
        if (debounce) {
            autoguardarDebounce("editorial_guia", () => ({ editorial_guia: siguiente }))
        } else {
            autoguardar("editorial_guia", { editorial_guia: siguiente })
        }
    }

    const cambiarOpcion = (indice: number, cambios: Partial<EditorialGuiaOpcion>, debounce = false) => {
        const opciones = guia.opciones.map((op, i) => i === indice ? { ...op, ...cambios } : op)
        guardarGuia({ ...guia, opciones }, debounce)
    }

    const cambiarResultado = (indice: number, valor: string) => {
        const anterior = guia.resultados[indice]
        const resultados = guia.resultados.map((r, i) => i === indice ? valor : r)
        const opciones = guia.opciones.map(op => op.resultado === anterior ? { ...op, resultado: valor } : op)
        guardarGuia({ ...guia, resultados, opciones }, true)
    }

    const agregarResultado = () => {
        if (guia.resultados.length >= 8) return
        const base = "NIVEL"
        let nombre = base
        let n = 2
        while (guia.resultados.includes(nombre)) {
            nombre = `${base} ${n}`
            n += 1
        }
        guardarGuia({ ...guia, resultados: [...guia.resultados, nombre] })
    }

    const quitarResultado = (indice: number) => {
        const quitado = guia.resultados[indice]
        const resultados = guia.resultados.filter((_, i) => i !== indice)
        const reemplazo = resultados[0] || ""
        const opciones = guia.opciones.map(op => op.resultado === quitado ? { ...op, resultado: reemplazo } : op)
        guardarGuia({ ...guia, resultados, opciones })
    }

    const agregarOpcion = () => {
        if (guia.opciones.length >= 12) return
        const nombre = `Opción ${guia.opciones.length + 1}`
        guardarGuia({
            ...guia,
            opciones: [...guia.opciones, { nombre, resultado: guia.resultados[0] || "", descripcion: "" }],
        })
    }

    const quitarOpcion = (indice: number) => {
        guardarGuia({ ...guia, opciones: guia.opciones.filter((_, i) => i !== indice) })
    }

    return (
        <>
            <SeccionHeader icono="Newspaper" titulo="Plantilla Editorial" />
            <p className="ajustes-ayuda" style={{ margin: "0 0 4px" }}>
                Ajustes propios de la plantilla Editorial. La frase del hero se edita en Contenido → Frase de portada.
            </p>

            {/* Título de la sección de productos */}
            <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <label htmlFor={`${idBase}-titulo-catalogo`} style={etiquetaCampo}>
                        Título de la sección de productos
                    </label>
                    {renderGuardado("editorial_titulo_catalogo")}
                </div>
                <input
                    id={`${idBase}-titulo-catalogo`}
                    name="editorial_titulo_catalogo"
                    className="input-primary"
                    placeholder="Ej: La cosecha"
                    value={catalogoConfig.editorial_titulo_catalogo || ""}
                    onChange={e => {
                        const valor = e.target.value
                        setCatalogoConfig(prev => prev ? { ...prev, editorial_titulo_catalogo: valor } : null)
                        autoguardarDebounce("editorial_titulo_catalogo", () => ({ editorial_titulo_catalogo: valor }))
                    }}
                    maxLength={60}
                    aria-describedby={`${idBase}-titulo-catalogo-ayuda`}
                    style={{ fontSize: "0.85rem" }}
                />
                <p id={`${idBase}-titulo-catalogo-ayuda`} style={ayudaCampo}>
                    Vacío = usa “Catálogo” (o “Menú” en restaurantes). En la demo se conserva “La cosecha”.
                </p>
            </div>

            <fieldset style={{ border: "none", padding: 0, margin: "6px 0 0", display: "flex", flexDirection: "column", gap: 14 }}>
                <legend style={{ padding: 0, margin: 0, width: "100%" }}>
                    <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--text-primary)" }}>Test de recomendación</span>
                        {renderGuardado("editorial_guia")}
                    </span>
                </legend>

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
                    <div style={{ minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "var(--text-primary)" }}>
                            Mostrar test de recomendación
                        </span>
                        <p style={ayudaCampo}>
                            Apagado: la sección y su enlace en la navegación no aparecen en el catálogo.
                        </p>
                    </div>
                    <Switch
                        checked={guia.mostrar}
                        onChange={() => guardarGuia({ ...guia, mostrar: !guia.mostrar })}
                        ariaLabel="Mostrar test de recomendación"
                    />
                </div>

                {guia.mostrar && (
                    <>
                        <div>
                            <label htmlFor={`${idBase}-guia-nav`} style={etiquetaCampo}>Enlace en la navegación</label>
                            <input
                                id={`${idBase}-guia-nav`}
                                name="editorial_guia_nav"
                                className="input-primary"
                                placeholder={EDITORIAL_GUIA_DEFAULTS.nav}
                                value={guia.nav}
                                onChange={e => guardarGuia({ ...guia, nav: e.target.value }, true)}
                                maxLength={40}
                                style={{ fontSize: "0.85rem" }}
                            />
                            <p style={ayudaCampo}>Texto del enlace del menú superior. Vacío = “Tu molienda”.</p>
                        </div>

                        <div>
                            <label htmlFor={`${idBase}-guia-titulo`} style={etiquetaCampo}>Título de la sección</label>
                            <input
                                id={`${idBase}-guia-titulo`}
                                name="editorial_guia_titulo"
                                className="input-primary"
                                placeholder={EDITORIAL_GUIA_DEFAULTS.titulo}
                                value={guia.titulo}
                                onChange={e => guardarGuia({ ...guia, titulo: e.target.value }, true)}
                                maxLength={80}
                                style={{ fontSize: "0.85rem" }}
                            />
                            <p style={ayudaCampo}>Encabezado grande del test. Vacío = “¿Cómo lo preparas?”.</p>
                        </div>

                        <div>
                            <label htmlFor={`${idBase}-guia-etiqueta`} style={etiquetaCampo}>Etiqueta del resultado</label>
                            <input
                                id={`${idBase}-guia-etiqueta`}
                                name="editorial_guia_etiqueta"
                                className="input-primary"
                                placeholder={EDITORIAL_GUIA_DEFAULTS.etiqueta}
                                value={guia.etiqueta}
                                onChange={e => guardarGuia({ ...guia, etiqueta: e.target.value }, true)}
                                maxLength={60}
                                style={{ fontSize: "0.85rem" }}
                            />
                            <p style={ayudaCampo}>Texto pequeño sobre los resultados. Vacío = “Molienda recomendada”.</p>
                        </div>

                        {/* Resultados / niveles */}
                        <div>
                            <span style={etiquetaCampo}>Resultados o niveles</span>
                            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                {guia.resultados.map((resultado, i) => (
                                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                        <label htmlFor={`${idBase}-resultado-${i}`} className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}>
                                            Resultado {i + 1}
                                        </label>
                                        <input
                                            id={`${idBase}-resultado-${i}`}
                                            name={`editorial_resultado_${i}`}
                                            className="input-primary"
                                            placeholder="Ej: MEDIA"
                                            value={resultado}
                                            onChange={e => cambiarResultado(i, e.target.value)}
                                            maxLength={30}
                                            style={{ fontSize: "0.85rem", flex: 1 }}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => quitarResultado(i)}
                                            aria-label={`Quitar resultado ${resultado || i + 1}`}
                                            title="Quitar resultado"
                                            style={{ ...botonSecundario, width: 38, padding: 0, flexShrink: 0 }}
                                        >
                                            <Icon name="X" size={16} color="var(--text-secondary)" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <button
                                type="button"
                                onClick={agregarResultado}
                                disabled={guia.resultados.length >= 8}
                                style={{ ...botonSecundario, marginTop: 8, opacity: guia.resultados.length >= 8 ? 0.5 : 1 }}
                            >
                                <Icon name="Plus" size={15} /> Agregar resultado
                            </button>
                            <p style={ayudaCampo}>Ej: MEDIA, FINA, GRUESA. Cada opción ilumina el resultado que le corresponda.</p>
                        </div>

                        {/* Opciones del test */}
                        <div>
                            <span style={etiquetaCampo}>Opciones del test</span>
                            {guia.opciones.length === 0 && (
                                <p style={{ ...ayudaCampo, marginTop: 0, marginBottom: 8 }}>
                                    Sin opciones el test no se muestra en el catálogo.
                                </p>
                            )}
                            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                {guia.opciones.map((opcion, i) => {
                                    const idNombre = `${idBase}-opcion-${i}-nombre`
                                    const idResultado = `${idBase}-opcion-${i}-resultado`
                                    const idDescripcion = `${idBase}-opcion-${i}-descripcion`
                                    const resultadoActual = opcion.resultado || ""
                                    const resultadoEnLista = guia.resultados.includes(resultadoActual)
                                    return (
                                        <div
                                            key={i}
                                            style={{
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: 10,
                                                padding: 12,
                                                borderRadius: 12,
                                                border: "1px solid var(--border-default)",
                                                background: "var(--surface-sunken)",
                                            }}
                                        >
                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                                                <span style={{ fontSize: "0.72rem", fontWeight: 800, color: "var(--text-secondary)", textTransform: "uppercase" }}>
                                                    Opción {i + 1}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => quitarOpcion(i)}
                                                    aria-label={`Quitar opción ${opcion.nombre || i + 1}`}
                                                    title="Quitar opción"
                                                    style={{ ...botonSecundario, width: 34, minHeight: 34, padding: 0 }}
                                                >
                                                    <Icon name="Trash2" size={15} color="var(--text-secondary)" />
                                                </button>
                                            </div>

                                            <div>
                                                <label htmlFor={idNombre} style={etiquetaCampo}>Nombre de la opción</label>
                                                <input
                                                    id={idNombre}
                                                    name={`editorial_opcion_${i}_nombre`}
                                                    className="input-primary"
                                                    placeholder="Ej: V60"
                                                    value={opcion.nombre}
                                                    onChange={e => cambiarOpcion(i, { nombre: e.target.value }, true)}
                                                    maxLength={80}
                                                    style={{ fontSize: "0.85rem" }}
                                                />
                                            </div>

                                            <div>
                                                <label htmlFor={idResultado} style={etiquetaCampo}>Resultado que ilumina</label>
                                                <select
                                                    id={idResultado}
                                                    name={`editorial_opcion_${i}_resultado`}
                                                    className="input-primary"
                                                    value={resultadoActual}
                                                    onChange={e => cambiarOpcion(i, { resultado: e.target.value })}
                                                    disabled={guia.resultados.length === 0}
                                                    style={{ fontSize: "0.85rem" }}
                                                >
                                                    {!resultadoEnLista && (
                                                        <option value={resultadoActual}>{resultadoActual || "Sin resultado"}</option>
                                                    )}
                                                    {guia.resultados.map((r, j) => (
                                                        <option key={`${r}-${j}`} value={r}>{r}</option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label htmlFor={idDescripcion} style={etiquetaCampo}>Descripción</label>
                                                <textarea
                                                    id={idDescripcion}
                                                    name={`editorial_opcion_${i}_descripcion`}
                                                    className="input-primary"
                                                    placeholder="Ej: Como arena: deja pasar el agua a un ritmo parejo."
                                                    value={opcion.descripcion}
                                                    onChange={e => cambiarOpcion(i, { descripcion: e.target.value }, true)}
                                                    maxLength={300}
                                                    rows={2}
                                                    style={{ fontSize: "0.85rem", resize: "vertical", minHeight: 64 }}
                                                />
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                            <button
                                type="button"
                                onClick={agregarOpcion}
                                disabled={guia.opciones.length >= 12}
                                style={{ ...botonSecundario, marginTop: 10, opacity: guia.opciones.length >= 12 ? 0.5 : 1 }}
                            >
                                <Icon name="Plus" size={15} /> Agregar opción
                            </button>
                        </div>
                    </>
                )}
            </fieldset>

            {/* ── "Sobre el negocio" (migración 117): banda editorial con imagen ── */}
            <fieldset style={{ border: "none", padding: 0, margin: "10px 0 0", display: "flex", flexDirection: "column", gap: 14 }}>
                <legend style={{ padding: 0, margin: 0, width: "100%" }}>
                    <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--text-primary)" }}>Sobre el negocio</span>
                        {renderGuardado("editorial_sobre")}
                    </span>
                </legend>

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
                    <div style={{ minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: "0.8rem", fontWeight: 700, color: "var(--text-primary)" }}>
                            Mostrar sección
                        </span>
                        <p style={ayudaCampo}>
                            Apagado: la banda y su enlace en la navegación no aparecen. Con título o texto vacío tampoco se muestra.
                        </p>
                    </div>
                    <Switch
                        checked={sobre.mostrar !== false}
                        onChange={() => guardarSobre({ ...sobre, mostrar: sobre.mostrar === false })}
                        ariaLabel="Mostrar sección Sobre el negocio"
                    />
                </div>

                {sobre.mostrar !== false && (
                    <>
                        <div>
                            <label htmlFor={`${idBase}-sobre-titulo`} style={etiquetaCampo}>Título de la sección</label>
                            <input
                                id={`${idBase}-sobre-titulo`}
                                name="editorial_sobre_titulo"
                                className="input-primary"
                                placeholder="Ej: Tostamos en lotes pequeños"
                                value={sobre.titulo || ""}
                                onChange={e => guardarSobre({ ...sobre, titulo: e.target.value }, true)}
                                maxLength={80}
                                style={{ fontSize: "0.85rem" }}
                            />
                        </div>

                        <div>
                            <label htmlFor={`${idBase}-sobre-texto`} style={etiquetaCampo}>Texto</label>
                            <textarea
                                id={`${idBase}-sobre-texto`}
                                name="editorial_sobre_texto"
                                className="input-primary"
                                placeholder="Cuenta quién eres, cómo trabajas o qué hace especial tu negocio…"
                                value={sobre.texto || ""}
                                onChange={e => guardarSobre({ ...sobre, texto: e.target.value }, true)}
                                maxLength={1200}
                                rows={4}
                                style={{ fontSize: "0.85rem", resize: "vertical", minHeight: 96 }}
                            />
                            <p style={ayudaCampo}>Hasta 1200 caracteres. El título y el texto se muestran juntos o por separado.</p>
                        </div>

                        {sobreInputRef && handleBannerFile && quitarBanner && (
                            <BannerUploader
                                target="editorial_sobre"
                                inputRef={sobreInputRef}
                                url={sobre.imagen || ""}
                                subiendo={subiendoSobre === true}
                                onFile={handleBannerFile}
                                onQuitar={quitarBanner}
                                renderGuardado={renderGuardado}
                                campo="editorial_sobre"
                                icono="Image"
                                etiqueta="Imagen de la sección"
                                alturaPreview={72}
                                recomendacion="Horizontal, ej. 1200 × 800 px"
                            />
                        )}
                    </>
                )}
            </fieldset>
        </>
    )
}
