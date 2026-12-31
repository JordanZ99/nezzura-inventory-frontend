"use client"
// ==============================================================================
// src/app/inventario/page.tsx  —  Rediseño Argon primary -Prueba botón de guardado
// ==============================================================================
// Orquestador del módulo Inventario. Toda la lógica y la UI viven en:
//   - src/hooks/useInventarioData.ts   (datos + API + derivados)
//   - src/hooks/useInventarioForm.ts   (formularios + validaciones + compresión)
//   - src/hooks/useInventarioUI.ts     (estado visual: tabs, buscadores, modales)
//   - src/components/inventario/*      (componentes visuales por sección)
// Esta página solo compone los hooks y las secciones, sin lógica de negocio.

import Icon from "@/components/ui/Icon"
import PageHeader from "@/components/ui/PageHeader"
import ImageCropperModal from "@/components/ui/ImageCropperModal"
import { compararProductos, filtrarProductos } from "@/lib/ordenamiento"
import { useTenant } from "@/contexts/TenantContext"
import { obtenerModo } from "@/lib/local/modo"
import { fmtMoneda, fmtPuntos } from "@/lib/formato"
import { relacionImagenNumero } from "@/lib/relacion-imagen"
import KpiInventarioCard from "@/components/inventario/KpiInventarioCard"
import { useInventarioData } from "@/hooks/useInventarioData"
import { useInventarioForm } from "@/hooks/useInventarioForm"
import { useInventarioUI } from "@/hooks/useInventarioUI"
import { useConteoData } from "@/hooks/useConteoData"
import CardAltaProducto from "@/components/inventario/CardAltaProducto"
import CardGestionCategorias from "@/components/inventario/CardGestionCategorias"
import GridRestock from "@/components/inventario/GridRestock"
import FormRestock from "@/components/inventario/FormRestock"
import GridEditar from "@/components/inventario/GridEditar"
import FormEditar from "@/components/inventario/FormEditar"
import TabConteo from "@/components/inventario/TabConteo"


export default function Inventario() {
    const { tenant } = useTenant()

    // ── Hooks: datos, UI y formularios ──
    const data = useInventarioData()
    const ui = useInventarioUI()
    // Conteo de auditoría: el hook vive a nivel de página para que el badge
    // del tab refleje la sesión abierta aunque esté en otra pestaña.
    const conteo = useConteoData()
    const formHook = useInventarioForm({
        inv: data.inv,
        actualizarInv: data.actualizarInv,
        recargar: data.recargar,
        cargarCategorias: data.cargarCategorias,
        setTab: ui.setTab,
        setRestockProdSeleccionado: ui.setRestockProdSeleccionado,
    })

    const {
        lotes,
        inv,
        categorias,
        cargandoCats,
        cargandoInv,
        relacionImagen,
        cargarCategorias,
        totalActivos,
        valorInv,
        ganPotencial,
        stockDesc,
        categoriasExistentes,
    } = data
    const {
        esMovil,
        tab, setTab,
        restockBuscador, setRestockBuscador,
        restockCatSelec, setRestockCatSelec,
        restockProdSeleccionado, setRestockProdSeleccionado,
        restockOrdenamiento, setRestockOrdenamiento,
        restockBuscadorDebounced, setRestockBuscadorDebounced,
        buscadorEditar, setBuscadorEditar,
        catSelecEditar, setCatSelecEditar,
        editarOrdenamiento, setEditarOrdenamiento,
        kpiExplicacion, setKpiExplicacion,
    } = ui
    const {
        msg,
        form, setForm,
        nuevasVariaciones, setNuevasVariaciones,
        altaConVariaciones, setAltaConVariaciones,
        nuevosMateriales, setNuevosMateriales,
        nuevasFotos, setNuevasFotos,
        nuevaCategoria, setNuevaCategoria,
        agregarCategoria,
        guardarNuevo,
        guardando,
        restock, setRestock,
        guardarRestock,
        prodEditar, setProdEditar,
        editProdNombre, setEditProdNombre,
        editProdVal, setEditProdVal,
        editFotos, setEditFotos,
        guardarProducto,
        editVariaciones,
        nuevaVarNombre, setNuevaVarNombre,
        nuevaVarPrecio, setNuevaVarPrecio,
        nuevaVarTamano, setNuevaVarTamano,
        nuevaVarStock, setNuevaVarStock,
        guardandoVar,
        cropVariacion,
        cargarProductoEdicion,
        registrarCambioVariacion,
        ajustarStockVariacion,
        agregarVariacion,
        eliminarVariacionItem,
        solicitarFotoVariacion,
        cancelarCropVariacion,
        completarFotoVariacion,
        quitarFotoVariacionItem,
        pendientesVarRef,
        editRecetas,
        matBuscador, setMatBuscador,
        matSeleccionado, setMatSeleccionado,
        matCantidad, setMatCantidad,
        matVariacionSel, setMatVariacionSel,
        guardandoReceta,
        matSugerencias,
        agregarMaterialItem,
        editarMaterialItem,
        eliminarMaterialItem,
        loteEditandoId, setLoteEditandoId,
        editLoteVal, setEditLoteVal,
        loteEliminarConfirm, setLoteEliminarConfirm,
        guardarLoteIndividual,
        eliminarLoteHandler,
        nuevaCatNombre, setNuevaCatNombre,
        catEditandoId, setCatEditandoId,
        catEditandoNombre, setCatEditandoNombre,
        confirmEliminarCat, setConfirmEliminarCat,
        guardarNuevaCategoria,
        iniciarEditarCategoria,
        guardarEditarCategoria,
        cancelarEditarCategoria,
        confirmarEliminarCategoria,
    } = formHook

    const TABS: { id: "nuevo" | "restock" | "editar" | "conteo"; label: string; icon: string }[] = [
        { id: "nuevo", label: "Nuevo", icon: "ClipboardPlus" },
        { id: "restock", label: "Restock", icon: "PackagePlus" },
        { id: "conteo", label: "Auditoría", icon: "ClipboardList" },
        { id: "editar", label: "Editar Producto", icon: "Pencil" },
    ]

    // ── Explicaciones de cada KPI en lenguaje entendible ──
    const explicacionesKPI: Record<string, { descripcion: string; formula: string }> = {
        "Productos activos": {
            descripcion: "Son los productos que actualmente tienen existencia en tu inventario, es decir, su stock es mayor a 0. No importa si tienen poco o mucho, mientras tengan al menos 1 unidad cuentan como activos.",
            formula: "Productos con stock > 0"
        },
        "Valor del inventario": {
            descripcion: "Es el valor total de todo tu inventario si vendieras cada producto a su precio actual. Se calcula sumando el precio de venta de cada unidad que tienes en existencia.",
            formula: "Suma de (stock actual × precio de venta) de cada producto"
        },
        "Ganancia potencial": {
            descripcion: "Es la ganancia que obtendrías si lograras vender todo tu inventario actual al precio de venta. No considera gastos operativos, solo la diferencia entre lo que pagaste por los productos (costo promedio) y lo que los vendes.",
            formula: "Suma de [stock × (precio de venta − costo promedio)]"
        },
        "Stock descuadrado": {
            descripcion: "Son los productos que tienen stock en 0 o incluso negativo. Stock negativo significa que se vendieron más unidades de las que había registradas. Revisa estos productos para corregir su inventario.",
            formula: "Productos con stock ≤ 0"
        }
    }

    // Productos filtrados y ordenados para "Editar Producto"
    // (filtrado y ordenamiento compartidos con POS y Restock — src/lib/ordenamiento.ts)
    const productosEditar = filtrarProductos(inv, buscadorEditar, catSelecEditar)
        .sort((a, b) => compararProductos(a, b, editarOrdenamiento))
    // Productos filtrados y ordenados para el Restock (búsqueda también por
    // código interno/barras). Los servicios (sin stock) no se pueden
    // restockear → se excluyen.
    const productosRestock = filtrarProductos(inv, restockBuscadorDebounced, restockCatSelec, true)
        .filter(p => p.tipo_producto !== "servicio")
        .sort((a, b) => compararProductos(a, b, restockOrdenamiento))

    return (
        <div style={{ minHeight: "100vh" }}>
            {/* ── Hero ── */}
            <PageHeader
                gradiente="var(--gradient-2)"
                agColor="var(--ag-color-2)"
                subtitulo="GESTIÓN"
                subtituloStyle={{ color: "var(--text-label)", fontSize: "0.8rem", fontWeight: 600, letterSpacing: 1, marginBottom: 4 }}
                titulo="Inventario"
                icono="Package"
                iconoColor="var(--text-brand)"
                tituloClase=""
                tituloStyle={{ color: "var(--text-brand)", fontSize: "1.7rem", fontWeight: 800, margin: 0, display: "flex", alignItems: "center", gap: "12px" }}
            />

            <div style={{ padding: "0 24px", marginTop: -60, overflowX: "hidden" }}>
                {/* Stat cards — count-up + tap para explicación y valor exacto */}
                <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10, marginBottom: 16 }} className="md:grid-cols-4">
                    {([
                        { label: "Productos activos", valor: totalActivos, tipo: "entero" as const, icon: "PackagePlus", alerta: false, delay: 0 },
                        { label: "Valor del inventario", valor: valorInv, tipo: "moneda" as const, icon: "PiggyBank", alerta: false, delay: 70 },
                        { label: "Ganancia potencial", valor: ganPotencial, tipo: "moneda" as const, icon: "Banknote", alerta: false, delay: 140 },
                        { label: "Stock descuadrado", valor: stockDesc, tipo: "entero" as const, icon: "TriangleAlert", alerta: false, delay: 210 },
                    ]).map(m => (
                        <KpiInventarioCard
                            key={m.label}
                            label={m.label}
                            valor={m.valor}
                            tipo={m.tipo}
                            icon={m.icon}
                            alerta={m.alerta}
                            delay={m.delay}
                            activo={kpiExplicacion === m.label}
                            onClick={() => setKpiExplicacion(m.label)}
                        />
                    ))}
                </div>

                {/* Mensaje */}
                {msg && (
                    <div className="card fade-up" style={{ padding: "12px 16px", marginBottom: 12, borderLeft: `4px solid ${msg.ok ? "#4caf50" : "#f44336"}`, color: msg.ok ? "#2e7d32" : "#b71c1c", fontSize: "0.875rem", fontWeight: 600 }}>
                        {msg.texto}
                    </div>
                )}

                {/* Estado vacío guiado (Modo Local): este aparato empieza sin
                    inventario — nadie migra nada de la nube por diseño, así que
                    se le dice claro y se le manda al alta de producto. */}
                {obtenerModo() === "local" && !cargandoInv && inv.length === 0 && (
                    <div className="card fade-up" style={{ padding: "26px 24px", marginBottom: 16, textAlign: "center", border: "2px dashed var(--border-default)" }}>
                        <div style={{
                            width: 56, height: 56, borderRadius: 16, margin: "0 auto 14px",
                            background: "var(--gradient-1)", display: "flex", alignItems: "center", justifyContent: "center",
                        }}>
                            <Icon name="PackagePlus" size={28} color="#fff" />
                        </div>
                        <h3 style={{ margin: "0 0 8px", fontSize: "1.05rem", fontWeight: 800, color: "var(--text-primary)" }}>
                            Este teléfono empieza con inventario nuevo
                        </h3>
                        <p style={{ margin: "0 auto 16px", maxWidth: 460, fontSize: "0.85rem", color: "var(--text-secondary)", fontWeight: 600, lineHeight: 1.55 }}>
                            Lo que tenías en la nube se queda en la nube, sin cambios.
                            En este aparato armás tu inventario desde cero: registra tu
                            primer producto en la pestaña <b>Nuevo</b> y luego mételo stock
                            en <b>Restock</b>.
                        </p>
                        <button className="btn-primary" onClick={() => setTab("nuevo")}>
                            <Icon name="ClipboardPlus" size={16} /> Agregar mi primer producto
                        </button>
                    </div>
                )}

                {/* Tabs */}
                <div className="card" style={{ display: "flex", padding: 6, gap: 4, marginBottom: 16, flexWrap: "wrap" }}>
                    {TABS.map(t => (
                        <button key={t.id} onClick={() => {
                            // Al volver a la pestaña Editar con un producto abierto,
                            // recargarlo (refresca el stock de las variaciones tras un
                            // "Ajustar stock") — solo si no hay cambios sin guardar.
                            if (t.id === "editar" && prodEditar && Object.keys(pendientesVarRef.current).length === 0) {
                                const fresco = inv.find(p => p.producto === prodEditar)
                                if (fresco) cargarProductoEdicion(fresco)
                            }
                            setTab(t.id)
                        }} style={{
                            position: "relative",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            flex: 1, minWidth: 80, padding: "8px 12px", gap: 8, borderRadius: 10, border: "none",
                            background: tab === t.id ? "var(--gradient-1)" : "transparent",
                            color: tab === t.id ? "#fff" : "var(--text-secondary)",
                            fontWeight: 700, fontSize: "0.8rem", cursor: "pointer", transition: "all 0.2s",
                        }}>
                            <Icon name={t.icon as any} size={22} color={tab === t.id ? "#fff" : "var(--text-secondary)"} /> {t.label}
                            {/* Badge: hay una sesión de conteo abierta (como la pastilla del turno abierto) */}
                            {t.id === "conteo" && conteo && conteo.sesionAbierta && (
                                <span title="Hay un conteo abierto" style={{
                                    position: "absolute", top: 6, right: 10,
                                    width: 9, height: 9, borderRadius: "50%", background: "#4caf50",
                                    boxShadow: "0 0 0 2px var(--surface-card), 0 0 8px #4caf50"
                                }} />
                            )}
                        </button>
                    ))}
                </div>

                {/* Nuevo producto + Gestión de categorías */}
                {tab === "nuevo" && (
                    <div style={{ display: "flex", gap: 16, width: "100%" }} className="flex-col md:flex-row md:items-stretch">
                        <CardAltaProducto
                            form={form}
                            setForm={setForm}
                            categoriasExistentes={categoriasExistentes}
                            nuevaCategoria={nuevaCategoria}
                            setNuevaCategoria={setNuevaCategoria}
                            agregarCategoria={agregarCategoria}
                            nuevasFotos={nuevasFotos}
                            setNuevasFotos={setNuevasFotos}
                            guardando={guardando}
                            relacionImagen={relacionImagen}
                            esMovil={esMovil}
                            nuevasVariaciones={nuevasVariaciones}
                            setNuevasVariaciones={setNuevasVariaciones}
                            altaConVariaciones={altaConVariaciones}
                            setAltaConVariaciones={setAltaConVariaciones}
                            nuevosMateriales={nuevosMateriales}
                            setNuevosMateriales={setNuevosMateriales}
                            inv={inv}
                            guardarNuevo={guardarNuevo}
                        />
                        <CardGestionCategorias
                            nuevaCatNombre={nuevaCatNombre}
                            setNuevaCatNombre={setNuevaCatNombre}
                            guardarNuevaCategoria={guardarNuevaCategoria}
                            guardando={guardando}
                            cargandoCats={cargandoCats}
                            categorias={categorias}
                            catEditandoId={catEditandoId}
                            setCatEditandoId={setCatEditandoId}
                            catEditandoNombre={catEditandoNombre}
                            setCatEditandoNombre={setCatEditandoNombre}
                            guardarEditarCategoria={guardarEditarCategoria}
                            cancelarEditarCategoria={cancelarEditarCategoria}
                            iniciarEditarCategoria={iniciarEditarCategoria}
                            confirmEliminarCat={confirmEliminarCat}
                            setConfirmEliminarCat={setConfirmEliminarCat}
                        />
                    </div>
                )}

                {/* ── Restock: buscador + grid (como Editar Prod.) ── */}
                {tab === "restock" && !restockProdSeleccionado && (
                    <GridRestock
                        categoriasExistentes={categoriasExistentes}
                        restockCatSelec={restockCatSelec}
                        setRestockCatSelec={setRestockCatSelec}
                        restockBuscador={restockBuscador}
                        setRestockBuscador={setRestockBuscador}
                        restockOrdenamiento={restockOrdenamiento}
                        setRestockOrdenamiento={setRestockOrdenamiento}
                        productosRestock={productosRestock}
                        onSeleccionarProducto={(prod) => {
                            setRestockProdSeleccionado(prod)
                            setRestock(r => ({
                                ...r,
                                producto: prod.producto,
                                costo: Number(prod.costo_promedio ?? 0).toFixed(2),
                                precio_venta: Number(prod.precio_venta ?? 0).toFixed(2),
                                variacion: ""
                            }))
                        }}
                        relacionImagen={relacionImagen}
                    />
                )}

                {/* ── Restock: formulario para el producto seleccionado ── */}
                {tab === "restock" && restockProdSeleccionado && (
                    <FormRestock
                        producto={restockProdSeleccionado}
                        restock={restock}
                        setRestock={setRestock}
                        guardarRestock={guardarRestock}
                        guardando={guardando}
                        lotes={lotes}
                        onVolver={() => {
                            setRestockProdSeleccionado(null)
                            setRestockBuscador("")
                            setRestockBuscadorDebounced("")
                            setRestockCatSelec("Todas")
                            setRestock({ producto: "", costo: "", precio_venta: "", stock: 1, etiqueta: "", variacion: "" })
                        }}
                    />
                )}

                {/* Editar producto — buscador */}
                {tab === "editar" && !prodEditar && (
                    <GridEditar
                        categoriasExistentes={categoriasExistentes}
                        catSelecEditar={catSelecEditar}
                        setCatSelecEditar={setCatSelecEditar}
                        buscadorEditar={buscadorEditar}
                        setBuscadorEditar={setBuscadorEditar}
                        editarOrdenamiento={editarOrdenamiento}
                        setEditarOrdenamiento={setEditarOrdenamiento}
                        productosEditar={productosEditar}
                        cargarProductoEdicion={cargarProductoEdicion}
                        relacionImagen={relacionImagen}
                    />
                )}

                {/* Editar producto — formulario + lotes */}
                {tab === "editar" && prodEditar && (
                    <FormEditar
                        prodEditar={prodEditar}
                        onVolver={() => { setProdEditar(""); setLoteEditandoId(null); setEditFotos([]) }}
                        editProdNombre={editProdNombre}
                        setEditProdNombre={setEditProdNombre}
                        editProdVal={editProdVal}
                        setEditProdVal={setEditProdVal}
                        categoriasExistentes={categoriasExistentes}
                        editFotos={editFotos}
                        setEditFotos={setEditFotos}
                        guardando={guardando}
                        relacionImagen={relacionImagen}
                        guardarProducto={guardarProducto}
                        editVariaciones={editVariaciones}
                        guardandoVar={guardandoVar}
                        registrarCambioVariacion={registrarCambioVariacion}
                        eliminarVariacionItem={eliminarVariacionItem}
                        solicitarFotoVariacion={solicitarFotoVariacion}
                        quitarFotoVariacionItem={quitarFotoVariacionItem}
                        ajustarStockVariacion={ajustarStockVariacion}
                        nuevaVarNombre={nuevaVarNombre}
                        setNuevaVarNombre={setNuevaVarNombre}
                        nuevaVarPrecio={nuevaVarPrecio}
                        setNuevaVarPrecio={setNuevaVarPrecio}
                        nuevaVarTamano={nuevaVarTamano}
                        setNuevaVarTamano={setNuevaVarTamano}
                        nuevaVarStock={nuevaVarStock}
                        setNuevaVarStock={setNuevaVarStock}
                        agregarVariacion={agregarVariacion}
                        lotes={lotes}
                        matVariacionSel={matVariacionSel}
                        setMatVariacionSel={setMatVariacionSel}
                        editRecetas={editRecetas}
                        guardandoReceta={guardandoReceta}
                        editarMaterialItem={editarMaterialItem}
                        eliminarMaterialItem={eliminarMaterialItem}
                        matBuscador={matBuscador}
                        setMatBuscador={setMatBuscador}
                        matSeleccionado={matSeleccionado}
                        setMatSeleccionado={setMatSeleccionado}
                        matCantidad={matCantidad}
                        setMatCantidad={setMatCantidad}
                        matSugerencias={matSugerencias}
                        agregarMaterialItem={agregarMaterialItem}
                        loteEditandoId={loteEditandoId}
                        setLoteEditandoId={setLoteEditandoId}
                        editLoteVal={editLoteVal}
                        setEditLoteVal={setEditLoteVal}
                        loteEliminarConfirm={loteEliminarConfirm}
                        setLoteEliminarConfirm={setLoteEliminarConfirm}
                        guardarLoteIndividual={guardarLoteIndividual}
                        eliminarLoteHandler={eliminarLoteHandler}
                    />
                )}

                {/* ── Conteo de auditoría: snapshot → captura física → cierre ── */}
                {tab === "conteo" && (
                    <TabConteo
                        conteo={conteo}
                        inv={inv}
                        relacionImagen={relacionImagen}
                    />
                )}

                {/* ── Modal: Confirmar eliminar categoría ── */}
                {confirmEliminarCat !== null && (
                    <div style={{
                        position: "fixed", inset: 0, zIndex: 9999,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)",
                        padding: 24
                    }}>
                        <div className="card" style={{
                            maxWidth: 440, width: "100%", padding: 28, gap: 20,
                            display: "flex", flexDirection: "column",
                            boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
                            border: "1px solid var(--border-subtle)"
                        }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <div style={{
                                    width: 44, height: 44, borderRadius: 12,
                                    background: "#ffeef0", display: "flex",
                                    alignItems: "center", justifyContent: "center", flexShrink: 0
                                }}>
                                    <Icon name="TriangleAlert" size={24} color="#ad4955ff" />
                                </div>
                                <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, color: "var(--text-primary)" }}>
                                    Eliminar categoría
                                </h3>
                            </div>

                            <p style={{ margin: 0, fontSize: "0.88rem", color: "var(--text-primary)", lineHeight: 1.5, fontWeight: 500 }}>
                                ¿Estás seguro de eliminar la categoría <strong>"{confirmEliminarCat}"</strong>? Se eliminará de todos los productos.
                            </p>

                            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 4 }}>
                                <button onClick={() => setConfirmEliminarCat(null)}
                                    style={{
                                        padding: "10px 20px", borderRadius: 10, border: "1px solid var(--border-default)",
                                        background: "var(--surface-sunken)", color: "var(--text-primary)",
                                        fontWeight: 700, fontSize: "0.82rem", cursor: "pointer",
                                        transition: "all 0.15s"
                                    }}
                                >
                                    Cancelar
                                </button>
                                <button onClick={confirmarEliminarCategoria}
                                    style={{
                                        padding: "10px 20px", borderRadius: 10, border: "none",
                                        background: "#ad4955ff",
                                        color: "#fff",
                                        fontWeight: 700, fontSize: "0.82rem",
                                        cursor: "pointer",
                                        display: "flex", alignItems: "center", gap: 8,
                                        transition: "all 0.15s"
                                    }}
                                >
                                    <Icon name="Trash2" size={16} color="#fff" /> Sí, eliminar
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── Popup de explicación de KPI (incluye el valor exacto con centavos) ── */}
                {kpiExplicacion && (() => {
                    const info = explicacionesKPI[kpiExplicacion]
                    if (!info) return null
                    // Mapa de íconos para cada KPI
                    const iconosKPI: Record<string, string> = {
                        "Productos activos": "PackagePlus",
                        "Valor del inventario": "PiggyBank",
                        "Ganancia potencial": "Banknote",
                        "Stock descuadrado": "TriangleAlert",
                    }
                    const valoresExactosKPI: Record<string, string> = {
                        "Productos activos": fmtPuntos(totalActivos),
                        "Valor del inventario": fmtMoneda(valorInv),
                        "Ganancia potencial": fmtMoneda(ganPotencial),
                        "Stock descuadrado": fmtPuntos(stockDesc),
                    }
                    const iconoKPI = iconosKPI[kpiExplicacion] || "Info"
                    return (
                        <div
                            style={{
                                position: "fixed", inset: 0, zIndex: 9999,
                                display: "flex", alignItems: "center", justifyContent: "center",
                                background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)",
                                padding: 24
                            }}
                            onClick={() => setKpiExplicacion(null)}
                        >
                            <div
                                className="fade-up"
                                onClick={e => e.stopPropagation()}
                                style={{
                                    maxWidth: 480,
                                    width: "100%",
                                    padding: 28,
                                    borderRadius: 20,
                                    background: "var(--surface-card)",
                                    boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
                                    border: "1px solid var(--border-default)",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 16
                                }}
                            >
                                {/* Header */}
                                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                    <div style={{
                                        width: 44, height: 44, borderRadius: 12,
                                        background: "var(--gradient-1)",
                                        display: "flex",
                                        alignItems: "center", justifyContent: "center", flexShrink: 0
                                    }}>
                                        <Icon name={iconoKPI as any} size={24} color="var(--primary-soft)" />
                                    </div>
                                    <div>
                                        <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800, color: "var(--text-primary)" }}>
                                            ¿Qué significa?
                                        </h3>
                                        <p style={{ margin: "2px 0 0", fontSize: "0.85rem", fontWeight: 700, color: "var(--text-accent)" }}>
                                            {kpiExplicacion}
                                        </p>
                                    </div>
                                </div>

                                {/* Valor exacto (con centavos): la card solo muestra el resumen */}
                                <div style={{
                                    padding: "14px 18px",
                                    borderRadius: 12,
                                    background: "var(--surface-sunken)",
                                    border: "1px solid var(--border-default)",
                                }}>
                                    <p style={{
                                        margin: "0 0 4px",
                                        fontSize: "0.66rem",
                                        fontWeight: 800,
                                        color: "var(--text-secondary)",
                                        textTransform: "uppercase",
                                        letterSpacing: 0.6,
                                    }}>
                                        Valor actual
                                    </p>
                                    <p style={{
                                        margin: 0,
                                        fontWeight: 800,
                                        fontSize: "1.35rem",
                                        color: "var(--text-primary)",
                                        fontVariantNumeric: "tabular-nums",
                                        wordBreak: "break-word",
                                    }}>
                                        {valoresExactosKPI[kpiExplicacion]}
                                    </p>
                                </div>

                                {/* Descripción */}
                                <div style={{
                                    padding: "16px 20px",
                                    borderRadius: 12,
                                    background: "var(--surface-sunken)",
                                    lineHeight: 1.6,
                                    fontSize: "0.88rem",
                                    color: "var(--text-primary)",
                                    fontWeight: 500
                                }}>
                                    {info.descripcion}
                                </div>

                                {/* Fórmula */}
                                <div style={{
                                    padding: "12px 16px",
                                    borderRadius: 10,
                                    background: "var(--primary-bg)",
                                    border: "1px solid var(--border-default)",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 10
                                }}>
                                    <Icon name="Calculator" size={18} color="var(--text-accent)" />
                                    <span style={{
                                        fontSize: "0.82rem",
                                        fontWeight: 700,
                                        color: "var(--text-brand)",
                                        fontFamily: "monospace"
                                    }}>
                                        {info.formula}
                                    </span>
                                </div>

                                {/* Botón cerrar */}
                                <button
                                    onClick={() => setKpiExplicacion(null)}
                                    style={{
                                        alignSelf: "flex-end",
                                        padding: "10px 24px",
                                        borderRadius: 10,
                                        border: "none",
                                        background: "var(--gradient-1)",
                                        color: "#fff",
                                        fontWeight: 700,
                                        fontSize: "0.85rem",
                                        cursor: "pointer",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 8,
                                        transition: "all 0.15s"
                                    }}
                                >
                                    Entendido
                                </button>
                            </div>
                        </div>
                    )
                })()}

                <div style={{ height: 20 }} />

                {/* Cropper de la foto de una variación (mismo ratio que las fotos del producto) */}
                {cropVariacion && (
                    <ImageCropperModal
                        imageUrl={cropVariacion.url}
                        aspectRatio={relacionImagenNumero(relacionImagen)}
                        onCropComplete={completarFotoVariacion}
                        onCancel={cancelarCropVariacion}
                    />
                )}
            </div>
        </div>
    )
}
