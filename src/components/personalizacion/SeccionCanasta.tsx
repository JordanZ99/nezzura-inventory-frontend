// ==============================================================================
// src/components/personalizacion/SeccionCanasta.tsx
// Sección "Canasta de pedidos" (migración 083): activar la canasta en el
// catálogo público y elegir a dónde se dirige el checkout (WhatsApp con el
// mensaje pre-armado, o Instagram con el mensaje copiado al portapapeles).
// ==============================================================================

import Icon from "@/components/ui/Icon"
import SeccionHeader from "@/components/ui/SeccionHeader"
import Switch from "@/components/ui/Switch"
import { useNombreCatalogo } from "@/hooks/useNombreCatalogo"
import type { PropsSeccionConfig } from "./tipos"

export function SeccionCanasta({ catalogoConfig, setCatalogoConfig, autoguardar, autoguardarDebounce, campoGuardando, renderGuardado }: PropsSeccionConfig) {
    const { nombreMin } = useNombreCatalogo()
    const destino = catalogoConfig?.canasta_destino || "whatsapp"
    // Sin los datos del destino no hay a quién dirigir el chat: avisamos en la
    // sección (el catálogo igual muestra el botón deshabilitado con el mismo aviso).
    const faltaTelefono = destino === "whatsapp" && !catalogoConfig?.telefono
    const faltaInstagram = destino === "instagram" && !catalogoConfig?.instagram

    return (
        <>
            <SeccionHeader icono="ShoppingBasket" titulo="Canasta de pedidos" />

            {/* Activar canasta */}
            <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "14px 16px", background: "var(--surface-sunken)", borderRadius: 12,
            }}>
                <div>
                    <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)" }}>Activar canasta</span>
                    <p style={{ margin: "2px 0 0", fontSize: "0.72rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                        Tus clientes guardan productos en una canasta (se guarda en SU navegador, por {nombreMin}) y te los piden por chat.
                    </p>
                    {renderGuardado("canasta_activada")}
                </div>
                <Switch
                    checked={!!catalogoConfig?.canasta_activada}
                    onChange={() => {
                        const nuevo = !catalogoConfig?.canasta_activada
                        setCatalogoConfig(prev => prev ? { ...prev, canasta_activada: nuevo } : prev)
                        autoguardar("canasta_activada", { canasta_activada: nuevo })
                    }}
                />
            </div>

            {/* Destino del checkout */}
            <div style={{
                padding: "14px 16px", background: "var(--surface-sunken)", borderRadius: 12,
                opacity: catalogoConfig?.canasta_activada ? 1 : 0.5,
                pointerEvents: catalogoConfig?.canasta_activada ? "auto" : "none",
            }}>
                <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)" }}>¿A dónde quieren pedirte?</span>
                <p style={{ margin: "2px 0 10px", fontSize: "0.72rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                    WhatsApp abre el chat con el pedido ya escrito. Instagram abre tu mensaje directo y copia el pedido al portapapeles (Instagram no permite pre-llenar el mensaje).
                </p>
                {renderGuardado("canasta_destino")}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {([
                        { valor: "whatsapp", etiqueta: "WhatsApp", icono: "MessageCircle", falta: faltaTelefono, aviso: "Falta tu teléfono en Datos del negocio" },
                        { valor: "instagram", etiqueta: "Instagram", icono: "Camera", falta: faltaInstagram, aviso: "Falta tu Instagram en Datos del negocio" },
                    ] as const).map(op => {
                        const activo = destino === op.valor
                        return (
                            <div key={op.valor} style={{ flex: "1 1 140px" }}>
                                <button
                                    onClick={() => {
                                        setCatalogoConfig(prev => prev ? { ...prev, canasta_destino: op.valor } : prev)
                                        autoguardar("canasta_destino", { canasta_destino: op.valor })
                                    }}
                                    style={{
                                        display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                                        width: "100%", padding: "10px 14px",
                                        background: activo ? "var(--accent-fill)" : "var(--surface-card)",
                                        color: activo ? "var(--text-on-brand)" : "var(--text-primary)",
                                        border: "1px solid var(--border-default)",
                                        borderRadius: 12,
                                        fontSize: "0.8rem", fontWeight: 700,
                                        cursor: "pointer", transition: "all 0.15s",
                                    }}
                                >
                                    <Icon name={op.icono} size={16} />
                                    {op.etiqueta}
                                </button>
                                {activo && op.falta && (
                                    <p style={{ margin: "6px 0 0", fontSize: "0.68rem", color: "#b45309", fontWeight: 700 }}>
                                        {op.aviso}
                                    </p>
                                )}
                            </div>
                        )
                    })}
                </div>
            </div>

            {/* Mensaje de apertura del pedido (mig 084): texto libre que abre el
                mensaje que el cliente envía. Con debounce (es texto). */}
            <div style={{
                padding: "14px 16px", background: "var(--surface-sunken)", borderRadius: 12,
                opacity: catalogoConfig?.canasta_activada ? 1 : 0.5,
                pointerEvents: catalogoConfig?.canasta_activada ? "auto" : "none",
            }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--text-primary)" }}>Mensaje del pedido</span>
                    {renderGuardado("canasta_mensaje")}
                </div>
                <p style={{ margin: "2px 0 8px", fontSize: "0.72rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                    Así empieza el mensaje con el que tus clientes te piden. Los productos, el total y su nota se agregan solos después.
                </p>
                <textarea
                    value={catalogoConfig?.canasta_mensaje ?? ""}
                    onChange={e => {
                        const valor = e.target.value.slice(0, 300)
                        setCatalogoConfig(prev => prev ? { ...prev, canasta_mensaje: valor } : prev)
                        autoguardarDebounce("canasta_mensaje", () => ({ canasta_mensaje: valor }))
                    }}
                    rows={2}
                    maxLength={300}
                    placeholder={`Ej: ¡Hola ${catalogoConfig?.titulo || "tu negocio"}! Quiero hacer un pedido:`}
                    style={{
                        width: "100%", boxSizing: "border-box",
                        padding: "10px 12px",
                        border: "1px solid var(--border-default)", borderRadius: 10,
                        background: "var(--surface-card)", color: "var(--text-primary)",
                        fontFamily: "inherit", fontSize: "0.8rem", resize: "none", outline: "none",
                    }}
                />
                <p style={{ margin: "6px 0 0", fontSize: "0.68rem", color: "var(--text-secondary)", fontWeight: 500 }}>
                    Vacío = saludo por defecto: <b>¡Hola {catalogoConfig?.titulo || "…"}! Quiero hacer un pedido:</b>
                </p>
            </div>
        </>
    )
}
