// ==============================================================================
// src/app/api/demo-seed/route.ts
// [TEMPORAL] Guarda los cambios de la demo en la seed (solo `next dev`).
//
// Recibe el snapshot capturado por SyncSeedDemo (perfil, categorías y
// productos) y lo escribe en src/lib/local/demo/seed.overrides.json. Ese JSON
// se importa en seed.ts y alimenta tanto `sembrarDemo` como el catálogo
// `/catalogo/demo`. En producción (Vercel) el filesystem es de solo lectura,
// así que la ruta responde 404 y el cliente lo ignora sin ruido.
// ==============================================================================

import { NextResponse } from "next/server"
import fs from "node:fs/promises"
import path from "node:path"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const MAX_BYTES = 8 * 1024 * 1024

function rutaOverrides(): string {
    return path.join(process.cwd(), "src", "lib", "local", "demo", "seed.overrides.json")
}

export async function POST(req: Request) {
    if (process.env.NODE_ENV !== "development") {
        return NextResponse.json({ ok: false, error: "Solo disponible en desarrollo" }, { status: 404 })
    }
    try {
        const body = await req.json() as {
            perfil?: unknown
            categorias?: unknown
            productos?: unknown
        }
        if (!body || typeof body !== "object" || !body.perfil ||
            !Array.isArray(body.categorias) || !Array.isArray(body.productos)) {
            return NextResponse.json({ ok: false, error: "Snapshot inválido" }, { status: 400 })
        }
        const snapshot = {
            perfil: body.perfil,
            categorias: body.categorias,
            productos: body.productos,
        }
        const texto = JSON.stringify(snapshot)
        if (texto.length > MAX_BYTES) {
            return NextResponse.json({ ok: false, error: "El snapshot excede 8 MB" }, { status: 413 })
        }

        const ruta = rutaOverrides()
        let actual: { version?: number; perfil?: unknown; categorias?: unknown; productos?: unknown } = {}
        try {
            actual = JSON.parse(await fs.readFile(ruta, "utf8"))
        } catch {
            actual = {}
        }
        if (actual.perfil && JSON.stringify({
            perfil: actual.perfil,
            categorias: actual.categorias,
            productos: actual.productos,
        }) === texto) {
            return NextResponse.json({ ok: true, changed: false, version: actual.version ?? 0 })
        }

        const version = (actual.version ?? 0) + 1
        const nuevo = { version, updatedAt: new Date().toISOString(), ...snapshot }
        await fs.writeFile(ruta, `${JSON.stringify(nuevo, null, 2)}\n`, "utf8")
        return NextResponse.json({ ok: true, changed: true, version, updatedAt: nuevo.updatedAt })
    } catch (e) {
        return NextResponse.json(
            { ok: false, error: e instanceof Error ? e.message : "No se pudo guardar la seed" },
            { status: 500 },
        )
    }
}
