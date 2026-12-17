"use client"
// ==============================================================================
// src/components/AppShell.tsx
// Shell del layout: sidebar, bottom-nav y botón logout.
// Gastos ahora es un link plano (toda la funcionalidad está unificada en /gastos).
// Se oculta completamente en /login para mostrar la pantalla limpia.
// ==============================================================================

import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import Icon from "@/components/ui/Icon"
import { supabase } from "@/lib/supabase"
import { obtenerTemaGestor } from "@/lib/temas"
import { useTenant } from "@/contexts/TenantContext"
import { useEmpleado } from "@/contexts/EmpleadoContext"
import { useModulo } from "@/hooks/useModulo"
import { obtenerModo } from "@/lib/local/modo"
import { salirModoOffline } from "@/lib/local/hibrido"
import StorageMeter from "@/components/ui/StorageMeter"

const NAV = [
    { href: "/", icon: "ShoppingCart", label: "Punto de Venta" },
    { href: "/inventario", icon: "Package", label: "Inventario" },
    { href: "/estadisticas", icon: "ChartPie", label: "Estadísticas" },
    { href: "/gastos", icon: "DollarSign", label: "Gastos" },
    { href: "/personalizacion", icon: "UserRoundPen", label: "Ajustes" }
]

/** Cobros y Órdenes solo existen en el giro 'servicios' (migs 061/077). */
const NAV_COBROS = { href: "/cobros", icon: "Wallet", label: "Cobros" }
const NAV_ORDENES = { href: "/ordenes", icon: "Wrench", label: "Órdenes" }
/** Gestión de empleados: solo restaurante y solo gerente/dueño (migración 091). */
const NAV_EMPLEADOS = { href: "/empleados", icon: "Users", label: "Empleados" }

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
    const { tenant } = useTenant()
    const esServicios = useModulo("cobros")
    const esRestaurante = useModulo("mesas")
    const { empleado, cargando: cargandoEmpleado, salir } = useEmpleado()

    // Sin empleado en una tablet de restaurante la pantalla de login de PIN
    // ocupa todo (sin sidebar). En cualquier otra ruta se regresa al POS.
    const sinEmpleado = esRestaurante && !cargandoEmpleado && !empleado
    const esMesero = esRestaurante && empleado?.rol === "mesero"

    useEffect(() => {
        if (sinEmpleado && pathname !== "/") router.replace("/")
    }, [sinEmpleado, pathname, router])
    useEffect(() => {
        if (esMesero && pathname !== "/") router.replace("/")
    }, [esMesero, pathname, router])

    // Nav según giro: 'Cobros' y 'Órdenes' se insertan solo en servicios. El
    // POS se re-etiqueta como Panel ya que el home de este giro no vende productos.
    // En restaurante: el gerente ve todo + Empleados; el mesero SOLO el POS.
    const navBase = esServicios
        ? [
              { ...NAV[0], icon: "Wallet", label: "Panel" },
              ...NAV.slice(1, 4),
              NAV_ORDENES,
              NAV_COBROS,
              NAV[4],
          ]
        : NAV
    const nav = esRestaurante && empleado
        ? (esMesero ? [NAV[0]] : [NAV[0], NAV_EMPLEADOS, ...NAV.slice(1)])
        : navBase

    const logoSrc = tenant?.logo || "/logo.png"
    const empresa = tenant?.empresa || "..."

    async function handleLogout() {
        // Cerrar sesión del EMPLEADO en esta tablet (no solo la de Supabase):
        // sin esto, la siguiente persona entraría directo con el rol anterior.
        salir()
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

    function cambiarEmpleado() {
        salir()
        if (pathname !== "/") router.replace("/")
    }

    // En login y catálogo público: solo children (sin sidebar)
    if (isLoginPage || isCatalogo) {
        return <>{children}</>
    }
    // Sin empleado en restaurante: el POS muestra el login de PIN a pantalla
    // completa; si se estaba en otra ruta, el effect ya está redirigiendo.
    if (sinEmpleado) {
        return pathname === "/" ? <>{children}</> : null
    }
    if (esMesero && pathname !== "/") {
        return null
    }

    function isActive(href: string): boolean {
        if (href === "/gastos") {
            return pathname === "/gastos" || pathname.startsWith("/gastos/")
        }
        if (href === "/cobros") {
            return pathname === "/cobros" || pathname.startsWith("/cobros/")
        }
        if (href === "/ordenes") {
            return pathname === "/ordenes" || pathname.startsWith("/ordenes/")
        }
        if (href === "/empleados") {
            return pathname === "/empleados" || pathname.startsWith("/empleados/")
        }
        return pathname === href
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

                {/* Medidor de almacenamiento (cuota por plan, migración 071):
                    anclado al fondo junto al footer, con aire respecto al menú */}
                <div style={{ marginTop: "auto", paddingTop: 20 }}>
                    <StorageMeter />
                </div>

                {/* Footer con logout */}
                <div style={{
                    marginTop: 8,
                    padding: "16px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                }}>
                    {/* Empleado activo en la tablet + cambio rápido de turno */}
                    {esRestaurante && empleado && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 2 }}>
                            <div style={{
                                display: "flex", alignItems: "center", gap: 8,
                                padding: "8px 10px", borderRadius: 10,
                                background: "var(--layout-hover, var(--primary-soft))",
                            }}>
                                <Icon name="UserRound" size={15} color="var(--layout-text, var(--primary-icons))" />
                                <div style={{ minWidth: 0 }}>
                                    <p style={{
                                        margin: 0, fontSize: "0.78rem", fontWeight: 800,
                                        color: "var(--layout-text, var(--primary-icons))",
                                        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                                    }}>
                                        {empleado.nombre}
                                    </p>
                                    <p style={{
                                        margin: 0, fontSize: "0.6rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.6,
                                        color: "var(--layout-muted, var(--primary-light))",
                                    }}>
                                        {empleado.rol === "gerente" ? "Gerente" : "Mesero"}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={cambiarEmpleado}
                                style={{
                                    display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                                    width: "100%", padding: "9px 12px",
                                    background: "none",
                                    border: "1.5px dashed var(--layout-border, var(--border-primary))",
                                    borderRadius: 12,
                                    color: "var(--layout-text, var(--primary-icons))",
                                    fontSize: "0.75rem", fontWeight: 700, cursor: "pointer",
                                }}
                            >
                                <Icon name="ArrowLeftRight" size={14} />
                                Cambiar empleado
                            </button>
                        </div>
                    )}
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
                        Cerrar sesión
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
            <main className="md:ml-[240px]" style={{
                flex: 1,
                minWidth: 0,
                paddingBottom: 72,
                minHeight: "100vh",
                background: "var(--bg-app)",
            }}>
                {children}
            </main>

            {/* Alerta de almacenamiento en móvil: solo aparece al cruzar 80%
                del plan o excederlo (cuota por plan, migración 071) */}
            <div className="md:hidden">
                <StorageMeter modo="alerta" />
            </div>

            {/* ── Bottom Navigation móvil ── */}
            <nav className="flex md:hidden" style={{
                position: "fixed",
                bottom: 0, left: 0, right: 0,
                background: "var(--bg-card)",
                justifyContent: "space-around",
                alignItems: "center",
                height: 64,
                zIndex: 200,
                boxShadow: "0 -4px 20px rgba(47, 24, 194, 0.08)",
            }}>
                {nav.map(item => {
                    const active = isActive(item.href)
                    return (
                        <Link key={item.href} href={item.href} style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            gap: 3,
                            textDecoration: "none",
                            flex: 1,
                            padding: "8px 0",
                        }}>
                            <Icon name={item.icon as any} size={22}
                                color={active ? "var(--primary-mid)" : "var(--primary-icons)"}
                            />
                            <span style={{
                                fontSize: "0.6rem",
                                fontWeight: 700,
                                color: active ? "var(--primary-mid)" : "var(--primary-icons)",
                                letterSpacing: 0.3,
                            }}>
                                {item.label.split(" ")[0]}
                            </span>
                        </Link>
                    )
                })}
            </nav>

        </div>
    )
}
