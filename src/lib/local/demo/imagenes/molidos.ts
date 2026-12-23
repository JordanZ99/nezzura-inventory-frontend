// ==============================================================================
// src/lib/local/demo/imagenes/molidos.ts
// Bolsas de café molido con ventana transparente y placa del método.
// ==============================================================================

import { type Escena, FUENTE_SERIF, texto, bean } from "./base"

interface OpcionesBolsaMolido {
    claro: string
    base: string
    oscuro: string
    acento: string
    titulo: string[]
    subtitulo: string
    /** Icono del método, centrado en la placa (300, 314). */
    icono: string
}

const PUNTOS_MOLIDO: [number, number, number][] = [
    [-7, -24, 5], [-21, -12, 4], [-4, -12, 4], [14, -12, 5], [-24, 4, 4],
    [-11, 0, 5], [4, 2, 4], [18, 4, 5], [-11, 16, 4], [5, 17, 5],
    [24, 20, 3], [-25, 20, 3], [0, 28, 3], [-15, -24, 3],
]

function bolsaMolido(o: OpcionesBolsaMolido): string {
    const muchas = o.titulo.length > 1
    const masLargo = Math.max(...o.titulo.map(t => t.length))
    const sizeTitulo = muchas ? (masLargo > 8 ? 14 : 18) : (masLargo > 11 ? 13.5 : 20)
    const titulos = o.titulo.map((t, i) => {
        const y = muchas ? 169 + i * 19 : 178
        return texto(200, y, t, { size: sizeTitulo, family: FUENTE_SERIF, fill: "#35231a", weight: 700, spacing: 0.3 })
    }).join("")
    const ySub = muchas ? 199 : 198
    const cremallera = Array.from({ length: 14 }, (_, i) => `<line x1="${134 + i * 10}" y1="94" x2="${134 + i * 10}" y2="110"/>`).join("")
    const granos = PUNTOS_MOLIDO.map(([dx, dy, r]) =>
        `<circle cx="${200 + dx}" cy="${258 + dy}" r="${r}" fill="${(dx + dy) % 2 === 0 ? "#8a5a3a" : "#3b2114"}" opacity="${(dx + dy) % 3 === 0 ? ".9" : ".7"}"/>`
    ).join("")

    return `<defs>
<linearGradient id="pouch" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${o.claro}"/><stop offset=".45" stop-color="${o.base}"/><stop offset="1" stop-color="${o.oscuro}"/></linearGradient>
</defs>
<ellipse cx="200" cy="348" rx="94" ry="13" fill="#2b1a10" opacity=".16"/>
<rect x="122" y="90" width="156" height="24" rx="6" fill="${o.oscuro}"/>
<g stroke="#ffffff" stroke-opacity=".18" stroke-width="2">${cremallera}</g>
<rect x="124" y="104" width="152" height="240" rx="18" fill="url(#pouch)"/>
<rect x="126" y="106" width="148" height="236" rx="17" fill="none" stroke="#ffffff" stroke-opacity=".16" stroke-width="2"/>
<path d="M126 326 L274 326" stroke="#000000" stroke-opacity=".12" stroke-width="2"/>
<rect x="141" y="127" width="120" height="88" rx="9" fill="#24140c" opacity=".18"/>
<rect x="140" y="124" width="120" height="88" rx="9" fill="#fbf3e6"/>
${texto(200, 140, "CUMBRE", { size: 7.5, fill: o.acento, spacing: 2 })}
<line x1="180" y1="146" x2="220" y2="146" stroke="${o.acento}" stroke-opacity=".45" stroke-width="1.1"/>
${titulos}
${texto(200, ySub, o.subtitulo, { size: 7, fill: o.acento, spacing: 0.5, weight: 800 })}
<circle cx="200" cy="259" r="39" fill="#24140c" opacity=".28"/>
<circle cx="200" cy="256" r="38" fill="#2f1b10" stroke="#ead4b6" stroke-width="5"/>
${granos}
<path d="M172 246 Q200 228 228 246" fill="none" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round" opacity=".45"/>
<path d="M170 288 Q200 304 230 288" fill="none" stroke="#000000" stroke-width="5" stroke-linecap="round" opacity=".22"/>
${texto(200, 321, "TUESTE ARTESANAL", { size: 6.8, fill: "#fbf3e6", spacing: 1.4, weight: 700, opacity: 0.82 })}
<circle cx="300" cy="314" r="30" fill="#fbf3e6" stroke="${o.acento}" stroke-width="3.5"/>
${o.icono}`
}

// ── Iconos de método para la placa ──
function iconoOlla(color: string): string {
    return `<g transform="translate(300 314)" fill="${color}">
<path d="M-17 -5 L17 -5 Q15 15 0 15 Q-15 15 -17 -5 Z"/>
<ellipse cx="0" cy="-5" rx="17" ry="4.5" fill="${color}"/>
<ellipse cx="0" cy="-6" rx="11" ry="2.4" fill="#fbf3e6" opacity=".45"/>
<path d="M-20 -3 Q-28 2 -20 9 M20 -3 Q28 2 20 9" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round"/>
<path d="M-7 -14 Q-11 -19 -6 -24 M4 -14 Q0 -19 5 -24" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>
</g>`
}

function iconoMoka(color: string): string {
    return `<g transform="translate(300 314)">
<path d="M-15 1 L15 1 L10 16 L-10 16 Z" fill="${color}"/>
<path d="M-16 -13 L16 -13 L11 0 L-11 0 Z" fill="${color}"/>
<rect x="-4" y="-19" width="8" height="6" rx="2" fill="${color}"/>
<path d="M15 -10 Q25 -7 22 4" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round"/>
<path d="M-4 -7 Q-7 -3 -3 0 M4 -7 Q1 -3 5 0" fill="none" stroke="#fbf3e6" stroke-width="2" stroke-linecap="round" opacity=".65"/>
</g>`
}

function iconoFiltro(color: string): string {
    return `<g transform="translate(300 314)" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
<path d="M-17 -12 L17 -12 L6 7 L-6 7 Z" fill="${color}" fill-opacity=".16"/>
<path d="M-7 -12 L-4 7 M7 -12 L4 7" stroke-width="2" opacity=".55"/>
<path d="M-5 7 L-5 14 L5 14 L5 7"/>
<line x1="-10" y1="17" x2="10" y2="17"/>
</g>`
}

function iconoGota(color: string): string {
    return `<path transform="translate(300 314) scale(.56) translate(-200 -266)" d="M200 246 C214 262 220 272 214 281 C209 288 191 288 186 281 C180 272 186 262 200 246 Z" fill="${color}"/>`
}

export function escenaChiapasMolido(): Escena {
    return {
        fondo: ["#fbefdd", "#e8c8a2"],
        cuerpo: bolsaMolido({
            claro: "#c48c60", base: "#9c623b", oscuro: "#734424", acento: "#a83a2e",
            titulo: ["CHIAPAS"], subtitulo: "MOLIDO PARA OLLA",
            icono: iconoOlla("#a83a2e"),
        }) + bean(94, 336, -26, "#4a2c1a", 0.88) + bean(306, 340, 24, "#4a2c1a", 0.8),
    }
}

export function escenaEspressoMolido(): Escena {
    return {
        fondo: ["#f2e3d5", "#d8b89a"],
        cuerpo: bolsaMolido({
            claro: "#6f4535", base: "#4a2c20", oscuro: "#2c1811", acento: "#a35a2e",
            titulo: ["ESPRESSO", "CASA"], subtitulo: "MOLIDO FINO",
            icono: iconoMoka("#a35a2e"),
        }) + bean(94, 336, -26, "#3a2014", 0.88) + bean(306, 340, 24, "#3a2014", 0.8),
    }
}

export function escenaMananaMolido(): Escena {
    return {
        fondo: ["#edf4f8", "#c1d7e5"],
        cuerpo: bolsaMolido({
            claro: "#8bb0ca", base: "#5d87a7", oscuro: "#3f627c", acento: "#b9762a",
            titulo: ["MAÑANA"], subtitulo: "MOLIDO MEDIO",
            icono: iconoFiltro("#b9762a"),
        }) + bean(94, 336, -26, "#4a2c1a", 0.88) + bean(306, 340, 24, "#4a2c1a", 0.8),
    }
}

export function escenaDescafeinadoMolido(): Escena {
    return {
        fondo: ["#e9f1ee", "#c2d9d0"],
        cuerpo: bolsaMolido({
            claro: "#8bb5a4", base: "#5f8b7a", oscuro: "#3f6355", acento: "#3f6a5c",
            titulo: ["DESCAFEINADO"], subtitulo: "MOLIDO MEDIO",
            icono: iconoGota("#3f6a5c"),
        }) + bean(94, 336, -26, "#3a2114", 0.86) + bean(306, 340, 24, "#3a2114", 0.8),
    }
}
