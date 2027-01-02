// ==============================================================================
// src/app/layout.tsx
// Layout raíz — oculta sidebar en /login, muestra botón de logout.
// ==============================================================================

import type { Metadata } from "next"
import { Fraunces, Oswald, Plus_Jakarta_Sans } from "next/font/google"
import "./globals.css"
import AppShell from "@/components/AppShell"
import Providers from "@/components/Providers"
import { ToastProvider } from "@/components/ui/Toast"
import AvisoCookies from "@/components/AvisoCookies"
import { SITE_URL } from "@/lib/config"

const jakarta = Plus_Jakarta_Sans({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700", "800"],
})

// Tipografía display del GESTOR: solo títulos y piezas destacadas (ver
// --font-gestor-display en globals.css). Oswald es la base de todos los temas
// y Fraunces se activa únicamente en Coffe brown. El cuerpo, tablas y
// formularios siguen en Plus Jakarta Sans.
const oswald = Oswald({
    subsets: ["latin"],
    weight: ["500", "600", "700"],
    variable: "--font-oswald",
    display: "swap",
})

const fraunces = Fraunces({
    subsets: ["latin"],
    weight: ["500", "600", "700", "800"],
    variable: "--font-fraunces",
    display: "swap",
})

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: "Nezzura Digital",
    description: "Gestor de inventario y punto de venta",
    manifest: "/manifest.json",
    icons: {
        icon: "/logo.png",
        shortcut: "/logo.png",
        apple: "/logo.png",
    },
}

// El service worker (sw.js, cache-first) solo tiene sentido en la PWA web.
// En el build nativo de Capacitor el WebView ya sirve el bundle local del
// binario: un SW cache-first serviría assets VIEJOS tras actualizar la app.
const ES_NATIVO = process.env.NEXT_PUBLIC_CAPACITOR === "1"

const SCRIPT_TEMA = `
                    (function() {
                        try {
                            var path = window.location.pathname || '';
                            /* Catálogo público: su tema es el del tenant y lo aplica
                               la página del catálogo antes de pintar. No aplicar el
                               tema guardado del gestor evita el destello de su color. */
                            var esCatalogoPublico = path === '/catalogo' || path.indexOf('/catalogo/') === 0;
                            if (esCatalogoPublico) {
                                return;
                            }
                            var tema = localStorage.getItem('tema') || 'default';
                            /* Migraciones de clave: renombres/retiros de temas del gestor */
                            if (tema === 'midnightBlack') tema = 'midnightSlate';
                            if (tema === 'dorado-ladrillo' || tema === 'blackGrill') tema = 'golden-grill';
                        } catch(e) { tema = 'default'; }
                        document.documentElement.setAttribute('data-theme', tema);
                        /* Persistencia aparte: si falla, no impide aplicar el tema */
                        try {
                            localStorage.setItem('tema', tema);
                            document.cookie = 'tema=' + tema + ';path=/;max-age=31536000;samesite=lax';
                        } catch(e) {}
                    })();
                `

const SCRIPT_SW = ES_NATIVO
    ? ""
    : `
                    if ('serviceWorker' in navigator) {
                        window.addEventListener('load', function() {
                            navigator.serviceWorker.register('/sw.js');
                        });
                    }
                `

export default function RootLayout({ children }: { children: React.ReactNode }) {
    // El tema se aplica en el CLIENTE con el script inline del <head>: corre
    // de forma síncrona antes del primer paint, así que el HTML nunca llega
    // a verse con el tema equivocado. (Antes se leía la cookie aquí con
    // cookies(), pero eso obligaba a render dinámico y rompía `output:
    // "export"` del build nativo — la cookie la sigue escribiendo el script.)
    return (
        <html lang="es" data-theme="default" suppressHydrationWarning className={`${oswald.variable} ${fraunces.variable}`}>
            <head>
                <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
                <script dangerouslySetInnerHTML={{ __html: SCRIPT_SW }} />
            </head>
            <body className={jakarta.className} style={{ margin: 0 }}>
                <Providers>
                    <ToastProvider>
                        <AppShell>{children}</AppShell>
                        <AvisoCookies />
                    </ToastProvider>
                </Providers>
            </body>
        </html>
    )
}
