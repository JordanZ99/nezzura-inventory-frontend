import type { Dispatch, SetStateAction } from "react"
import Icon from "@/components/ui/Icon"
import GaleriaProducto from "@/components/ui/GaleriaProducto"
import type { FotoGaleria } from "@/components/ui/GaleriaProducto"
import type { Producto } from "@/lib/api"
import type { FormAltaProducto, NuevaVariacionAlta, NuevoMaterialAlta } from "@/hooks/useInventarioForm"
import Input from "./Input"
import AltaVariaciones from "./AltaVariaciones"
import AltaMateriales from "./AltaMateriales"
import SelectorSufijoPrecio from "./SelectorSufijoPrecio"
import { useNombreCatalogo } from "@/hooks/useNombreCatalogo"
import { relacionImagenNumero } from "@/lib/relacion-imagen"

interface Props {
    form: FormAltaProducto
    setForm: Dispatch<SetStateAction<FormAltaProducto>>
    categoriasExistentes: string[]
    nuevaCategoria: string
    setNuevaCategoria: Dispatch<SetStateAction<string>>
    agregarCategoria: () => void
    nuevasFotos: FotoGaleria[]
    setNuevasFotos: Dispatch<SetStateAction<FotoGaleria[]>>
    guardando: boolean
    relacionImagen: string
    esMovil: boolean
    nuevasVariaciones: NuevaVariacionAlta[]
    setNuevasVariaciones: Dispatch<SetStateAction<NuevaVariacionAlta[]>>
    altaConVariaciones: boolean
    setAltaConVariaciones: Dispatch<SetStateAction<boolean>>
    nuevosMateriales: NuevoMaterialAlta[]
    setNuevosMateriales: Dispatch<SetStateAction<NuevoMaterialAlta[]>>
    inv: Producto[]
    guardarNuevo: () => Promise<void>
}

/** Card "Dar de alta producto" de la pestaña Nuevo. */
export default function CardAltaProducto({
    form, setForm,
    categoriasExistentes,
    nuevaCategoria, setNuevaCategoria,
    agregarCategoria,
    nuevasFotos, setNuevasFotos,
    guardando, relacionImagen, esMovil,
    nuevasVariaciones, setNuevasVariaciones,
    altaConVariaciones, setAltaConVariaciones,
    nuevosMateriales, setNuevosMateriales,
    inv, guardarNuevo,
}: Props) {
    const { nombreMin } = useNombreCatalogo()
    return (
        <div className="card fade-up md:flex-1" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
            <h2 style={{ margin: "0 0 4px", fontSize: "1rem", fontWeight: 800, color: "var(--text-primary)" }}>Dar de alta producto</h2>
            {/* Tipo de producto: stock, servicio (sin stock) o compuesto (receta) */}
            <div>
                <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.8, display: "block", marginBottom: 8 }}>Tipo de producto</label>
                <div style={{ display: "flex", gap: 8 }}>
                    <button
                        type="button"
                        onClick={() => setForm(p => ({ ...p, tipo_producto: "stock" }))}
                        style={{
                            flex: 1, padding: "10px 12px", borderRadius: 12, border: "none", cursor: "pointer",
                            fontSize: "0.78rem", fontWeight: 700, transition: "all 0.15s",
                            background: form.tipo_producto === "stock" ? "var(--accent-fill)" : "var(--surface-sunken)",
                            color: form.tipo_producto === "stock" ? "var(--text-on-brand)" : "var(--text-primary)",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            flexDirection: esMovil ? "column" : "row", gap: esMovil ? 4 : 6,
                        }}
                    >
                        <Icon name="Package" size={16} /> Con stock
                    </button>
                    <button
                        type="button"
                        onClick={() => setForm(p => ({ ...p, tipo_producto: "servicio" }))}
                        style={{
                            flex: 1, padding: "10px 12px", borderRadius: 12, border: "none", cursor: "pointer",
                            fontSize: "0.78rem", fontWeight: 700, transition: "all 0.15s",
                            background: form.tipo_producto === "servicio" ? "var(--accent-fill)" : "var(--surface-sunken)",
                            color: form.tipo_producto === "servicio" ? "var(--text-on-brand)" : "var(--text-primary)",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            flexDirection: esMovil ? "column" : "row", gap: esMovil ? 4 : 6,
                        }}
                    >
                        <Icon name="Scissors" size={16} /> Servicio (sin stock)
                    </button>
                    <button
                        type="button"
                        onClick={() => setForm(p => ({ ...p, tipo_producto: "compuesto" }))}
                        style={{
                            flex: 1, padding: "10px 12px", borderRadius: 12, border: "none", cursor: "pointer",
                            fontSize: "0.78rem", fontWeight: 700, transition: "all 0.15s",
                            background: form.tipo_producto === "compuesto" ? "var(--accent-fill)" : "var(--surface-sunken)",
                            color: form.tipo_producto === "compuesto" ? "var(--text-on-brand)" : "var(--text-primary)",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            flexDirection: esMovil ? "column" : "row", gap: esMovil ? 4 : 6,
                        }}
                    >
                        <Icon name="Hamburger" size={16} /> Compuesto (receta)
                    </button>
                </div>
                <p style={{ fontSize: "0.66rem", color: "var(--text-secondary)", margin: "6px 0 0" }}>
                    {form.tipo_producto === "servicio"
                        ? "Se vende sin límite de inventario (ej. corte de cabello, consulta, lavado de auto)."
                        : form.tipo_producto === "compuesto"
                            ? "Se vende y consume stock de sus materiales (ej. hamburguesa: pan + carne + queso). Añade los ingredientes más abajo."
                            : "Se lleva control de inventario por lotes (ej. peluches, plantas, ropa)."}
                </p>
            </div>
            <Input label="Nombre del producto" value={form.producto} onChange={e => setForm(p => ({ ...p, producto: e.target.value }))} />
            <Input label="Descripción" value={form.descripcion} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                <Input label="Código interno" value={form.codigo_interno} onChange={e => setForm(p => ({ ...p, codigo_interno: e.target.value }))} />
                <Input label="Código de barras" value={form.codigo_barras} onChange={e => setForm(p => ({ ...p, codigo_barras: e.target.value }))} />
                <Input label="Ubicación" value={form.ubicacion} onChange={e => setForm(p => ({ ...p, ubicacion: e.target.value }))} />
            </div>
            <div>
                <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.8, display: "block", marginBottom: 8 }}>Categorías</label>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {/* Chips de categorías existentes */}
                    {categoriasExistentes.map(cat => {
                        const activa = form.categoria.includes(cat)
                        return (
                            <button
                                key={cat}
                                onClick={() => setForm(f => ({
                                    ...f,
                                    categoria: activa
                                        ? f.categoria.filter(c => c !== cat)
                                        : [...f.categoria, cat]
                                }))}
                                style={{
                                    background: activa ? "var(--accent-fill)" : "var(--surface-sunken)",
                                    color: activa ? "var(--text-on-brand)" : "var(--primary-text)",
                                    border: "none", borderRadius: 12,
                                    padding: "4px 10px", fontSize: "0.65rem", fontWeight: 700,
                                    cursor: "pointer", transition: "all 0.15s"
                                }}
                            >
                                {cat} {activa ? <Icon name="Check" size={11} /> : "+"}
                            </button>
                        )
                    })}
                </div>
                {/* Input rápido para crear una categoría nueva */}
                <div style={{ display: "flex", gap: 6, marginTop: 8, alignItems: "center" }}>
                    <input
                        type="text"
                        placeholder="Nueva categoría..."
                        value={nuevaCategoria}
                        onChange={e => setNuevaCategoria(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter") agregarCategoria() }}
                        style={{
                            flex: 1,
                            padding: "6px 10px",
                            borderRadius: 10,
                            border: "1px solid var(--border-default)",
                            fontSize: "0.78rem",
                            outline: "none",
                            background: "var(--surface-sunken)",
                            color: "var(--text-primary)"
                        }}
                    />
                    <button
                        onClick={agregarCategoria}
                        disabled={!nuevaCategoria.trim()}
                        style={{
                            background: nuevaCategoria.trim() ? "var(--accent-fill)" : "var(--surface-sunken)",
                            color: nuevaCategoria.trim() ? "var(--text-on-brand)" : "var(--text-secondary)",
                            border: "none", borderRadius: 10,
                            padding: "6px 14px", fontWeight: 700, fontSize: "0.8rem",
                            cursor: nuevaCategoria.trim() ? "pointer" : "not-allowed",
                            transition: "all 0.15s",
                            whiteSpace: "nowrap"
                        }}
                    >
                        + Crear
                    </button>
                </div>
            </div>
            <GaleriaProducto
                fotos={nuevasFotos}
                onChange={setNuevasFotos}
                maxFotos={5}
                disabled={guardando}
                label="Fotos del producto"
                aspectRatio={relacionImagenNumero(relacionImagen)}
            />
            <div style={{ display: "grid", gridTemplateColumns: form.tipo_producto === "stock" && !altaConVariaciones ? "1fr 1fr 1fr" : "1fr 1fr", gap: 10 }}>
                {/* Con variaciones activadas, la cantidad general no aplica: cada
                    variación lleva su propio stock (se configura abajo). */}
                {form.tipo_producto === "stock" && !altaConVariaciones && (
                    <Input label="Cantidad" type="number" min={0} step="0.1" placeholder="1" value={form.stock} onChange={e => setForm(p => ({ ...p, stock: e.target.value === "" ? "" : Number(e.target.value) }))} />
                )}
                {form.tipo_producto === "compuesto" ? (
                    <Input label="Precio de venta" type="number" min={0} step="0.01" placeholder="0.00" value={form.precio_venta} onChange={e => setForm(p => ({ ...p, precio_venta: e.target.value === "" ? "" : Number(e.target.value) }))} />
                ) : (
                    <>
                        <Input label="Costo" type="number" min={0} step="0.01" placeholder="0.00" value={form.costo} onChange={e => setForm(p => ({ ...p, costo: e.target.value === "" ? "" : Number(e.target.value) }))} />
                        <Input label="Precio de venta" type="number" min={0} step="0.01" placeholder="0.00" value={form.precio_venta} onChange={e => setForm(p => ({ ...p, precio_venta: e.target.value === "" ? "" : Number(e.target.value) }))} />
                    </>
                )}
            </div>
            {form.tipo_producto === "compuesto" && (
                <p style={{ fontSize: "0.68rem", color: "var(--text-secondary)", margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
                    <Icon name="Lightbulb" size={14} /> El costo real se calcula en vivo al vender (según el costo de los ingredientes). Puedes añadirlos aquí abajo o después, en "Editar Prod.".
                </p>
            )}
            {/* Toggle "¿tiene variaciones?": abajo de cantidad/costo/precio y
                arriba de la visibilidad en catálogo. Al activarlo se oculta la
                cantidad general y se despliega la config de variaciones. */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, background: "var(--surface-sunken)", borderRadius: 12, padding: "10px 14px", flexWrap: "wrap" }}>
                <Icon name="Layers" size={18} color={altaConVariaciones ? "var(--text-accent)" : "var(--text-secondary)"} />
                <div style={{ flex: 1, minWidth: 180 }}>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: "0.8rem", color: "var(--text-primary)" }}>¿Este producto tiene variaciones?</p>
                    <p style={{ margin: "2px 0 0", fontSize: "0.68rem", color: "var(--text-secondary)" }}>
                        Presentaciones con precio propio (ej. S/M/L, Sencilla/Doble). Cada variación lleva su propio stock, costo y precio.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        // Al desactivar, descartar las variaciones ya agregadas para
                        // que no se guarden sin querer (la sección queda oculta).
                        if (altaConVariaciones) setNuevasVariaciones([])
                        setAltaConVariaciones(!altaConVariaciones)
                    }}
                    style={{
                        padding: "6px 16px", borderRadius: 14, border: "none", cursor: "pointer",
                        fontWeight: 700, fontSize: "0.75rem", transition: "all 0.15s",
                        background: altaConVariaciones ? "var(--accent-fill)" : "var(--surface-card)",
                        color: altaConVariaciones ? "var(--text-on-brand)" : "var(--text-primary)",
                        boxShadow: altaConVariaciones ? "0 2px 8px rgba(0,0,0,0.15)" : "none",
                    }}
                >
                    {altaConVariaciones ? "Sí" : "No"}
                </button>
            </div>

            {/* Visible en catálogo: por defecto activo, para que un ingrediente
                (material de compuestos) no aparezca accidentalmente en el catálogo */}
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.8 }}>Visible en {nombreMin}</label>
                <select
                    className="input-primary"
                    value={form.visible_en_catalogo ? "true" : "false"}
                    onChange={e => setForm(p => ({ ...p, visible_en_catalogo: e.target.value === "true" }))}
                    title={form.visible_en_catalogo
                        ? `Este producto se mostrará en tu ${nombreMin} público`
                        : `Este producto quedará oculto en tu ${nombreMin} público (ideal para ingredientes)`}
                >
                    <option value="true">Visible</option>
                    <option value="false">Oculto</option>
                </select>
            </div>

            {/* Variaciones: se crean junto al producto (transacción única). Solo
                visibles si el toggle "¿tiene variaciones?" está activo. */}
            {altaConVariaciones && (
                <AltaVariaciones
                    lista={nuevasVariaciones}
                    tipoStock={form.tipo_producto === "stock"}
                    disabled={guardando}
                    relacionImagen={relacionImagen}
                    datosBase={{
                        nombre: String(form.producto || ""),
                        precio: form.precio_venta === "" ? "" : String(form.precio_venta),
                        stock: form.stock === "" ? "" : String(form.stock),
                        costo: form.costo === "" ? "" : String(form.costo),
                    }}
                    onAgregar={(nombre, precio, stockInicial, costo, tamanoCm, foto) => setNuevasVariaciones(prev => [...prev, {
                        nombre, precio,
                        stock_inicial: stockInicial,
                        costo,
                        tamano_cm: tamanoCm,
                        // La foto se sube DESPUÉS de crear el producto (guardarNuevo
                        // la empareja por nombre con la respuesta del alta).
                        fotoFile: foto?.file,
                        fotoPreview: foto?.preview,
                    }])}
                    onQuitar={(i) => setNuevasVariaciones(prev => prev.filter((_, idx) => idx !== i))}
                />
            )}
            {form.tipo_producto === "compuesto" && (
                <AltaMateriales
                    inv={inv}
                    lista={nuevosMateriales}
                    disabled={guardando}
                    onAgregar={(material, cantidad) => setNuevosMateriales(prev => [...prev, { material, cantidad }])}
                    onQuitar={(i) => setNuevosMateriales(prev => prev.filter((_, idx) => idx !== i))}
                />
            )}
            <div>
                <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.8, display: "block", marginBottom: 8 }}>Unidad de venta</label>
                <SelectorSufijoPrecio value={form.sufijo_precio} onChange={v => setForm(p => ({ ...p, sufijo_precio: v }))} fraccionable={form.fraccionable} onFraccionableChange={v => setForm(p => ({ ...p, fraccionable: v }))} />
            </div>
            <div>
                <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.8, display: "block", marginBottom: 8 }}>Tamaño en cm (opcional - se muestra como pill en el {nombreMin})</label>
                <input
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Ej: 45"
                    className="input-primary"
                    value={form.tamano_cm}
                    onChange={e => setForm(p => ({ ...p, tamano_cm: e.target.value === "" ? "" : Number(e.target.value) }))}
                />
            </div>
            {form.tipo_producto === "stock" && (
                <Input label="Etiqueta del lote (opcional)" placeholder="Ej: 20cm, Premium, Oferta" value={form.etiqueta} onChange={e => setForm(p => ({ ...p, etiqueta: e.target.value }))} />
            )}
            <button className="btn-primary" onClick={guardarNuevo} disabled={guardando || !form.producto || form.precio_venta === "" || form.precio_venta === 0}>
                {guardando ? "Procesando..." : " Dar de Alta"}
            </button>
        </div>
    )
}
