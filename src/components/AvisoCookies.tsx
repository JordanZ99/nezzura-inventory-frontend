"use client"
// ==============================================================================
// src/components/AvisoCookies.tsx
// Aviso de cookies y almacenamiento local (no modal, compacto).
//
// Hoy la app solo usa cookies/almacenamiento ESENCIAL: sesión, tema, idioma,
// canasta, modo offline y estado local del POS. No hay analítica ni publicidad
// ni píxeles de terceros; por eso el aviso es informativo y honesto, sin
// inventar categorías opcionales. Si en el futuro se agrega analítica o
// marketing, este componente debe crecer a preferencias granulares y bloquear
// esos scripts hasta tener consentimiento.
//
// El aviso queda debajo del selector de idioma y del loader del catálogo
// (z-index menor) para no interferir con el primer escaneo del QR.
// ==============================================================================

import { useEffect, useState } from "react"
import Link from "next/link"

const CLAVE_CONSENTIMIENTO = "nezzura_cookies_consent_v1"
const COOKIE_CONSENTIMIENTO = "nezzura_cookies_consent"
const DURACION_COOKIE_SEGUNDOS = 60 * 60 * 24 * 365

function leerConsentimiento(): boolean {
    try {
        if (localStorage.getItem(CLAVE_CONSENTIMIENTO) === "1") return true
    } catch { /* almacenamiento bloqueado */ }
    try {
        if (typeof document !== "undefined") {
            return document.cookie
                .split(";")
                .some(parte => parte.trim() === `${COOKIE_CONSENTIMIENTO}=1`)
        }
    } catch { /* cookies bloqueadas */ }
    return false
}

function guardarConsentimiento(): void {
    try {
        localStorage.setItem(
            CLAVE_CONSENTIMIENTO,
            JSON.stringify({ version: 1, aceptado_en: new Date().toISOString() }),
        )
    } catch { /* almacenamiento bloqueado */ }
    try {
        if (typeof document === "undefined") return
        const seguro = typeof location !== "undefined" && location.protocol === "https:" ? "; secure" : ""
        document.cookie = `${COOKIE_CONSENTIMIENTO}=1; path=/; max-age=${DURACION_COOKIE_SEGUNDOS}; samesite=lax${seguro}`
    } catch { /* cookies bloqueadas */ }
}

export default function AvisoCookies() {
    const [visible, setVisible] = useState(false)

    useEffect(() => {
        if (!leerConsentimiento()) setVisible(true)
    }, [])

    if (!visible) return null

    const aceptar = () => {
        guardarConsentimiento()
        setVisible(false)
    }

    return (
        <div className="aviso-cookies" role="region" aria-label="Aviso de cookies">
            <p>
                Usamos cookies y almacenamiento local esenciales para mantener tu sesión,
                recordar idioma/tema y guardar tu canasta. No usamos publicidad ni rastreo
                de terceros.{" "}
                <Link href="/legal/cookies" className="aviso-cookies-link">
                    Política de cookies
                </Link>
            </p>
            <div className="aviso-cookies-acciones">
                <button type="button" className="aviso-cookies-btn" onClick={aceptar}>
                    Entendido
                </button>
            </div>
        </div>
    )
}
