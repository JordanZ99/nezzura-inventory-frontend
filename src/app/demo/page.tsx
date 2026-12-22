"use client"
// ==============================================================================
// src/app/demo/page.tsx
// Entrada directa a la cuenta de ejemplo (enlace público /demo). Activa el
// modo demo (100 % en el navegador) y navega al POS con recarga completa.
// Ruta pública en middleware.ts: no requiere sesión Supabase.
// ==============================================================================

import { useEffect, useState } from "react"
import Link from "next/link"
import { entrarDemo } from "@/lib/local/demo"

export default function DemoPage() {
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        let vivo = true
        entrarDemo("/").catch(e => {
            if (vivo) setError(e instanceof Error ? e.message : "No se pudo preparar la demo.")
        })
        return () => { vivo = false }
    }, [])

    return (
        <div style={{
            minHeight: "100vh",
            background: "var(--gradient-bg-login)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            textAlign: "center",
            color: "#fff",
        }}>
            {error ? (
                <div style={{ maxWidth: 420 }}>
                    <h1 style={{ margin: "0 0 8px", fontSize: "1.15rem", fontWeight: 800 }}>No se pudo abrir la demo</h1>
                    <p style={{ margin: "0 0 16px", fontSize: "0.85rem", color: "rgba(255,255,255,0.8)" }}>
                        {error}
                    </p>
                    <Link href="/login" style={{ color: "#fff", fontWeight: 700, fontSize: "0.85rem" }}>
                        Volver al inicio de sesión
                    </Link>
                </div>
            ) : (
                <div>
                    <h1 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800 }}>Preparando la demo…</h1>
                    <p style={{ margin: "8px 0 0", fontSize: "0.8rem", color: "rgba(255,255,255,0.75)" }}>
                        Los datos de ejemplo se guardan solo en este navegador.
                    </p>
                </div>
            )}
        </div>
    )
}
