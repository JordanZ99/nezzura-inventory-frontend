"use client"
// ==============================================================================
// src/components/AppShell.tsx
// Shell del layout: sidebar, bottom-nav, medidores y botón logout.
//
// La sesión de empleado/PIN anterior se retiró (migración 106): el menú es el
// clásico por giro y el único cierre de sesión es el de Supabase.
//
// Se oculta completamente en /login, /demo y en el catálogo público.
// ==============================================================================

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import Icon from "@/components/ui/Icon"
import { supabase } from "@/lib/supabase"
import { obtenerTemaGestor } from "@/lib/temas"
import { useTenant } from "@/contexts/TenantContext"
import { useModulo } from "@/hooks/useModulo"
import { obtenerModo } from "@/lib/local/modo"
import { salirModoOffline } from "@/lib/local/hibrido"
import { salirDemo } from "@/lib/local/demo"
import StorageMeter from "@/components/ui/StorageMeter"
import TrafficMeter from "@/components/ui/TrafficMeter"
import MobileBottomNav from "@/components/MobileBottomNav"

type NavItem = {
    href: string
    icon: string
    label: string
    seccion: string
}

/** Construye los ítems de menú disponibles para las secciones del sistema. */
function navsPorSeccion(esServicios: boolean): Record<string, NavItem> {
    return {
        pos: {
            href: "/",
            icon: esServicios ? "Wallet" : "ShoppingCart",
            label: esServicios ? "Panel" : "Punto de Venta",
            seccion: "pos",
        },
        inventario: { href: "/inventario", icon: "Package", label: "Inventario", seccion: "inventario" },
        estadisticas: { href: "/estadisticas", icon: "ChartPie", label: "Estadísticas", seccion: "estadisticas" },
        // Alias legacy: AppShell lo remapea al ítem de Estadísticas.
        gastos: { href: "/estadisticas?tab=gastos", icon: "DollarSign", label: "Gastos", seccion: "gastos" },
        cobros: { href: "/cobros", icon: "Wallet", label: "Cobros", seccion: "cobros" },
        ordenes: { href: "/ordenes", icon: "Wrench", label: "Órdenes", seccion: "ordenes" },
        ajustes: { href: "/personalizacion", icon: "UserRoundPen", label: "Ajustes", seccion: "ajustes" },
    }
}

export default function AppShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const router = useRouter()

    // Re-aplica el tema guardado tras la hidratación de React.
    useEffect(() => {
        try {
            document.documentElement.setAttribute('data-theme', obtenerTemaGestor())
        } catch (e) { }
    }, [])

    const isLoginPage = pathname === "/login"
    const isCatalogo = pathname.startsWith("/catalogo")
    const isDemoPage = pathname === "/demo"
    const { tenant } = useTenant()
    const esServicios = useModulo("cobros")

    // El modo demo vive en localStorage/cookie: se lee tras montar para no
    // romper la hidratación (en el servidor siempre no hay demo).
    const [esDemo, setEsDemo] = useState(false)
    useEffect(() => {
        setEsDemo(!isLoginPage && !isCatalogo && !isDemoPage && obtenerModo() === "demo")
    }, [pathname, isLoginPage, isCatalogo, isDemoPage])

    // ── Menú clásico por giro ──
    const mapaNav = navsPorSeccion(esServicios)
    const navClasico: string[] = esServicios
        ? ["pos", "inventario", "estadisticas", "ordenes", "cobros", "ajustes"]
        : ["pos", "inventario", "estadisticas", "ajustes"]
    const seccionesNav: string[] = []
    for (const s of navClasico) {
        // "gastos" ahora es una pestaña dentro de Estadísticas.
        const destino = s === "gastos" ? "estadisticas" : s
        if (mapaNav[destino] && !seccionesNav.includes(destino)) seccionesNav.push(destino)
    }
    const nav: NavItem[] = seccionesNav.map(s => mapaNav[s])

    const logoSrc = tenant?.logo || "/logo.png"
    const empresa = tenant?.empresa || "..."

    async function handleLogout() {
        // ── DEMO: sin sesión que cerrar; se sale del modo demo (los datos
        // ficticios de este navegador se conservan para la próxima visita). ──
        if (obtenerModo() === "demo") {
            salirDemo()
            window.location.assign("/login")
            return
        }
        // ── OFFLINE HÍBRIDO: no hay sesión Supabase que cerrar mientras se
        // opera offline; se SALE del modo limpiando el flag (los datos del
        // negocio quedan en el aparato) y se vuelve al login normal. ──
        if (obtenerModo() === "local") {
            salirModoOffline()
            router.replace("/login")
            return
        }
        await supabase.auth.signOut()
        router.replace("/login")
    }

    function isActive(href: string): boolean {
        if (href === "/") return pathname === "/"
        return pathname === href || pathname.startsWith(`${href}/`)
    }

    // En login, demo y catálogo público: solo children (sin sidebar)
    if (isLoginPage || isCatalogo || isDemoPage) {
        return <>{children}</>
    }

    return (
        /* overflowX: "clip" y NO "hidden": hidden convierte este div en scroll
           container y rompe el position: sticky de descendientes (carrito del
           POS, barra de anuncios). Misma trampa ya documentada en globals.css. */
        <div style={{ display: "flex", minHeight: "100vh", maxWidth: "100vw", overflowX: "clip" }}>

            {/* ── Sidebar desktop ── */}
            <aside className="hidden md:flex" style={{
                width: "240px",
                background: "var(--gradient-layout)",
                flexDirection: "column",
                padding: "0 0 24px 0",
                position: "fixed",
                height: "100vh",
                top: 0,
                left: 0,
                zIndex: 100,
                boxShadow: "4px 0 24px rgba(216, 27, 96, 0.06)",
            }}>

                {/* Logo */}
                <div style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    padding: "32px 16px 24px",
                    marginBottom: 12,
                }}>
                    <div style={{
                        background: "var(--primary-layout)",
                        borderRadius: "50%",
                        padding: 4,
                        marginBottom: 12,
                        boxShadow: "0 4px 16px rgba(216,27,96,0.15)",
                    }}>
                        <img src={logoSrc} alt={empresa}
                            style={{
                                width: 76, height: 76,
                                borderRadius: "50%",
                                objectFit: "cover",
                                display: "block",
                            }}
                        />
                    </div>
                    <span style={{
                        color: "var(--primary-icons)",
                        fontWeight: 800,
                        fontSize: "1.05rem",
                        letterSpacing: 0.3,
                        textAlign: "center",
                    }}>
                        {empresa}
                    </span>
                    <span style={{
                        /* layout-muted: sobre sidebar oscuro el token claro
                           (--text-label verde oscuro) no contrasta; los temas
                           de sidebar claro caen al fallback */
                        color: "var(--layout-muted, var(--text-label))",
                        fontSize: "0.7rem",
                        fontWeight: 500,
                        marginTop: 3,
                        letterSpacing: 0.8,
                        textTransform: "uppercase",
                    }}>
                        Panel de control
                    </span>
                </div>

                {/* Etiqueta sección */}
                <div style={{
                    padding: "0 64px 10px",
                    color: "var(--layout-muted, var(--primary-light))",
                    fontSize: "0.62rem",
                    fontWeight: 700,
                    letterSpacing: 2,
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                }}>
                    Menú principal
                </div>

                {/* Links de navegación */}
                <nav style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 2,
                    padding: "0 12px",
                }}>
                    {nav.map(item => (
                        <Link key={item.href} href={item.href}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                padding: "11px 16px",
                                borderRadius: 12,
                                /* Inactivo: layout-text pasa AA sobre el sidebar
                                   oscuro; el durazno de --primary-icons queda
                                   ~3.9:1 y solo estaba pensado para fondos claros */
                                color: isActive(item.href) ? "var(--primary-dark)" : "var(--layout-text, var(--primary-icons))",
                                background: isActive(item.href)
                                    ? "var(--primary-layout)"
                                    : "transparent",
                                textDecoration: "none",
                                fontSize: "0.875rem",
                                fontWeight: isActive(item.href) ? 700 : 600,
                                transition: "background 0.15s, color 0.15s",
                                letterSpacing: 0.1,
                            }}
                            className="nav-link"
                        >
                            <Icon name={item.icon as any} size={20} />
                            {item.label}
                        </Link>
                    ))}
                </nav>

                {/* Almacenamiento en el sidebar; el tráfico del negocio se
                    consulta en la página de Almacenamiento junto al uso de
                    espacio, no en la barra lateral. */}
                <div style={{ marginTop: "auto", paddingTop: 20 }}>
                    {!esDemo && <StorageMeter />}
                </div>

                {/* Footer con logout */}
                <div style={{
                    marginTop: 8,
                    padding: "16px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                }}>
                    <button
                        id="btn-logout"
                        onClick={handleLogout}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            width: "100%",
                            padding: "10px 16px",
                            background: "none",
                            border: "1.5px solid var(--layout-border, var(--border-primary))",
                            borderRadius: 12,
                            color: "var(--layout-text, var(--primary-icons))",
                            fontSize: "0.8rem",
                            fontWeight: 700,
                            cursor: "pointer",
                            transition: "background 0.15s",
                        }}
                        onMouseEnter={e => (e.currentTarget.style.background = "var(--layout-hover, var(--primary-soft))")}
                        onMouseLeave={e => (e.currentTarget.style.background = "none")}
                    >
                        <Icon name="LogOut" size={16} />
                        {esDemo ? "Finalizar demo" : "Cerrar sesión"}
                    </button>
                    <p style={{
                        color: "var(--layout-muted, var(--primary-light))",
                        fontSize: "0.65rem",
                        fontWeight: 500,
                        textAlign: "center",
                        margin: 0,
                        letterSpacing: 0.3,
                    }}>
                        Nezzura Digital
                    </p>
                </div>
            </aside>

            {/* ── Contenido principal ── */}
            {/* El padding inferior vive en .app-main (globals.css): el home del
                POS lo anula en escritorio para usar 100dvh sin hueco inferior. */}
            <main className={`app-main md:ml-[240px] ${pathname === "/" && !esServicios ? "app-main--pos" : ""}`} style={{
                flex: 1,
                minWidth: 0,
                minHeight: "100vh",
                background: "var(--bg-app)",
            }}>
                {children}
            </main>

            {/* Alertas móviles: tráfico (arriba) y almacenamiento (abajo), solo
                aparecen al cruzar los umbrales; nunca estorban al POS */}
            {!esDemo && (
                <div className="md:hidden">
                    <TrafficMeter modo="alerta" />
                    <StorageMeter modo="alerta" />
                </div>
            )}

            {/* ── Bottom Navigation móvil con efecto Liquid Bulge ── */}
            <MobileBottomNav items={nav} pathname={pathname} />

        </div>
    )
}
