// ==============================================================================
// src/lib/local/demo/imagenes/insumos.ts
// Insumos internos de barra: leche, jarabes y crema para batir.
// ==============================================================================

import { type Escena, FUENTE_SERIF, texto, sombra } from "./base"

/** Cartón de bebida con tapa de rosca, etiqueta de color y volumen. */
function carton(o: {
    fondoEtiqueta: string
    tinta: string
    acento: string
    titulo: string
    subtitulo: string
    volumen: string
    motivo: string
}): string {
    return `<defs>
<linearGradient id="carton" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f7f8f8"/><stop offset="1" stop-color="#dfe5e8"/></linearGradient>
</defs>
<ellipse cx="200" cy="344" rx="104" ry="14" fill="#243447" opacity=".15"/>
<path d="M150 150 L200 108 L250 150 Z" fill="#f2f5f6"/>
<path d="M200 108 L250 150 L235 150 L200 124 Z" fill="#d7dfe3" opacity=".75"/>
<line x1="200" y1="108" x2="200" y2="150" stroke="#d3dce1" stroke-width="2"/>
<rect x="186" y="88" width="28" height="24" rx="5" fill="${o.acento}"/>
<rect x="182" y="84" width="36" height="10" rx="4" fill="${o.acento}"/>
<rect x="150" y="150" width="100" height="184" rx="9" fill="url(#carton)"/>
<rect x="150" y="150" width="100" height="22" fill="${o.fondoEtiqueta}" opacity=".85"/>
<rect x="158" y="188" width="84" height="112" rx="10" fill="${o.fondoEtiqueta}"/>
<rect x="158" y="188" width="84" height="26" rx="10" fill="${o.acento}" opacity=".18"/>
${o.motivo}
${texto(200, 212, "CUMBRE", { size: 7.5, fill: o.tinta, spacing: 2 })}
${texto(200, 238, o.titulo, { size: 19, family: FUENTE_SERIF, fill: o.tinta, spacing: 0.4 })}
${texto(200, 252, o.subtitulo, { size: 7.2, fill: o.acento, spacing: 1, weight: 800 })}
<line x1="180" y1="262" x2="220" y2="262" stroke="${o.acento}" stroke-opacity=".45" stroke-width="1.2"/>
${texto(200, 280, o.volumen, { size: 15, fill: o.tinta, weight: 800 })}
<path d="M150 150 L158 158 L158 322 Q158 334 168 334 L142 334 Q142 326 142 314 L142 158 Z" fill="#ffffff" opacity=".3"/>
<rect x="150" y="150" width="100" height="184" rx="9" fill="none" stroke="#c3cdd2" stroke-width="2"/>`
}

export function escenaLecheEntera(): Escena {
    const vaso = `<g transform="translate(304 268)">
<ellipse cx="0" cy="62" rx="44" ry="8" fill="#1f3b50" opacity=".15"/>
<path d="M-32 0 L32 0 L27 58 Q26 64 18 64 L-18 64 Q-26 64 -27 58 Z" fill="#ffffff" opacity=".35"/>
<path d="M-30 20 L30 20 L26 56 Q25 61 18 61 L-18 61 Q-25 61 -26 56 Z" fill="#fbfdff"/>
<path d="M-30 20 Q0 26 30 20 L27 56 Q26 61 18 61 L-18 61 Q-25 61 -26 56 Z" fill="#f4f8fb"/>
<path d="M-30 20 Q0 14 30 20" fill="none" stroke="#c9dceb" stroke-width="3"/>
<path d="M-32 0 L32 0 L27 58 Q26 64 18 64 L-18 64 Q-26 64 -27 58 Z" fill="none" stroke="#ffffff" stroke-width="3" stroke-opacity=".9"/>
<path d="M-22 8 L-18 54" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".6"/>
</g>`
    const gota = `<path d="M118 118 C132 136 138 146 132 156 C127 164 109 164 104 156 C98 146 104 136 118 118 Z" fill="#4b90c6" opacity=".75"/><path d="M112 142 q-4 8 2 12" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".65"/>`
    const cuerpo = carton({
        fondoEtiqueta: "#edf6fd", tinta: "#1f4e78", acento: "#2f78b5",
        titulo: "LECHE", subtitulo: "ENTERA · UHT", volumen: "1 L", motivo: gota,
    }) + vaso
    return { fondo: ["#eaf4fb", "#b7d5ea"], cuerpo }
}

export function escenaJarabeVainilla(): Escena {
    const botella = `<defs>
<linearGradient id="vidrioVainilla" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fbe8bf"/><stop offset=".45" stop-color="#edc987"/><stop offset="1" stop-color="#c18c45"/></linearGradient>
</defs>
<ellipse cx="200" cy="346" rx="82" ry="12" fill="#3a2814" opacity=".16"/>
<rect x="180" y="118" width="40" height="48" fill="url(#vidrioVainilla)"/>
<rect x="176" y="112" width="48" height="12" rx="4" fill="#63391d"/>
<rect x="172" y="86" width="56" height="30" rx="10" fill="#4b2a16"/>
<rect x="178" y="92" width="14" height="18" rx="4" fill="#7a4a2a" opacity=".6"/>
<rect x="150" y="152" width="100" height="186" rx="26" fill="url(#vidrioVainilla)"/>
<path d="M162 176 Q162 310 174 322" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity=".4"/>
<path d="M238 172 Q240 240 236 316" fill="none" stroke="#8a5a20" stroke-width="5" stroke-linecap="round" opacity=".25"/>
<rect x="160" y="198" width="80" height="105" rx="10" fill="#fbf3e2"/>
<rect x="160" y="198" width="80" height="105" rx="10" fill="none" stroke="#d9b06a" stroke-width="2"/>
${texto(200, 218, "CUMBRE", { size: 7, fill: "#8a5a20", spacing: 2 })}
${texto(200, 242, "VAINILLA", { size: 15, family: FUENTE_SERIF, fill: "#4d2f17" })}
${texto(200, 256, "JARABE DE BARRA", { size: 6.6, fill: "#a06e27", spacing: 0.9, weight: 800 })}
<g fill="#f3e3c4" stroke="#c9944a" stroke-width="1.4"><ellipse cx="200" cy="278" rx="5" ry="10"/><ellipse cx="200" cy="278" rx="5" ry="10" transform="rotate(60 200 278)"/><ellipse cx="200" cy="278" rx="5" ry="10" transform="rotate(120 200 278)"/><ellipse cx="200" cy="278" rx="5" ry="10" transform="rotate(180 200 278)"/><ellipse cx="200" cy="278" rx="5" ry="10" transform="rotate(240 200 278)"/><ellipse cx="200" cy="278" rx="5" ry="10" transform="rotate(300 200 278)"/></g>
<circle cx="200" cy="278" r="4.5" fill="#d59a3d"/>
<rect x="150" y="152" width="100" height="186" rx="26" fill="none" stroke="#ffffff" stroke-width="3" stroke-opacity=".75"/>`
    const vainas = `<g transform="translate(300 294) rotate(18)">
<path d="M-8 -78 Q-16 -30 -8 34 Q-4 58 2 62 Q8 58 8 34 Q12 -30 4 -78 Z" fill="#4a2b15"/>
<path d="M-4 -70 Q-8 -28 -2 36" fill="none" stroke="#7a4d2a" stroke-width="2.5" opacity=".7"/>
<path d="M16 -64 Q10 -18 18 44 Q22 64 27 66 Q33 62 31 40 Q34 -16 24 -68 Z" fill="#5c351b"/>
<g transform="translate(-2 -64)"><g fill="#fffaf0" stroke="#ecd8b8" stroke-width="1.2"><ellipse cx="0" cy="-7" rx="4" ry="8"/><ellipse cx="0" cy="-7" rx="4" ry="8" transform="rotate(72)"/><ellipse cx="0" cy="-7" rx="4" ry="8" transform="rotate(144)"/><ellipse cx="0" cy="-7" rx="4" ry="8" transform="rotate(216)"/><ellipse cx="0" cy="-7" rx="4" ry="8" transform="rotate(288)"/></g><circle r="3.5" fill="#e2ab45"/></g>
</g>`
    return { fondo: ["#fbf3e2", "#ead5ab"], cuerpo: botella + vainas }
}

export function escenaJarabeCaramelo(): Escena {
    const botella = `<defs>
<linearGradient id="vidrioCaramelo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e8aa56"/><stop offset=".48" stop-color="#bf7422"/><stop offset="1" stop-color="#7a4212"/></linearGradient>
</defs>
<ellipse cx="200" cy="346" rx="82" ry="12" fill="#3a2110" opacity=".18"/>
<rect x="180" y="118" width="40" height="48" fill="url(#vidrioCaramelo)"/>
<rect x="176" y="112" width="48" height="12" rx="4" fill="#542d10"/>
<rect x="172" y="86" width="56" height="30" rx="10" fill="#3d200c"/>
<rect x="178" y="92" width="14" height="18" rx="4" fill="#6d4220" opacity=".6"/>
<rect x="150" y="152" width="100" height="186" rx="26" fill="url(#vidrioCaramelo)"/>
<path d="M162 176 Q162 310 174 322" fill="none" stroke="#fff1d6" stroke-width="7" stroke-linecap="round" opacity=".38"/>
<path d="M238 172 Q240 240 236 316" fill="none" stroke="#4f2a0c" stroke-width="5" stroke-linecap="round" opacity=".28"/>
<rect x="160" y="198" width="80" height="105" rx="10" fill="#fbf1de"/>
<rect x="160" y="198" width="80" height="105" rx="10" fill="none" stroke="#b57124" stroke-width="2"/>
${texto(200, 218, "CUMBRE", { size: 7, fill: "#8c4c17", spacing: 2 })}
${texto(200, 242, "CARAMELO", { size: 14, family: FUENTE_SERIF, fill: "#45260f" })}
${texto(200, 256, "JARABE DE BARRA", { size: 6.6, fill: "#a3611e", spacing: 0.9, weight: 800 })}
<g transform="translate(200 279)"><rect x="-16" y="-8" width="17" height="17" rx="4" fill="#d99336"/><rect x="-2" y="-12" width="18" height="18" rx="4" fill="#c07a22"/><rect x="-8" y="5" width="19" height="17" rx="4" fill="#e4a44c"/><path d="M-12 -4 l6 -2 M2 -8 l6 -2 M-4 10 l7 -2" stroke="#f7d59c" stroke-width="2" stroke-linecap="round" opacity=".75"/></g>
<rect x="150" y="152" width="100" height="186" rx="26" fill="none" stroke="#ffffff" stroke-width="3" stroke-opacity=".65"/>`
    const caramelo = `<g transform="translate(296 304)">
<ellipse cx="0" cy="38" rx="40" ry="8" fill="#5a3512" opacity=".18"/>
<path d="M-24 6 Q-10 -12 8 0 Q24 10 12 26 Q-2 42 -22 30 Q-36 20 -24 6 Z" fill="#c97d24"/>
<path d="M-16 10 Q-4 0 6 8 Q14 16 6 24 Q-4 32 -16 24 Q-24 18 -16 10 Z" fill="#e3a24a"/>
<path d="M-12 12 Q-2 6 4 12" fill="none" stroke="#f8dca8" stroke-width="3" stroke-linecap="round" opacity=".8"/>
<path d="M24 -30 Q34 -22 28 -10 Q24 -2 16 -8" fill="none" stroke="#b96c1d" stroke-width="6" stroke-linecap="round"/>
</g>`
 return { fondo: ["#fbe9c9", "#e6bc80"], cuerpo: botella + caramelo }
}

export function escenaCremaParaBatir(): Escena {
    const cuerpo = `<defs>
<radialGradient id="crema" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#f4e2e8"/></radialGradient>
<linearGradient id="cartonRosa" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#fbf3f5"/><stop offset="1" stop-color="#e8d3da"/></linearGradient>
</defs>
${sombra(200, 344, 108, 14)}
<g transform="translate(-30 0)">
<path d="M150 150 L200 108 L250 150 Z" fill="#fbf1f4"/>
<path d="M200 108 L250 150 L235 150 L200 124 Z" fill="#e6cfd7" opacity=".75"/>
<rect x="188" y="84" width="24" height="26" rx="5" fill="#c96486"/>
<rect x="150" y="150" width="100" height="184" rx="9" fill="url(#cartonRosa)"/>
<rect x="158" y="186" width="84" height="116" rx="10" fill="#fff4f7"/>
<rect x="158" y="186" width="84" height="28" rx="10" fill="#d27b98" opacity=".2"/>
${texto(200, 212, "CUMBRE", { size: 7.5, fill: "#8a455c", spacing: 2 })}
${texto(200, 238, "CREMA", { size: 19, family: FUENTE_SERIF, fill: "#5d2c3d" })}
${texto(200, 252, "PARA BATIR", { size: 7.2, fill: "#c25d7f", spacing: 1.2, weight: 800 })}
<line x1="180" y1="262" x2="220" y2="262" stroke="#d27b98" stroke-opacity=".5" stroke-width="1.2"/>
<path d="M184 286 Q186 270 200 266 Q214 270 216 286 Z" fill="#f4c3d3"/>
<path d="M190 286 Q192 276 200 273 Q208 276 210 286 Z" fill="#ffffff" opacity=".85"/>
${texto(200, 298, "500 ml", { size: 11, fill: "#8a455c", weight: 800 })}
<rect x="150" y="150" width="100" height="184" rx="9" fill="none" stroke="#d5b8c2" stroke-width="2"/>
</g>
<g transform="translate(286 288)">
<ellipse cx="0" cy="36" rx="58" ry="11" fill="#4a2a35" opacity=".15"/>
<path d="M-54 -4 Q-46 40 0 42 Q46 40 54 -4 Z" fill="#fffafc" stroke="#e3c6d0" stroke-width="3"/>
<path d="M-50 2 Q0 16 50 2" fill="none" stroke="#e9cdd6" stroke-width="4"/>
<path d="M-36 -8 Q-34 -32 -16 -46 Q-2 -56 6 -46 Q14 -36 12 -18 Q26 -28 30 -14 Q36 -2 28 8 Q6 18 -24 8 Q-38 4 -36 -8 Z" fill="url(#crema)" stroke="#edd6de" stroke-width="2.5"/>
<path d="M-22 -10 Q-14 -28 0 -34 Q4 -24 -4 -12 Q-12 -2 -22 -10 Z" fill="#ffffff" opacity=".85"/>
<path d="M8 -8 Q16 -20 22 -14 Q24 -6 16 0 Q8 4 8 -8 Z" fill="#ffffff" opacity=".8"/>
<path d="M-30 14 Q0 24 30 14" fill="none" stroke="#e6c7d2" stroke-width="3" stroke-linecap="round"/>
</g>`
    return { fondo: ["#fdf0f4", "#efc9d6"], cuerpo }
}
