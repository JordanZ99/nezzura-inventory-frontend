"use client"
// ==============================================================================
// src/app/oauth/consent/page.tsx
// Pantalla de consentimiento OAuth 2.1 para el conector MCP: la abre el
// navegador cuando ChatGPT/Claude redirige a /oauth/authorize. El dueño inicia
// sesión con Supabase (si no la tiene), elige qué roles tendrá esa conexión y
// autoriza. Al aprobar, el backend emite un code y se redirige a la app del
// agente (redirect_uri) con code + state.
// ==============================================================================

import { Suspense, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CargandoBloque, CargandoPantalla, LoaderInline } from "@/components/ui/Loader"
import { GuardSoloNube } from "@/components/ui/GuardSoloNube"
import { BASE_URL, ROLES_CLAVE, ROLES_ORDEN } from "@/lib/api"
import { getAuthHeaders } from "@/lib/api/client"
import { supabase } from "@/lib/supabase"

function Consentimiento() {
    const params = useSearchParams()
    const clientId = params.get("client_id") || ""
    const clientName = params.get("client_name") || "Cliente MCP"
    const redirectUri = params.get("redirect_uri") || ""
    const scope = params.get("scope") || "mcp"
    const state = params.get("state") || ""
    const codeChallenge = params.get("code_challenge") || ""
    const codeChallengeMethod = params.get("code_challenge_method") || "S256"
    const resource = params.get("resource") || ""

    const [cargando, setCargando] = useState(true)
    const [token, setToken] = useState<string | null>(null)
    const [roles, setRoles] = useState<string[]>(["publicador"])
    const [verCostos, setVerCostos] = useState(false)
    const [ocupado, setOcupado] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [loginHref, setLoginHref] = useState("/login")

    useEffect(() => {
        if (typeof window !== "undefined") {
            const actual = window.location.pathname + window.location.search
            setLoginHref(`/login?next=${encodeURIComponent(actual)}`)
        }
        supabase.auth.getSession().then(({ data }) => {
            setToken(data.session?.access_token ?? null)
            setCargando(false)
        })
    }, [])

    function alternarRol(rol: string) {
        setRoles(prev => prev.includes(rol) ? prev.filter(r => r !== rol) : [...prev, rol])
    }

    async function aprobar() {
        if (!token) return
        if (roles.length === 0) {
            setError("Elige al menos un rol para esta conexión.")
            return
        }
        setOcupado(true)
        setError(null)
        try {
            // La aprobación exige JWT + (con modo empleados) sesión de empleado
            // del propietario: getAuthHeaders adjunta X-Empleado-Sesion si hay
            // una sesión activa en esta tablet. Nunca se manda como anon.
            const authHeaders = await getAuthHeaders()
            const res = await fetch(`${BASE_URL}/oauth/authorize/approve`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...authHeaders,
                },
                body: JSON.stringify({
                    client_id: clientId,
                    redirect_uri: redirectUri,
                    scope,
                    state: state || null,
                    code_challenge: codeChallenge,
                    code_challenge_method: codeChallengeMethod,
                    resource: resource || null,
                    roles,
                    ver_costos: verCostos,
                }),
            })
            const data = await res.json()
            if (!res.ok || !data.redirect_url) {
                if (res.status === 401 || res.status === 403) {
                    throw new Error(
                        data.detail === "SESION_EMPLEADO_REQUERIDA"
                            ? "Esta tablet necesita una sesión de empleado del dueño para autorizar la conexión. Entra con tu PIN en el gestor y vuelve a intentarlo."
                            : data.detail || data.error_description || "Solo el propietario puede autorizar conexiones MCP"
                    )
                }
                throw new Error(data.error_description || data.detail || "No se pudo autorizar la conexión")
            }
            window.location.href = data.redirect_url
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : "Error al autorizar")
            setOcupado(false)
        }
    }

    async function denegar() {
        setOcupado(true)
        setError(null)
        try {
            const res = await fetch(`${BASE_URL}/oauth/authorize/deny`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    client_id: clientId,
                    redirect_uri: redirectUri,
                    state: state || null,
                }),
            })
            const data = await res.json()
            if (data.redirect_url) {
                window.location.href = data.redirect_url
                return
            }
            throw new Error(data.error_description || "No se pudo denegar")
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : "Error al denegar")
            setOcupado(false)
        }
    }

    const faltaInfo = !clientId || !redirectUri || !codeChallenge

    return (
        <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "var(--bg-main, #0f1115)" }}>
            <div className="card" style={{ width: "100%", maxWidth: 520, padding: "22px 24px", display: "flex", flexDirection: "column", gap: 12 }}>
                <h1 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
                    Autorizar a {clientName}
                </h1>
                <p style={{ margin: 0, fontSize: "0.78rem", color: "var(--text-muted)", lineHeight: 1.5 }}>
                    <strong>{clientName}</strong> quiere conectarse a tu gestor de inventario
                    como agente MCP. Elige qué trabajo podrá hacer; podrás revocarlo cuando
                    quieras desde Ajustes → Negocio → Conectar mi IA.
                </p>
                {!cargando && !token && (
                    <div style={{ padding: "10px 12px", borderRadius: 8, background: "var(--bg-card2)", border: "1px solid var(--border-primary)" }}>
                        <p style={{ margin: "0 0 8px", fontSize: "0.76rem" }}>
                            Necesitas iniciar sesión en el gestor para autorizar esta conexión.
                        </p>
                        <a href={loginHref} className="btn-primary" style={{ display: "inline-block", padding: "7px 14px", borderRadius: 8, fontSize: "0.75rem", textDecoration: "none" }}>
                            Iniciar sesión
                        </a>
                    </div>
                )}
                {faltaInfo && (
                    <p style={{ margin: 0, fontSize: "0.75rem", color: "#b71c1c", fontWeight: 700 }}>
                        Faltan datos en la solicitud OAuth (client_id, redirect_uri o PKCE).
                    </p>
                )}
                {token && !faltaInfo && (
                    <>
                        <div>
                            <p style={{ margin: "0 0 6px", fontSize: "0.7rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--text-muted)" }}>
                                Roles de esta conexión
                            </p>
                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                {ROLES_ORDEN.map(rol => {
                                    const info = ROLES_CLAVE[rol]
                                    const activo = roles.includes(rol)
                                    return (
                                        <label key={rol} style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "7px 9px", borderRadius: 8, border: "1px solid var(--border-primary)", background: activo ? "var(--bg-card2)" : "transparent", cursor: "pointer" }}>
                                            <input type="checkbox" checked={activo} onChange={() => alternarRol(rol)} style={{ marginTop: 2 }} />
                                            <span>
                                                <span style={{ display: "block", fontSize: "0.76rem", fontWeight: 800 }}>
                                                    {info.nombre}
                                                    {info.escritura && (
                                                        <span style={{ marginLeft: 6, fontSize: "0.58rem", fontWeight: 800, color: "#b71c1c" }}>ESCRITURA</span>
                                                    )}
                                                </span>
                                                <span style={{ display: "block", fontSize: "0.66rem", color: "var(--text-muted)", lineHeight: 1.35 }}>
                                                    {info.descripcion}
                                                </span>
                                            </span>
                                        </label>
                                    )
                                })}
                            </div>
                        </div>
                        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.72rem", fontWeight: 700, cursor: "pointer" }}>
                            <input type="checkbox" checked={verCostos} onChange={e => setVerCostos(e.target.checked)} />
                            Permitir ver costos internos y márgenes
                        </label>
                        {error && (
                            <p style={{ margin: 0, fontSize: "0.74rem", color: "#b71c1c", fontWeight: 700 }}>{error}</p>
                        )}
                        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
                            <button type="button" disabled={ocupado} onClick={denegar} className="btn-secondary" style={{ padding: "7px 14px", fontSize: "0.74rem" }}>
                                Denegar
                            </button>
                            <button type="button" disabled={ocupado} onClick={aprobar} className="btn-primary" style={{ padding: "7px 16px", fontSize: "0.74rem" }}>
                                {ocupado ? <LoaderInline mensaje="Autorizando…" size={13} /> : "Autorizar conexión"}
                            </button>
                        </div>
                    </>
                )}
                {cargando && (
                    <CargandoBloque mensaje="Cargando…" tamano="sm" compacto style={{ padding: "8px 0" }} />
                )}
                {error && !token && (
                    <p style={{ margin: 0, fontSize: "0.74rem", color: "#b71c1c", fontWeight: 700 }}>{error}</p>
                )}
            </div>
        </div>
    )
}

export default function OAuthConsentPage() {
    return (
        <Suspense fallback={<CargandoPantalla mensaje="Cargando…" fondo="var(--bg-app)" colorTexto="var(--text-main)" />}>
            <GuardSoloNube titulo="Conectar tu IA (MCP)">
                <Consentimiento />
            </GuardSoloNube>
        </Suspense>
    )
}
