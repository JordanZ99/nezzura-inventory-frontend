// ==============================================================================
// src/components/estadisticas/crm/TabsCRM.tsx
// Sub-navegación del CRM con el componente de pestañas único del panel (antes
// era una barra propia con role="tab" sin navegación por flechas).
// ==============================================================================

import Tabs from "@/components/ui/Tabs"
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
        <Tabs
            items={TABS.map(t => ({ id: t.id, label: t.label, icon: t.icon }))}
            value={tab}
            onChange={setTab}
            ariaLabel="Vistas del CRM"
            small
            style={{ marginBottom: 16 }}
        />
    )
}
