"use client"
// ==============================================================================
// src/app/login/page.tsx
// Pantalla de acceso con glassmorphism sobre el gradiente --gradient-login.
// ==============================================================================

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Capacitor } from "@capacitor/core"
import { supabase } from "@/lib/supabase"
import { urlActualDesarrollo } from "@/lib/config"
import { entrarDemo } from "@/lib/local/demo"
import { limpiarBanderaEmpleado } from "@/lib/sesion-empleado"
import Icon from "@/components/ui/Icon"
import { LoaderInline } from "@/components/ui/Loader"
import BorderGlow from "@/components/ui/BorderGlow"

export default function LoginPage() {
    const router = useRouter()
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [rememberMe, setRememberMe] = useState(true)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [showPass, setShowPass] = useState(false)
    const [entrandoDemo, setEntrandoDemo] = useState(false)
    const [resetOpen, setResetOpen] = useState(false)
    const [resetEmail, setResetEmail] = useState("")
    const [resetLoading, setResetLoading] = useState(false)
    const [resetSent, setResetSent] = useState(false)
    const [resetError, setResetError] = useState<string | null>(null)
    // La demo es solo web: en la app Capacitor se oculta el acceso para no
    // sembrar ~1,500 tickets en SQLite nativo ni exponer una ruta web-only.
    const [esNativo, setEsNativo] = useState(false)
    useEffect(() => { setEsNativo(Capacitor.isNativePlatform()) }, [])

    // Cuenta de ejemplo: no usa Supabase; la demo se siembra en IndexedDB y
    // se navega a "/" con recarga completa para montar todo en modo demo.
    async function handleDemo() {
        if (entrandoDemo) return
        setEntrandoDemo(true)
        setError(null)
        try {
            await entrarDemo("/")
        } catch (e) {
            setError(e instanceof Error ? e.message : "No se pudo abrir la demo.")
            setEntrandoDemo(false)
        }
    }

    async function handleReset(e: React.FormEvent) {
        e.preventDefault()
        setResetLoading(true)
        setResetError(null)
        setResetSent(false)

        // El correo de recuperación debe caer EN NUESTRA pantalla /restablecer
        // (que consume el token y fija la contraseña nueva); sin redirectTo,
        // Supabase manda al usuario al default del proyecto y el flujo muere
        // en el login (bug del 2-11-2026: Jared jamás llegó al formulario).
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(resetEmail, {
            redirectTo: urlActualDesarrollo("/restablecer"),
        })

        if (resetErr) {
            setResetError(resetErr.message)
        } else {
            setResetSent(true)
        }
        setResetLoading(false)
    }

    async function handleLogin(e: React.FormEvent) {
        e.preventDefault()
        setLoading(true)
        // Verificación de seguridad de variables
        if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
            setError("Error técnico: Faltan las variables de entorno de Supabase.")
            setLoading(false)
            return
        }

        const { error: authError } = await supabase.auth.signInWithPassword({ email, password })

        if (authError) {
            // Mostramos el mensaje real de Supabase para saber qué pasa (ej: "Email not confirmed")
            setError(authError.message === "Invalid login credentials"
                ? "Correo o contraseña incorrectos."
                : authError.message)
            setLoading(false)
            return
        }

        // Si el usuario no quiere mantener sesión, la configuramos como efímera
        if (!rememberMe) {
            await supabase.auth.updateUser({})
            // El token igual se usa, pero el usuario debe reloguearse al volver
        }

        // Si el navegador venía del flujo de empleado, el dueño manda: se
        // limpia la bandera para que EmpleadoProvider resuelva la sesión
        // Supabase recién creada.
        limpiarBanderaEmpleado()
        // ?next=... vuelve al consentimiento OAuth (u otra ruta interna) tras
        // iniciar sesión; solo rutas relativas seguras.
        let destino = "/"
        try {
            const next = new URLSearchParams(window.location.search).get("next")
            if (next && next.startsWith("/") && !next.startsWith("//")) destino = next
        } catch { /* noop */ }
        router.replace(destino)
    }

    return (
        <div style={{
            minHeight: "100vh",
            background: "var(--gradient-bg-login)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            position: "relative",
            overflow: "hidden",
        }}>
            {/* Orbes decorativos */}
            <div style={{
                position: "absolute", top: "-80px", right: "-80px",
                width: 320, height: 320,
                background: "rgba(255,255,255,0.08)",
                borderRadius: "50%",
                filter: "blur(40px)",
                pointerEvents: "none",
            }} />
            <div style={{
                position: "absolute", bottom: "-60px", left: "-60px",
                width: 260, height: 260,
                background: "rgba(255,255,255,0.06)",
                borderRadius: "50%",
                filter: "blur(32px)",
                pointerEvents: "none",
            }} />

            {/* Card de login */}
            <BorderGlow
                className="w-full max-w-[420px]"
                glowColor="256 80 70"
                glowIntensity={10}
                glowRadius={80}
                backgroundColor="var(--gradient-login)"
                borderRadius={24}
                animated={true}
                edgeSensitivity={10}
                colors={['#6841d2', '#c084fc', '#f472b6']}
            >
                <div style={{
                    background: "rgba(255,255,255,0.15)",
                    backdropFilter: "blur(24px)",
                    WebkitBackdropFilter: "blur(24px)",
                    border: "1.5px solid rgba(255,255,255,0.3)",
                    borderRadius: 24,
                    padding: "40px 36px",
                    //boxShadow: "0 24px 64px rgba(104, 65, 210, 0.25), 0 1px 0 rgba(255,255,255,0.4) inset",
                    //animation: "fadeUp 0.45s ease both",
                }}>
                    {/* Logo + Título */}
                    <div style={{ textAlign: "center", marginBottom: 32 }}>
                        <div style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            background: "rgba(255,255,255,0.25)",
                            borderRadius: "50%",
                            width: 72, height: 72,
                            marginBottom: 16,
                            boxShadow: "0 4px 20px rgba(104,65,210,0.2)",
                        }}>
                            <img src="/logo.png" alt="Nezzura Digital"
                                style={{ width: 52, height: 52, borderRadius: "50%", objectFit: "contain" }}
                            />
                        </div>
                        <h1 style={{
                            margin: 0,
                            fontFamily: "var(--font-gestor-display)",
                            fontSize: "1.9rem",
                            fontWeight: 700,
                            color: "#fff",
                            letterSpacing: 0.3,
                        }}>
                            Nezzura Digital
                        </h1>
                        <p style={{
                            margin: "6px 0 0",
                            fontSize: "0.82rem",
                            color: "rgba(255,255,255,0.75)",
                            fontWeight: 500,
                        }}>
                            Inicia sesión para gestionar tu inventario
                        </p>
                    </div>

                    {/* Formulario */}
                    <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                        {/* Email */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <label style={{
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                color: "rgba(255,255,255,0.85)",
                                textTransform: "uppercase",
                                letterSpacing: 0.8,
                            }}>
                                Correo electrónico
                            </label>
                            <div style={{ position: "relative" }}>
                                <input
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    value={email}
                                    onChange={e => setEmail(e.target.value)}
                                    placeholder="correo@ejemplo.com"
                                    style={{
                                        width: "100%",
                                        background: "rgba(255,255,255,0.18)",
                                        border: "1.5px solid rgba(255,255,255,0.35)",
                                        borderRadius: 12,
                                        padding: "11px 14px 11px 42px",
                                        fontSize: "0.9rem",
                                        color: "#fff",
                                        outline: "none",
                                        transition: "border-color 0.2s, box-shadow 0.2s",
                                    }}
                                    onFocus={e => {
                                        e.target.style.borderColor = "rgba(255,255,255,0.7)"
                                        e.target.style.boxShadow = "0 0 0 3px rgba(255,255,255,0.15)"
                                    }}
                                    onBlur={e => {
                                        e.target.style.borderColor = "rgba(255,255,255,0.35)"
                                        e.target.style.boxShadow = "none"
                                    }}
                                />
                                <div style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}>
                                    <Icon name="Mail" size={16} color="rgba(255,255,255,0.6)" />
                                </div>
                            </div>
                        </div>

                        {/* Contraseña */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            <label style={{
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                color: "rgba(255,255,255,0.85)",
                                textTransform: "uppercase",
                                letterSpacing: 0.8,
                            }}>
                                Contraseña
                            </label>
                            <div style={{ position: "relative" }}>
                                <input
                                    id="password"
                                    type={showPass ? "text" : "password"}
                                    autoComplete="current-password"
                                    required
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    style={{
                                        width: "100%",
                                        background: "rgba(255,255,255,0.18)",
                                        border: "1.5px solid rgba(255,255,255,0.35)",
                                        borderRadius: 12,
                                        padding: "11px 42px 11px 42px",
                                        fontSize: "0.9rem",
                                        color: "#fff",
                                        outline: "none",
                                        transition: "border-color 0.2s, box-shadow 0.2s",
                                    }}
                                    onFocus={e => {
                                        e.target.style.borderColor = "rgba(255,255,255,0.7)"
                                        e.target.style.boxShadow = "0 0 0 3px rgba(255,255,255,0.15)"
                                    }}
                                    onBlur={e => {
                                        e.target.style.borderColor = "rgba(255,255,255,0.35)"
                                        e.target.style.boxShadow = "none"
                                    }}
                                />
                                <div style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}>
                                    <Icon name="Lock" size={16} color="rgba(255,255,255,0.6)" />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowPass(s => !s)}
                                    style={{
                                        position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                                        background: "none", border: "none", cursor: "pointer", padding: 0,
                                    }}
                                >
                                    <Icon name={showPass ? "EyeOff" : "Eye"} size={16} color="rgba(255,255,255,0.6)" />
                                </button>
                            </div>
                        </div>

                        {/* Mantener sesión */}
                        <label style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                            cursor: "pointer",
                            userSelect: "none",
                        }}>
                            <div
                                onClick={() => setRememberMe(r => !r)}
                                style={{
                                    width: 20, height: 20,
                                    borderRadius: 6,
                                    border: "2px solid rgba(255,255,255,0.5)",
                                    background: rememberMe ? "rgba(255,255,255,0.9)" : "transparent",
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    transition: "background 0.2s",
                                    flexShrink: 0,
                                }}
                            >
                                {rememberMe && (
                                    <Icon name="Check" size={12} color="#6841d2" />
                                )}
                            </div>
                            <span style={{ fontSize: "0.82rem", color: "rgba(255,255,255,0.85)", fontWeight: 500 }}>
                                Mantener sesión iniciada
                            </span>
                        </label>

                        {/* Error */}
                        {error && (
                            <div style={{
                                background: "rgba(244, 67, 54, 0.2)",
                                border: "1px solid rgba(244, 67, 54, 0.4)",
                                borderRadius: 10,
                                padding: "10px 14px",
                                fontSize: "0.82rem",
                                color: "#fff",
                                fontWeight: 600,
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                            }}>
                                <Icon name="CircleAlert" size={15} color="#fff" />
                                {error}
                            </div>
                        )}

                        {/* Botón */}
                        <button
                            id="btn-login"
                            type="submit"
                            disabled={loading}
                            style={{
                                marginTop: 4,
                                background: loading
                                    ? "rgba(255,255,255,0.3)"
                                    : "rgba(255,255,255,0.95)",
                                color: "#6841d2",
                                border: "none",
                                borderRadius: 12,
                                padding: "13px 20px",
                                fontWeight: 800,
                                fontSize: "0.95rem",
                                cursor: loading ? "not-allowed" : "pointer",
                                transition: "all 0.2s",
                                boxShadow: loading ? "none" : "0 4px 20px rgba(255,255,255,0.3)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 8,
                            }}
                            onMouseEnter={e => { if (!loading) (e.currentTarget.style.transform = "translateY(-2px)") }}
                            onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)" }}
                        >
                            {loading ? (
                                <LoaderInline mensaje="Iniciando…" size={18} />
                            ) : (
                                <>
                                    <Icon name="LogIn" size={18} color="#6841d2" />
                                    Entrar al panel
                                </>
                            )}
                        </button>
                    </form>

                    {/* Acceso de empleados con passkey (migración 107): no usa la
                        cuenta del dueño ni contraseña; el teléfono se vincula por QR. */}
                    {!esNativo && (
                        <a
                            id="btn-soy-empleado"
                            href="/empleado"
                            style={{
                                marginTop: 12,
                                width: "100%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                gap: 8,
                                background: "rgba(255,255,255,0.12)",
                                color: "#fff",
                                border: "1.5px solid rgba(255,255,255,0.45)",
                                borderRadius: 12,
                                padding: "12px 18px",
                                fontWeight: 800,
                                fontSize: "0.88rem",
                                textDecoration: "none",
                                transition: "background 0.2s, border-color 0.2s",
                            }}
                        >
                            <Icon name="ScanFace" size={17} color="#fff" />
                            Soy empleado
                        </a>
                    )}

                    {/* Acceso a la cuenta de ejemplo (100 % local, sin sesión; solo web) */}
                    {!esNativo && (
                        <>
                            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 18 }}>
                                <span style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.25)" }} />
                                <span style={{ fontSize: "0.68rem", fontWeight: 700, color: "rgba(255,255,255,0.7)", textTransform: "uppercase", letterSpacing: 1 }}>o</span>
                                <span style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.25)" }} />
                            </div>
                            <button
                                id="btn-demo"
                                type="button"
                                onClick={handleDemo}
                                disabled={entrandoDemo}
                                style={{
                                    marginTop: 12,
                                    width: "100%",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: 8,
                                    background: "rgba(255,255,255,0.12)",
                                    color: "#fff",
                                    border: "1.5px solid rgba(255,255,255,0.45)",
                                    borderRadius: 12,
                                    padding: "12px 18px",
                                    fontWeight: 800,
                                    fontSize: "0.88rem",
                                    cursor: entrandoDemo ? "wait" : "pointer",
                                    transition: "background 0.2s, border-color 0.2s",
                                }}
                                onMouseEnter={e => { if (!entrandoDemo) e.currentTarget.style.background = "rgba(255,255,255,0.2)" }}
                                onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.12)" }}
                            >
                                {entrandoDemo ? (
                                    <LoaderInline mensaje="Preparando la demo…" size={18} />
                                ) : (
                                    <>
                                        <Icon name="Sparkles" size={17} color="#fff" />
                                        Probar la demo con datos de ejemplo
                                    </>
                                )}
                            </button>
                            <p style={{ textAlign: "center", margin: "8px 0 0", fontSize: "0.7rem", color: "rgba(255,255,255,0.55)", fontWeight: 500 }}>
                                No necesita cuenta · los cambios se guardan solo en este navegador
                            </p>
                        </>
                    )}

                    {/* Footer */}
                    <p style={{
                        textAlign: "center",
                        marginTop: 24,
                        fontSize: "0.72rem",
                        color: "rgba(255,255,255,0.5)",
                        fontWeight: 500,
                    }}>
                        <button
                            type="button"
                            onClick={() => { setResetOpen(true); setResetSent(false); setResetError(null) }}
                            className="footer-link"
                        >
                            Cambiar contraseña
                        </button>
                    </p>
                </div>
            </BorderGlow>

            {/* Modal: Cambiar contraseña */}
            {resetOpen && (
                <div
                    onClick={e => { if (e.target === e.currentTarget) setResetOpen(false) }}
                    style={{
                        position: "fixed",
                        inset: 0,
                        background: "rgba(0,0,0,0.55)",
                        backdropFilter: "blur(6px)",
                        WebkitBackdropFilter: "blur(6px)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 24,
                        zIndex: 1000,
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        style={{
                            width: "100%",
                            maxWidth: 420,
                            background: "rgba(30, 18, 62, 0.92)",
                            backdropFilter: "blur(24px)",
                            WebkitBackdropFilter: "blur(24px)",
                            border: "1.5px solid rgba(255,255,255,0.2)",
                            borderRadius: 24,
                            padding: "36px 32px",
                            position: "relative",
                            animation: "fadeUp 0.35s ease both",
                        }}
                    >
                        <button
                            type="button"
                            onClick={() => setResetOpen(false)}
                            style={{
                                position: "absolute", top: 18, right: 20,
                                background: "none", border: "none", cursor: "pointer", padding: 0,
                            }}
                        >
                            <Icon name="X" size={18} color="rgba(255,255,255,0.6)" />
                        </button>

                        <div style={{ textAlign: "center", marginBottom: 24 }}>
                            <div style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                background: "rgba(255,255,255,0.15)",
                                borderRadius: "50%",
                                width: 56, height: 56,
                                marginBottom: 14,
                            }}>
                                <Icon name="KeyRound" size={26} color="#fff" />
                            </div>
                            <h2 style={{
                                margin: 0,
                                fontFamily: "var(--font-gestor-display)",
                                fontSize: "1.35rem",
                                fontWeight: 700,
                                color: "#fff",
                                letterSpacing: 0.2,
                            }}>
                                Cambiar contraseña
                            </h2>
                            <p style={{
                                margin: "8px 0 0",
                                fontSize: "0.82rem",
                                color: "rgba(255,255,255,0.65)",
                                fontWeight: 500,
                            }}>
                                {resetSent
                                    ? "Si el correo existe en Nezzura Digital, te enviamos un enlace para cambiar tu contraseña."
                                    : "Escribe tu correo y te enviaremos un enlace de cambio de contraseña."}
                            </p>
                        </div>

                        {!resetSent ? (
                            <form onSubmit={handleReset} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                    <label style={{
                                        fontSize: "0.72rem",
                                        fontWeight: 700,
                                        color: "rgba(255,255,255,0.85)",
                                        textTransform: "uppercase",
                                        letterSpacing: 0.8,
                                    }}>
                                        Correo electrónico
                                    </label>
                                    <input
                                        type="email"
                                        autoComplete="email"
                                        required
                                        value={resetEmail}
                                        onChange={e => setResetEmail(e.target.value)}
                                        placeholder="correo@ejemplo.com"
                                        style={{
                                            width: "100%",
                                            background: "rgba(255,255,255,0.18)",
                                            border: "1.5px solid rgba(255,255,255,0.35)",
                                            borderRadius: 12,
                                            padding: "11px 14px",
                                            fontSize: "0.9rem",
                                            color: "#fff",
                                            outline: "none",
                                            transition: "border-color 0.2s, box-shadow 0.2s",
                                        }}
                                        onFocus={e => {
                                            e.target.style.borderColor = "rgba(255,255,255,0.7)"
                                            e.target.style.boxShadow = "0 0 0 3px rgba(255,255,255,0.15)"
                                        }}
                                        onBlur={e => {
                                            e.target.style.borderColor = "rgba(255,255,255,0.35)"
                                            e.target.style.boxShadow = "none"
                                        }}
                                    />
                                </div>

                                {resetError && (
                                    <div style={{
                                        background: "rgba(244, 67, 54, 0.2)",
                                        border: "1px solid rgba(244, 67, 54, 0.4)",
                                        borderRadius: 10,
                                        padding: "10px 14px",
                                        fontSize: "0.82rem",
                                        color: "#fff",
                                        fontWeight: 600,
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 8,
                                    }}>
                                        <Icon name="CircleAlert" size={15} color="#fff" />
                                        {resetError}
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    disabled={resetLoading}
                                    style={{
                                        background: resetLoading ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.95)",
                                        color: "#6841d2",
                                        border: "none",
                                        borderRadius: 12,
                                        padding: "13px 20px",
                                        fontWeight: 800,
                                        fontSize: "0.95rem",
                                        cursor: resetLoading ? "not-allowed" : "pointer",
                                        transition: "all 0.2s",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        gap: 8,
                                    }}
                                >
                                    {resetLoading ? (
                                        <LoaderInline mensaje="Enviando…" size={18} />
                                    ) : (
                                        <>
                                            <Icon name="Mail" size={18} color="#6841d2" />
                                            Enviar correo
                                        </>
                                    )}
                                </button>
                            </form>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setResetOpen(false)}
                                style={{
                                    width: "100%",
                                    background: "rgba(255,255,255,0.95)",
                                    color: "#6841d2",
                                    border: "none",
                                    borderRadius: 12,
                                    padding: "13px 20px",
                                    fontWeight: 800,
                                    fontSize: "0.95rem",
                                    cursor: "pointer",
                                    transition: "all 0.2s",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    gap: 8,
                                }}
                            >
                                <Icon name="Check" size={18} color="#6841d2" />
                                Entendido
                            </button>
                        )}
                    </div>
                </div>
            )}

            <style>{`
                input::placeholder { color: rgba(255,255,255,0.45) !important; }
                @keyframes fadeUp {
                    from { opacity: 0; transform: translateY(20px); }
                    to   { opacity: 1; transform: translateY(0); }
                }
                .footer-link {
                    background: none;
                    border: none;
                    padding: 0;
                    cursor: pointer;
                    font: inherit;
                    font-size: 0.72rem;
                    color: rgba(255,255,255,0.5);
                    fontWeight: 500;
                    text-decoration: none;
                }
                .footer-link:hover {
                    text-decoration: underline;
                }
            `}</style>
        </div>
    )
}
