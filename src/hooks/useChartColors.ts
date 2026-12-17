// src/hooks/useChartColors.ts
// ============================
// Lee los colores de gráficas desde las variables CSS --chart-1..N
// del tema activo ([data-theme] en <html>) y los entrega como colores CSS
// reales ("rgb(r, g, b)") listos para Recharts/SVG.
//
// La fuente de verdad es globals.css; el script inline de layout.tsx aplica
// el tema antes del primer paint, por lo que la lectura es síncrona desde el
// primer render.

import { useEffect, useState, useCallback } from "react";

const FALLBACK = [
    "rgb(58, 125, 191)",
    "rgb(32, 178, 170)",
    "rgb(100, 140, 175)",
    "rgb(14, 165, 233)",
    "rgb(6, 182, 212)",
    "rgb(113, 113, 122)",
];

/** Convierte "77 184 164" (tripleta RGB de globals.css) a "rgb(77, 184, 164)". */
function normalizarColor(raw: string): string {
    const limpio = raw.trim();
    if (!limpio) return "";
    if (/^\d+\s+\d+\s+\d+$/.test(limpio)) {
        return `rgb(${limpio.split(/\s+/).join(", ")})`;
    }
    return limpio;
}

function leerColoresCSS(count: number): string[] {
    try {
        const style = getComputedStyle(document.documentElement);
        const resolved = Array.from({ length: count }, (_, i) =>
            normalizarColor(style.getPropertyValue(`--chart-${i + 1}`))
        ).filter(Boolean);
        if (resolved.length > 0) return resolved;
    } catch {
        // SSR o entorno sin DOM: usar fallback
    }
    return [];
}

function coloresIniciales(count: number): string[] {
    if (typeof window === "undefined") return FALLBACK.slice(0, count);
    const delCSS = leerColoresCSS(count);
    return delCSS.length > 0 ? [...delCSS, ...FALLBACK].slice(0, count) : FALLBACK.slice(0, count);
}

export function useChartColors(count: number = 6): string[] {
    const [colors, setColors] = useState<string[]>(() => coloresIniciales(count));

    const sincronizar = useCallback(() => {
        const delCSS = leerColoresCSS(count);
        if (delCSS.length > 0) {
            setColors([...delCSS, ...FALLBACK].slice(0, count));
        }
    }, [count]);

    useEffect(() => {
        sincronizar();

        const observer = new MutationObserver(() => {
            sincronizar();
        });
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });
        return () => observer.disconnect();
    }, [sincronizar]);

    return colors;
}
