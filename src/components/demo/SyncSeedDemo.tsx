"use client"
// ==============================================================================
// src/components/demo/SyncSeedDemo.tsx
// [TEMPORAL] Sincroniza automáticamente los cambios de la demo con la seed.
//
// Montado en AppShell solo en modo demo. Cada ~1.5 s lee las tablas editables
// (perfil, categorías, productos, variaciones, lotes, recetas), construye el
// snapshot y lo POSTea a /api/demo-seed. En `next dev` esa ruta escribe
// `seed.overrides.json` en el repo; en producción devuelve 404 y el
// componente se desactiva sin mostrar errores ni molestar al visitante.
// ==============================================================================

import { useEffect, useRef, useState } from "react"
import { abrirDB } from "@/lib/local/db"
import { obtenerModo } from "@/lib/local/modo"
import { capturarSeedDemo, serializarSnapshot } from "@/lib/local/demo/seed-sync"

type Estado = "inactivo" | "guardando" | "guardado" | "error"

export default function SyncSeedDemo() {
    const [estado, setEstado] = useState<Estado>("inactivo")
    const [disponible, setDisponible] = useState(false)
    const ultimoSerializado = useRef<string>("")
    const enviando = useRef(false)

    useEffect(() => {
        if (obtenerModo() !== "demo") return
        // La ruta /api/demo-seed solo existe en `next dev`: fuera de localhost
        // no se intenta (la demo de producción no hace peticiones de red).
        if (typeof window === "undefined" || !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) return
        let vivo = true
        let cancelado = false

        const tick = async () => {
            if (!vivo || cancelado || enviando.current) return
            try {
                // Si la demo aún no ha sembrado (sin perfil), no hay nada que enviar.
                const db = abrirDB()
                const perfil = await db.perfil.get(1)
                if (!perfil) return
                const snap = await capturarSeedDemo()
                if (!snap) return
                const serializado = serializarSnapshot(snap)
                if (serializado === ultimoSerializado.current) return
                enviando.current = true
                setEstado("guardando")
                const res = await fetch("/api/demo-seed", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: serializado,
                })
                if (res.status === 404 || res.status === 405) {
                    // Producción o build sin la ruta temporal: desactivar en silencio.
                    cancelado = true
                    if (vivo) { setEstado("inactivo"); setDisponible(false) }
                    return
                }
                if (!res.ok) throw new Error(`HTTP ${res.status}`)
                ultimoSerializado.current = serializado
                if (vivo) { setDisponible(true); setEstado("guardado") }
            } catch {
                if (vivo && disponible) setEstado("error")
            } finally {
                enviando.current = false
            }
        }

        const timer = window.setInterval(() => { void tick() }, 1500)
        void tick()
        return () => {
            vivo = false
            window.clearInterval(timer)
        }
    }, [disponible])

    if (!disponible) return null

    return (
        <div
            role="status"
            aria-live="polite"
            title="Modo desarrollo temporal: los cambios de la demo se guardan en seed.overrides.json"
            style={{
                position: "fixed",
                right: 14,
                bottom: "calc(68px + env(safe-area-inset-bottom, 0px))",
                zIndex: 300,
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "7px 11px",
                borderRadius: 999,
                background: "var(--surface-card)",
                border: "1px solid var(--border-default)",
                boxShadow: "var(--card-shadow)",
                color: estado === "error" ? "var(--status-error-text)" : "var(--text-primary)",
                fontSize: "0.72rem",
                fontWeight: 700,
                pointerEvents: "none",
            }}
        >
            <span style={{
                width: 7, height: 7, borderRadius: "50%",
                background: estado === "guardando" ? "var(--status-warning-main)" : estado === "error" ? "var(--status-error-main)" : "var(--status-success-main)",
            }} />
            {estado === "guardando" ? "Guardando en seed…" : estado === "error" ? "No se pudo guardar la seed" : "Seed demo guardada"}
        </div>
    )
}
