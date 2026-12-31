import { useEffect, useRef, useState } from "react"
import Icon from "@/components/ui/Icon"
import ImageCropperModal from "@/components/ui/ImageCropperModal"
import { fmtMoneda } from "@/lib/formato"
import { relacionImagenNumero } from "@/lib/relacion-imagen"

/** Foto pendiente de una variación del alta: archivo recortado + preview local */
export interface FotoVariacionAlta {
    file: File
    /** Object URL para la miniatura (se revoca al quitar la fila o al guardar) */
    preview: string
}

/**
 * Alta de variaciones (crear producto): lista simple de nombre + tamaño (cm)
 * + precio + FOTO opcional por variación. Se persisten en la MISMA transacción
 * que el producto (crear_producto_completo).
 *
 * La foto viaja aparte: al guardar, el formulario sube cada archivo con
 * api.subirFotoVariacion(id) usando los IDs que devuelve el alta — por eso
 * aquí solo se recorta y se mantiene local (mismo patrón que las fotos
 * extras del producto, que también se suben después de crearlo).
 */
export default function AltaVariaciones({ lista, tipoStock = false, disabled = false, relacionImagen = "1", onAgregar, onQuitar, datosBase }: {
    lista: { nombre: string; precio: number; stock_inicial?: number; costo?: number; tamano_cm?: number; fotoFile?: File; fotoPreview?: string }[]
    tipoStock?: boolean  // si el producto es tipo 'stock', muestra stock inicial + costo por variación
    disabled?: boolean
    // Ratio global de imágenes del negocio ("1" o "4 / 5"): lo usa el cropper
    relacionImagen?: string
    onAgregar: (nombre: string, precio: number, stockInicial?: number, costo?: number, tamanoCm?: number, foto?: FotoVariacionAlta) => void
    onQuitar: (i: number) => void
    // Datos del producto base (para el botón "Añadir producto base"): se
    // pre-cargan en los inputs para que el usuario confirme y presione Añadir.
    datosBase?: { nombre: string; precio: number | string; stock: number | string; costo: number | string }
}) {
    const [nombre, setNombre] = useState("")
    const [precio, setPrecio] = useState("")
    // Tamaño (cm) de la variación (066): opcional, pill "X cm" en el catálogo.
    const [tamano, setTamano] = useState("")
    // Stock inicial con default 1: cada variación de stock crea su propio lote.
    // El usuario puede poner 0 si la quiere agotada desde el inicio.
    const [stockInicial, setStockInicial] = useState("1")
    const [costo, setCosto] = useState("")
    // Foto de la variación que se está componiendo + su crop pendiente.
    // Mismo cropper que usan las fotos de producto y las variaciones en edición.
    const [fotoPendiente, setFotoPendiente] = useState<FotoVariacionAlta | null>(null)
    const [cropFoto, setCropFoto] = useState<{ url: string; file: File } | null>(null)
    const inputFotoRef = useRef<HTMLInputElement>(null)
    const puede = nombre.trim() !== "" && precio !== "" && Number(precio) > 0

    // Refs espejo para el cleanup de unmount: revocar SOLO la foto en
    // composición y el crop abierto. Las previews de la lista NO se tocan aquí:
    // sobreviven al desmontar (el estado vive en el hook) y se revocan al
    // quitar la fila o al guardar el producto.
    const fotoPendienteRef = useRef<FotoVariacionAlta | null>(null)
    const cropFotoRef = useRef<{ url: string; file: File } | null>(null)
    fotoPendienteRef.current = fotoPendiente
    cropFotoRef.current = cropFoto
    useEffect(() => {
        return () => {
            if (fotoPendienteRef.current) URL.revokeObjectURL(fotoPendienteRef.current.preview)
            if (cropFotoRef.current) URL.revokeObjectURL(cropFotoRef.current.url)
        }
    }, [])

    const agregar = () => {
        if (!puede) return
        onAgregar(
            nombre.trim(),
            Number(precio),
            stockInicial === "" ? undefined : Number(stockInicial),
            costo === "" ? undefined : Number(costo),
            tamano === "" || Number(tamano) <= 0 ? undefined : Number(tamano),
            fotoPendiente ?? undefined,
        )
        setNombre(""); setPrecio(""); setTamano(""); setStockInicial("1"); setCosto("")
        // El object URL pasa a ser dueño de la fila de la lista (se revoca al
        // quitar esa fila o al guardar el producto) — aquí solo soltamos la ref.
        setFotoPendiente(null)
    }

    const quitarFotoPendiente = () => {
        if (fotoPendiente) URL.revokeObjectURL(fotoPendiente.preview)
        setFotoPendiente(null)
    }

    // Quitar una fila de la lista: liberar también su preview si tenía foto
    const quitarFila = (i: number) => {
        const v = lista[i]
        if (v?.fotoPreview) URL.revokeObjectURL(v.fotoPreview)
        onQuitar(i)
    }

    // "Añadir producto base": solo con tipo stock y cuando ya hay al menos una
    // variación (si no hay variaciones, el producto base ya se vende solo).
    // Pre-carga los datos del producto en los inputs para confirmar y añadir.
    const baseVisible = tipoStock && lista.length > 0
    const basePrecioOk = datosBase !== undefined && datosBase.precio !== "" && Number(datosBase.precio) > 0
    const baseStockOk = datosBase !== undefined && datosBase.stock !== ""
    const baseBloqueada = !basePrecioOk || !baseStockOk
    const cargarBase = () => {
        if (!datosBase || baseBloqueada) return
        setNombre(datosBase.nombre.trim() || "Producto base")
        setPrecio(String(datosBase.precio))
        // Si la cantidad del producto está vacía, el stock de la base arranca en 1.
        setStockInicial(datosBase.stock === "" ? "1" : String(datosBase.stock))
        setCosto(String(datosBase.costo))
    }

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.8 }}>
                Variaciones
            </label>
            <p style={{ fontSize: "0.68rem", color: "var(--text-secondary)", margin: 0 }}>
                Presentaciones con precio propio (ej. S/M/L, Sencilla/Doble). Se crean junto al producto y aparecen en el catálogo como "desde $X".
            </p>
            {tipoStock && (
                <p style={{ fontSize: "0.68rem", color: "var(--text-secondary)", margin: 0 }}>
                    Cada variación lleva su <strong>propio lote</strong> (stock, costo y precio). El stock inicial arranca en 1; pon <strong>0</strong> si la quieres agotada desde el inicio.
                </p>
            )}

            {/* Foto pendiente de la variación que se está componiendo */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <div
                    onClick={() => { if (!disabled) inputFotoRef.current?.click() }}
                    title={fotoPendiente ? "Cambiar la foto de esta variación" : "Subir foto para esta variación (opcional)"}
                    style={{
                        width: 44, height: 44, borderRadius: 10,
                        cursor: disabled ? "default" : "pointer", flexShrink: 0,
                        background: "var(--surface-sunken)", border: "1px dashed var(--border-color, #d0d5dd)",
                        display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden",
                    }}
                >
                    {fotoPendiente ? (
                        <img src={fotoPendiente.preview} alt="Foto de la variación" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                        <Icon name="Image" size={18} color="var(--text-secondary)" />
                    )}
                </div>
                {fotoPendiente && (
                    <button onClick={quitarFotoPendiente} disabled={disabled} title="Quitar la foto de esta variación" style={{ background: "none", border: "none", cursor: disabled ? "default" : "pointer", color: "#e53935", padding: 4 }}>
                        <Icon name="X" size={14} />
                    </button>
                )}
                <input
                    ref={inputFotoRef}
                    type="file" accept="image/*"
                    style={{ display: "none" }}
                    onChange={e => {
                        const f = e.target.files?.[0]
                        // Se abre el MISMO cropper que las fotos de producto; el
                        // recorte se confirma en onCropComplete (abajo).
                        if (f) setCropFoto({ url: URL.createObjectURL(f), file: f })
                        e.target.value = ""
                    }}
                />

                <input
                    className="input-primary"
                    style={{ flex: 1, minWidth: 140 }}
                    placeholder="Nombre (ej. Doble)"
                    value={nombre}
                    disabled={disabled}
                    onChange={e => setNombre(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") agregar() }}
                />
                {tipoStock && (
                    <input
                        className="input-primary"
                        style={{ width: 92 }}
                        type="number" min="0" step="0.01"
                        placeholder="Cantidad"
                        title="Stock inicial de esta variación (crea su propio lote)"
                        value={stockInicial}
                        disabled={disabled}
                        onChange={e => setStockInicial(e.target.value)}
                    />
                )}
                {tipoStock && (
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>$</span>
                        <input
                            className="input-primary"
                            style={{ width: 90 }}
                            type="number" min="0" step="0.01"
                            placeholder="Costo"
                            title="Costo del lote inicial (opcional; usa el del producto si se omite)"
                            value={costo}
                            disabled={disabled}
                            onChange={e => setCosto(e.target.value)}
                        />
                    </div>
                )}
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <input
                        className="input-primary"
                        style={{ width: 76 }}
                        type="number" min="0" step="0.01"
                        placeholder="cm"
                        title="Tamaño de esta variación en cm (se muestra como pill en el catálogo)"
                        value={tamano}
                        disabled={disabled}
                        onChange={e => setTamano(e.target.value)}
                    />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)" }}>$</span>
                    <input
                        className="input-primary"
                        style={{ width: 90 }}
                        type="number" min="0" step="0.01"
                        placeholder="Precio"
                        value={precio}
                        disabled={disabled}
                        onChange={e => setPrecio(e.target.value)}
                    />
                </div>
                <button
                    onClick={agregar}
                    disabled={disabled || !puede}
                    style={{
                        background: !disabled && puede ? "var(--accent-fill)" : "var(--surface-sunken)",
                        color: !disabled && puede ? "var(--text-on-brand)" : "var(--text-secondary)",
                        border: "none", borderRadius: 10, padding: "8px 14px",
                        fontWeight: 700, fontSize: "0.75rem", cursor: !disabled && puede ? "pointer" : "not-allowed",
                        display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap",
                    }}
                >
                    <Icon name="Plus" size={14} /> Añadir
                </button>
            </div>

            {/* Cropper de la foto de la variación (mismo ratio global 1:1 / 4:5) */}
            {cropFoto && (
                <ImageCropperModal
                    imageUrl={cropFoto.url}
                    aspectRatio={relacionImagenNumero(relacionImagen)}
                    onCropComplete={(blob) => {
                        URL.revokeObjectURL(cropFoto.url)
                        setCropFoto(null)
                        // Reemplaza la foto pendiente anterior si había (revoca su URL)
                        quitarFotoPendiente()
                        const nombreBase = cropFoto.file.name.replace(/\.[^.]+$/, "")
                        const recortado = new File([blob], `${nombreBase}_variacion.jpg`, { type: "image/jpeg", lastModified: Date.now() })
                        setFotoPendiente({ file: recortado, preview: URL.createObjectURL(recortado) })
                    }}
                    onCancel={() => {
                        URL.revokeObjectURL(cropFoto.url)
                        setCropFoto(null)
                    }}
                />
            )}

            {baseVisible && (
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <button
                        onClick={cargarBase}
                        disabled={disabled || baseBloqueada}
                        title={baseBloqueada
                            ? "Llena primero el precio y la cantidad del producto"
                            : "Carga los datos del producto como una variación más (para venderlo tal cual además de sus variaciones)"}
                        style={{
                            alignSelf: "flex-start",
                            background: "var(--surface-sunken)",
                            color: !disabled && !baseBloqueada ? "var(--text-accent)" : "var(--text-secondary)",
                            border: "1px dashed " + (!disabled && !baseBloqueada ? "var(--border-accent)" : "var(--border-default)"),
                            borderRadius: 10, padding: "6px 12px",
                            fontWeight: 700, fontSize: "0.72rem",
                            cursor: !disabled && !baseBloqueada ? "pointer" : "not-allowed",
                            transition: "all 0.15s",
                            display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap",
                        }}
                    >
                        <Icon name="PackagePlus" size={14} /> Añadir producto base
                    </button>
                    {baseBloqueada && (
                        <span style={{ fontSize: "0.66rem", color: "var(--text-secondary)" }}>
                            Llena primero el precio y la cantidad del producto para usar esta opción.
                        </span>
                    )}
                </div>
            )}
            {lista.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {lista.map((v, i) => (
                        <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--surface-sunken)", borderRadius: 10, padding: "6px 10px" }}>
                            {/* Miniatura de la foto pendiente (36px): solo informativa —
                                el picker de arriba es para la variación en composición */}
                            <div
                                title={v.fotoPreview ? "Esta variación llevará esta foto" : "Esta variación usará la foto del producto"}
                                style={{
                                    width: 36, height: 36, borderRadius: 8, flexShrink: 0, overflow: "hidden",
                                    background: "var(--surface-card)", border: "1px solid var(--border-color, #d0d5dd)",
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                }}
                            >
                                {v.fotoPreview ? (
                                    <img src={v.fotoPreview} alt={v.nombre} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                ) : (
                                    <Icon name="Image" size={14} color="var(--text-secondary)" />
                                )}
                            </div>
                            <span style={{ flex: 1, fontWeight: 700, fontSize: "0.8rem", color: "var(--text-primary)" }}>{v.nombre}</span>
                            {typeof v.tamano_cm === "number" && v.tamano_cm > 0 && (
                                <span style={{ fontWeight: 700, fontSize: "0.7rem", color: "var(--text-secondary)" }}>{v.tamano_cm} cm</span>
                            )}
                            {tipoStock && typeof v.stock_inicial === "number" && v.stock_inicial > 0 && (
                                <span style={{ fontWeight: 700, fontSize: "0.72rem", color: "#2e7d32" }}>{v.stock_inicial} uds</span>
                            )}
                            <span style={{ fontWeight: 800, fontSize: "0.8rem", color: "var(--text-brand)" }}>{fmtMoneda(v.precio)}</span>
                            <button onClick={() => quitarFila(i)} title="Quitar" style={{ background: "none", border: "none", cursor: "pointer", color: "#e53935", padding: 4 }}>
                                <Icon name="Trash" size={15} />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
