// ==============================================================================
// src/components/estadisticas/crm/TabsCRM.tsx
// Barra de tabs internas del CRM (mismo patrón que Inventario / TabsGastos):
// primer nivel en pills arriba (Ventas/CRM/Historial) y segundo nivel como
// barra de tabs; las pills quedan reservadas para filtros y etiquetas.
// ==============================================================================

import Icon from "@/components/ui/Icon"
import type { SubTabCRM } from "./tipos"

const TABS: { id: SubTabCRM; label: string; icon: string }[] = [
    { id: "clientes", label: "Clientes", icon: "Users" },
    { id: "fidelizacion", label: "Fidelización", icon: "Coins" },
    { id: "valor", label: "Valor LTV", icon: "TrendingUp" },
]

interface Props {
    tab: SubTabCRM
    setTab: (tab: SubTabCRM) => void
}

export default function TabsCRM({ tab, setTab }: Props) {
    return (
        <div
            className="card"
            role="tablist"
            aria-label="Vistas del CRM"
            style={{ display: "flex", padding: 6, gap: 4, marginBottom: 16, flexWrap: "wrap" }}
        >
            {TABS.map(t => {
                const activo = tab === t.id
                return (
                    <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={activo}
                        onClick={() => setTab(t.id)}
                        style={{
                            display: "flex", alignItems: "center", justifyContent: "center",
                            flex: 1, minWidth: 94, padding: "9px 12px", gap: 8,
                            borderRadius: 10, border: "none", whiteSpace: "nowrap",
                            background: activo ? "var(--gradient-1)" : "transparent",
                            color: activo ? "#fff" : "var(--text-muted)",
                            fontWeight: 700, fontSize: "0.82rem", cursor: "pointer",
                            transition: "all 0.2s",
                        }}
                    >
                        <Icon name={t.icon as never} size={18} color={activo ? "#fff" : "var(--text-muted)"} />
                        {t.label}
                    </button>
                )
            })}
        </div>
    )
}
