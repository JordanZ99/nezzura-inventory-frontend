"use client"
// ==============================================================================
// src/components/CatalogoCanasta.tsx
// Drawer de la canasta del catálogo público (migración 083): lista de items
// con pasos de cantidad, total y checkout SIN registro ni cobro — redacta el
// mensaje del pedido y dirige al chat que eligió el tenant:
//   - whatsapp:  wa.me con ?text= (mensaje completo, editable por el cliente)
//   - instagram: abre el DM del negocio y copia el mensaje al portapapeles
//     (Instagram no permite texto pre-cargado en DMs; el cliente lo pega)
// El teléfono/usuario salen de los datos de contacto del negocio (mig 043).
// ==============================================================================

import { useEffect, useState } from "react"
import Icon from "@/components/ui/Icon"
import { optimizarImagenCloudinary } from "@/lib/image-utils"
import { normalizarTelefono } from "@/lib/whatsapp"
import { fmtMoneda } from "@/lib/formato"
import { resolverUrlImagenCatalogo } from "@/lib/catalogo-utils"
import { useCanasta, claveItem, type ItemCanasta } from "@/hooks/useCanastaCatalogo"
import { useCatalogoI18n } from "@/contexts/IdiomaCatalogoContext"
import { esGiroRestaurante } from "@/lib/nombre-catalogo"
import type { ClaveTextoCatalogo } from "@/lib/i18n/catalogo"
import type { VariacionPublica } from "@/types"

type VariacionCanasta = Pick<VariacionPublica, "id" | "nombre" | "precio" | "stock">

interface Props {
    /** Nombre del negocio (título del catálogo): abre el mensaje DEFAULT */
    titulo: string
    contacto: {
        telefono: string
        instagram: string
    }
    destino: string  // 'whatsapp' | 'instagram'
    /** Apertura del pedido escrita por el tenant (mig 084). Vacía = saludo
     *  default con el título del catálogo, SIN emoji. */
    mensaje: string
    /** Variaciones DISPONIBLES por producto (de la data pública del catálogo):
     *  permite cambiar la variación de una línea desde el drawer. */
    variacionesPorProducto: Record<string, VariacionCanasta[]>
    /** Giro del negocio: "Menú" en restaurante para el texto del pedido. */
    giro?: string
    onClose: () => void
}

/** Las imágenes guardadas pueden ser rutas relativas del backend o del
 *  frontend: se resuelven igual que en el modal de producto (y se pide la
 *  miniatura w_100). */
function resolverImagen(url: string): string {
    return resolverUrlImagenCatalogo(url)
}

const fmt = (n: number) => fmtMoneda(n)

type TraductorCanasta = (clave: ClaveTextoCatalogo, vars?: Record<string, string | number>) => string

/** Cuerpo del mensaje del pedido (compartido por ambos destinos).
 *  apertura: texto del tenant o el saludo por defecto (sin emoji: emojis
 *  de saludo se ven mal en algunos dispositivos y quedaron fuera de marca). */
function textoPedido(
    apertura: string,
    items: ItemCanasta[],
    total: number,
    nota: string,
    giro: string | undefined,
    t: TraductorCanasta,
): string {
    const lineas = items.map(i =>
        `• ${i.cantidad}x ${i.producto}${i.variacion ? ` (${i.variacion})` : ""} — ${fmt(i.cantidad * i.precio)}`
    )
    const nombre = esGiroRestaurante(giro) ? t("canasta.nombre_menu") : t("canasta.nombre_catalogo")
    return (
        `${apertura}\n\n` +
        `${lineas.join("\n")}\n\n` +
        `${t("canasta.pedido_total", { total: fmt(total) })}\n\n` +
        // La nota del cliente viaja en el mensaje (ambos destinos)
        (nota.trim() ? `${t("canasta.pedido_nota", { nota: nota.trim() })}\n\n` : "") +
        t("canasta.pedido_pie", { nombre })
    )
}

export default function CatalogoCanasta({ titulo, contacto, destino, mensaje, variacionesPorProducto, giro, onClose }: Props) {
    const { items, cambiarCantidad, cambiarVariacion, quitar, vaciar, totalPrecio } = useCanasta()
    const { t } = useCatalogoI18n()
    // Aviso inline para el flujo Instagram (el mensaje se copia, no viaja en el link)
    const [aviso, setAviso] = useState("")
    // Nota libre del cliente para el pedido (viaja en el mensaje de ambos destinos)
    const [nota, setNota] = useState("")
    // Apertura del pedido: el texto del tenant manda; vacío = saludo default
    // con el nombre del catálogo (sin emoji, mig 084).
    const apertura = mensaje.trim() || t("canasta.saludo", { titulo })

    // ── Bottom sheet SOLO en pantalla chica ──
    // En móvil el drawer ancla al borde inferior (patrón natural de canasta).
    // En escritorio eso se ve cortado/pegado abajo: ahí se CENTRA como modal.
    // Mismo breakpoint y patrón que CatalogoModalProducto (esPantallaChica);
    // el initializer perezoso evita mismatch de SSR porque este componente
    // solo monta tras un click del usuario.
    const [esPantallaChica, setEsPantallaChica] = useState(
        () => typeof window !== "undefined" && window.matchMedia("(max-width: 639.98px)").matches
    )
    useEffect(() => {
        const mq = window.matchMedia("(max-width: 639.98px)")
        const actualizar = () => setEsPantallaChica(mq.matches)
        actualizar()
        mq.addEventListener("change", actualizar)
        return () => mq.removeEventListener("change", actualizar)
    }, [])

    const telefonoOk = Boolean(normalizarTelefono(contacto.telefono))
    const instagramOk = Boolean(contacto.instagram)
    // El botón de compra se habilita solo si hay canasta Y el destino tiene
    // sus datos llenos (sin teléfono no hay wa.me; sin usuario no hay DM).
    const puedeComprar = items.length > 0 && (destino === "instagram" ? instagramOk : telefonoOk)
    const sinDatos = destino === "instagram"
        ? t("canasta.sin_instagram")
        : t("canasta.sin_telefono")

    /** WhatsApp: el mensaje viaja completo en el link (?text=) */
    const comprarWhatsApp = () => {
        const tel = normalizarTelefono(contacto.telefono)
        if (!tel) return
        window.open(
            `https://wa.me/${tel}?text=${encodeURIComponent(textoPedido(apertura, items, totalPrecio, nota, giro, t))}`,
            "_blank", "noopener"
        )
    }

    /** Instagram: NO acepta texto pre-cargado en DMs. Se copia el pedido al
     *  portapapeles y se abre el chat; el cliente pega y envía. */
    const comprarInstagram = async () => {
        const texto = textoPedido(apertura, items, totalPrecio, nota, giro, t)
        try {
            await navigator.clipboard.writeText(texto)
            setAviso(t("canasta.aviso_instagram"))
        } catch {
            // Sin clipboard API (navegador viejo o permiso denegado): abrir de
            // todos modos el chat; el cliente puede copiar a mano del drawer.
            setAviso(t("canasta.aviso_sin_clipboard"))
        }
        // Si el tenant guardó una URL completa se respeta; si guardó @usuario
        // o usuario, se arma el deep link de DM oficial de Instagram.
        const ig = contacto.instagram.trim()
        const url = ig.startsWith("http")
            ? ig
            : `https://ig.me/m/${ig.replace(/^@/, "")}`
        window.open(url, "_blank", "noopener")
    }

    const comprar = () => (destino === "instagram" ? comprarInstagram() : comprarWhatsApp())

    return (
        <div
            style={{
                position: "fixed", inset: 0, zIndex: 10001,
                display: "flex",
                // Móvil: bottom sheet anclado abajo. Escritorio: modal centrado.
                alignItems: esPantallaChica ? "flex-end" : "center",
                justifyContent: "center",
                background: "rgba(0,0,0,0.6)",
                backdropFilter: "blur(4px)",
                WebkitBackdropFilter: "blur(4px)",
                padding: esPantallaChica ? 0 : 16,
            }}
            onClick={onClose}
        >
            <style>{`@keyframes canastaSube { from { transform: translateY(24px); opacity: 0 } to { transform: none; opacity: 1 } }`}</style>
            <div
                onClick={e => e.stopPropagation()}
                style={{
                    background: "var(--surface-card)",
                    width: "100%", maxWidth: 440,
                    maxHeight: "88vh", overflowY: "auto", scrollbarWidth: "none",
                    // Bottom sheet en móvil (solo top redondeado); modal completo en escritorio
                    borderTopLeftRadius: 20, borderTopRightRadius: 20,
                    borderBottomLeftRadius: esPantallaChica ? 0 : 20,
                    borderBottomRightRadius: esPantallaChica ? 0 : 20,
                    boxShadow: "0 -12px 60px rgba(0,0,0,0.4)",
                    animation: "canastaSube 0.22s ease-out",
                }}
            >
                {/* Header */}
                <div style={{
                    display: "flex", alignItems: "center", gap: 10,
                    padding: "14px 16px",
                    borderBottom: "1px solid var(--border-subtle)",
                    position: "sticky", top: 0, background: "var(--surface-card)",
                }}>
                    <Icon name="ShoppingBasket" size={20} color="var(--text-accent)" />
                    <p style={{ margin: 0, fontWeight: 800, fontSize: "0.95rem", color: "var(--text-primary)", flex: 1 }}>
                        {t("canasta.tu_canasta")}
                    </p>
                    {items.length > 0 && (
                        <button
                            onClick={vaciar}
                            style={{
                                border: "none", background: "transparent", cursor: "pointer",
                                fontSize: "0.75rem", fontWeight: 700, color: "var(--text-secondary)",
                                padding: "4px 8px", borderRadius: 8,
                            }}
                        >
                            {t("comun.vaciar")}
                        </button>
                    )}
                    <button
                        onClick={onClose}
                        aria-label={t("comun.cerrar")}
                        style={{
                            width: 32, height: 32, borderRadius: "50%",
                            border: "none", background: "var(--bg)",
                            color: "var(--text-secondary)", cursor: "pointer",
                            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                        }}
                    >
                        <Icon name="X" size={18} />
                    </button>
                </div>

                {/* Lista de items */}
                {items.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "48px 24px", color: "var(--text-secondary)" }}>
                        <Icon name="ShoppingBasket" size={44} color="var(--border-subtle)" />
                        <p style={{ margin: "12px 0 0", fontSize: "0.9rem", fontWeight: 600 }}>
                            {t("canasta.vacia")}
                        </p>
                        <p style={{ margin: "4px 0 0", fontSize: "0.8rem" }}>
                            {t("canasta.vacia_hint")}
                        </p>
                    </div>
                ) : (
                    <div style={{ padding: "8px 16px" }}>
                        {items.map(item => {
                            const clave = claveItem(item)
                            return (
                                <div key={clave} style={{
                                    display: "flex", alignItems: "center", gap: 12,
                                    padding: "12px 0",
                                    borderBottom: "1px solid var(--border-subtle)",
                                }}>
                                    {/* Miniatura (si el item trae foto) */}
                                    {item.imagen && item.imagen !== "No hay foto" ? (
                                        <img
                                            src={optimizarImagenCloudinary(resolverImagen(item.imagen), 100)}
                                            alt=""
                                            style={{
                                                width: 48, height: 48, borderRadius: 10,
                                                objectFit: "cover", flexShrink: 0,
                                                background: "var(--bg)",
                                            }}
                                            onError={e => { e.currentTarget.style.display = "none" }}
                                        />
                                    ) : (
                                        <div style={{
                                            width: 48, height: 48, borderRadius: 10, flexShrink: 0,
                                            background: "var(--bg)", display: "flex",
                                            alignItems: "center", justifyContent: "center", opacity: 0.4,
                                        }}>
                                            <Icon name="Package" size={20} color="var(--text-secondary)" />
                                        </div>
                                    )}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <p style={{
                                            margin: 0, fontWeight: 700, fontSize: "0.85rem",
                                            color: "var(--text-primary)",
                                            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                                        }}>
                                            {item.producto}
                                        </p>
                                        {item.variacion && (
                                            <p style={{ margin: "1px 0 0", fontSize: "0.72rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                                                {item.variacion}
                                            </p>
                                        )}
                                        <p style={{ margin: "2px 0 0", fontSize: "0.8rem", fontWeight: 700, color: "var(--text-brand)" }}>
                                            {fmt(item.precio)}{item.sufijo_precio ? ` ${item.sufijo_precio}` : ""}
                                        </p>
                                        {/* Cambiar variación desde el drawer (mig 083):
                                            mini-píldoras con las variaciones DISPONIBLES
                                            del producto (vienen de la data pública). Tap =
                                            mueve la cantidad a esa variación (fusiona si
                                            ya existe su línea). */}
                                        {(variacionesPorProducto[item.producto] || []).length > 0 && (
                                            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 5 }}>
                                                {variacionesPorProducto[item.producto].map(v => {
                                                    const activa = v.nombre === item.variacion
                                                    const lista = variacionesPorProducto[item.producto]
                                                    const agotada = lista.some(x => x.stock !== undefined) && (v.stock ?? 0) <= 0
                                                    return (
                                                        <button
                                                            key={v.id}
                                                            onClick={e => { e.stopPropagation(); if (!activa && !agotada) cambiarVariacion(clave, { nombre: v.nombre, precio: v.precio }) }}
                                                            disabled={agotada}
                                                            style={{
                                                                padding: "3px 9px", borderRadius: 999,
                                                                border: `1px solid ${activa ? "var(--border-accent)" : "var(--border-subtle)"}`,
                                                                background: activa ? "var(--primary-soft)" : "var(--surface-sunken)",
                                                                color: agotada ? "var(--text-secondary)" : "var(--text-primary)",
                                                                fontWeight: 700, fontSize: "0.64rem",
                                                                cursor: agotada ? "not-allowed" : "pointer",
                                                                opacity: agotada ? 0.55 : 1,
                                                                transition: "all 0.15s",
                                                            }}
                                                        >
                                                            {v.nombre} {fmtMoneda(v.precio)}
                                                        </button>
                                                    )
                                                })}
                                            </div>
                                        )}
                                    </div>
                                    {/* Pasos de cantidad + quitar */}
                                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                                        <button
                                            onClick={() => cambiarCantidad(clave, item.cantidad - 1)}
                                            aria-label={t("canasta.quitar_uno")}
                                            style={{
                                                width: 28, height: 28, borderRadius: 8,
                                                border: "1px solid var(--border-subtle)",
                                                background: "var(--surface-sunken)", color: "var(--text-primary)",
                                                cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                                            }}
                                        >
                                            <Icon name="Minus" size={14} />
                                        </button>
                                        <span style={{ minWidth: 20, textAlign: "center", fontWeight: 800, fontSize: "0.9rem", color: "var(--text-primary)" }}>
                                            {item.cantidad}
                                        </span>
                                        <button
                                            onClick={() => cambiarCantidad(clave, item.cantidad + 1)}
                                            aria-label={t("canasta.agregar_uno")}
                                            style={{
                                                width: 28, height: 28, borderRadius: 8,
                                                border: "1px solid var(--border-subtle)",
                                                background: "var(--surface-sunken)", color: "var(--text-primary)",
                                                cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                                            }}
                                        >
                                            <Icon name="Plus" size={14} />
                                        </button>
                                        <button
                                            onClick={() => quitar(clave)}
                                            aria-label={t("canasta.eliminar")}
                                            style={{
                                                width: 28, height: 28, borderRadius: 8,
                                                border: "none", background: "transparent",
                                                color: "#ef4444", cursor: "pointer",
                                                display: "flex", alignItems: "center", justifyContent: "center",
                                            }}
                                        >
                                            <Icon name="Trash2" size={15} />
                                        </button>
                                    </div>
                                </div>
                            )
                        })}

                        {/* Total */}
                        <div style={{
                            display: "flex", justifyContent: "space-between", alignItems: "center",
                            padding: "14px 0",
                        }}>
                            <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: 0.6 }}>
                                {t("canasta.total")}
                            </span>
                            <span style={{ fontSize: "1.3rem", fontWeight: 800, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                                {fmt(totalPrecio)}
                            </span>
                        </div>

                        {/* Aviso del flujo Instagram (mensaje copiado) o falta de datos */}
                        {aviso && (
                            <p style={{
                                margin: "0 0 10px", padding: "10px 12px", borderRadius: 10,
                                background: "var(--primary-soft)", color: "var(--text-brand)",
                                fontSize: "0.78rem", fontWeight: 600, lineHeight: 1.5,
                            }}>
                                {aviso}
                            </p>
                        )}
                        {!puedeComprar && items.length > 0 && !aviso && (
                            <p style={{
                                margin: "0 0 10px", padding: "10px 12px", borderRadius: 10,
                                background: "rgba(245,158,11,0.12)", color: "#b45309",
                                fontSize: "0.78rem", fontWeight: 600, lineHeight: 1.5,
                            }}>
                                {sinDatos}
                            </p>
                        )}

                        {/* Nota del cliente para el pedido (viaja en el mensaje) */}
                        <textarea
                            value={nota}
                            onChange={e => setNota(e.target.value.slice(0, 500))}
                            placeholder={t("canasta.nota_placeholder")}
                            rows={2}
                            maxLength={500}
                            style={{
                                width: "100%", boxSizing: "border-box",
                                padding: "10px 12px", marginBottom: 10,
                                border: "1px solid var(--border-subtle)", borderRadius: 10,
                                background: "var(--bg)", color: "var(--text-primary)",
                                fontFamily: "inherit", fontSize: "0.8rem", fontWeight: 500,
                                resize: "none", outline: "none",
                            }}
                        />

                        {/* Comprar */}
                        <button
                            onClick={comprar}
                            disabled={!puedeComprar}
                            style={{
                                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                                width: "100%", padding: "13px 16px", marginBottom: 16,
                                border: "none", borderRadius: 14,
                                background: puedeComprar ? "var(--accent-fill)" : "var(--border-subtle)",
                                color: puedeComprar ? "var(--text-on-brand)" : "var(--text-secondary)",
                                fontWeight: 800, fontSize: "0.9rem",
                                cursor: puedeComprar ? "pointer" : "not-allowed",
                                transition: "filter 0.15s",
                            }}
                        >
                            <Icon name={destino === "instagram" ? "Camera" : "MessageCircle"} size={18} />
                            {t("canasta.pedir_por", { destino: destino === "instagram" ? "Instagram" : "WhatsApp" })}
                        </button>
                    </div>
                )}
            </div>
        </div>
    )
}
