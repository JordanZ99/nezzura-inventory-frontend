// ==============================================================================
// src/lib/local/demo/imagenes/accesorios.ts
// Métodos y accesorios para preparar café (fondo azul acero).
// ==============================================================================

import { type Escena, FUENTE_SERIF, texto, bean, vapor } from "./base"

export function escenaPrensaFrancesa(): Escena {
    const malla = Array.from({ length: 7 }, (_, i) =>
        `<line x1="${156 + i * 14}" y1="206" x2="${156 + i * 14}" y2="226"/>`
    ).join("")
    const cuerpo = `<defs>
<linearGradient id="vidrioPrensa" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset=".35" stop-color="#eef7fb" stop-opacity=".18"/><stop offset="1" stop-color="#b9d7e6" stop-opacity=".38"/></linearGradient>
<linearGradient id="cafePrensa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5228"/><stop offset="1" stop-color="#3d1f0e"/></linearGradient>
<linearGradient id="acero" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f2f7fa"/><stop offset=".5" stop-color="#b7c7d2"/><stop offset="1" stop-color="#738896"/></linearGradient>
</defs>
<ellipse cx="200" cy="342" rx="98" ry="14" fill="#1f3447" opacity=".16"/>
<path d="M254 170 Q306 174 302 224 Q298 272 252 286" fill="none" stroke="#8ba2b2" stroke-width="17" stroke-linecap="round"/>
<path d="M254 170 Q306 174 302 224 Q298 272 252 286" fill="none" stroke="#d7e3ea" stroke-width="9" stroke-linecap="round"/>
<path d="M144 180 L256 180 L250 314 Q248 334 226 336 L174 336 Q152 334 150 314 Z" fill="url(#vidrioPrensa)" stroke="#ffffff" stroke-width="3" stroke-opacity=".9"/>
<path d="M152 222 L248 222 L242 312 Q240 328 224 330 L176 330 Q160 328 158 312 Z" fill="url(#cafePrensa)"/>
<ellipse cx="200" cy="222" rx="48" ry="8" fill="#a46636"/>
<g fill="#3a1f0f" opacity=".7"><ellipse cx="178" cy="322" rx="8" ry="3"/><ellipse cx="200" cy="325" rx="10" ry="3.5"/><ellipse cx="222" cy="320" rx="7" ry="3"/></g>
<path d="M164 204 Q162 260 170 310" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity=".28"/>
<rect x="144" y="170" width="112" height="14" rx="4" fill="url(#acero)"/>
<rect x="150" y="328" width="100" height="12" rx="5" fill="url(#acero)"/>
<rect x="152" y="198" width="96" height="12" rx="4" fill="url(#acero)"/>
<g stroke="#5f7482" stroke-width="2" opacity=".65">${malla}</g>
<line x1="200" y1="68" x2="200" y2="200" stroke="#7c919f" stroke-width="7" stroke-linecap="round"/>
<line x1="198" y1="68" x2="198" y2="200" stroke="#eef5f8" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>
<circle cx="200" cy="62" r="17" fill="#2d3d48"/>
<circle cx="194" cy="56" r="5" fill="#718794" opacity=".6"/>
<rect x="176" y="146" width="48" height="20" rx="5" fill="url(#acero)"/>
<path d="M162 164 Q200 176 238 164" fill="none" stroke="#8ea4b3" stroke-width="3"/>
${vapor(200, 140, "#9bb3c2", 0.45, 0.72)}
${bean(100, 328, -24, "#3f2514", 0.85)}
${bean(304, 330, 22, "#3f2514", 0.8)}`
    return { fondo: ["#e9f1f8", "#b3cddd"], cuerpo }
}

export function escenaDripperV60(): Escena {
    const espiral = `<path d="M110 164 Q200 190 290 164" fill="none" stroke="#cdd9e2" stroke-width="3.5" opacity=".8"/>
<path d="M122 188 Q200 212 278 188" fill="none" stroke="#cdd9e2" stroke-width="3.5" opacity=".75"/>
<path d="M136 212 Q200 232 264 212" fill="none" stroke="#cdd9e2" stroke-width="3.5" opacity=".7"/>
<path d="M152 236 Q200 250 248 236" fill="none" stroke="#cdd9e2" stroke-width="3.5" opacity=".65"/>`
    const cuerpo = `<defs>
<linearGradient id="ceramicaV60" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f2f6f9"/><stop offset="1" stop-color="#c9d7e1"/></linearGradient>
<linearGradient id="jarroV60" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity=".65"/><stop offset=".5" stop-color="#e8f3f8" stop-opacity=".25"/><stop offset="1" stop-color="#a9c9da" stop-opacity=".45"/></linearGradient>
</defs>
<ellipse cx="200" cy="342" rx="94" ry="13" fill="#1f3447" opacity=".16"/>
<path d="M146 270 Q100 272 104 302 Q108 326 146 326" fill="none" stroke="#ffffff" stroke-width="14" stroke-linecap="round" opacity=".55"/>
<path d="M146 270 Q100 272 104 302 Q108 326 146 326" fill="none" stroke="#9bb9cb" stroke-width="4" stroke-linecap="round" opacity=".7"/>
<path d="M134 252 L266 252 L254 318 Q252 334 230 334 L170 334 Q148 334 146 318 Z" fill="url(#jarroV60)" stroke="#ffffff" stroke-width="3" stroke-opacity=".9"/>
<path d="M142 282 L258 282 L252 316 Q250 330 230 330 L170 330 Q150 330 148 316 Z" fill="#9a5a2b" opacity=".9"/>
<ellipse cx="200" cy="282" rx="58" ry="9" fill="#b8753d" opacity=".85"/>
<path d="M156 266 L162 316" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity=".45"/>
<path d="M88 142 Q200 180 312 142 L238 262 Q200 276 162 262 Z" fill="url(#ceramicaV60)" stroke="#ffffff" stroke-width="3" stroke-opacity=".9"/>
${espiral}
<path d="M108 148 Q200 120 292 148 Q200 178 108 148 Z" fill="#ffffff"/>
<path d="M122 146 Q200 128 278 146 Q200 166 122 146 Z" fill="#f8fafb" stroke="#d9e4eb" stroke-width="2"/>
<path d="M100 148 l10 -8 10 8 10 -8 10 8 10 -8 10 8 10 -8 10 8 10 -8 10 8 10 -8 10 8 10 -8 10 8 10 -8 10 8" fill="none" stroke="#c3d3dd" stroke-width="2.5" opacity=".8"/>
<ellipse cx="200" cy="148" rx="64" ry="14" fill="#5e3a22"/>
<ellipse cx="200" cy="146" rx="52" ry="10" fill="#7c4c2c"/>
<path d="M162 146 Q200 138 238 146" fill="none" stroke="#a56c44" stroke-width="3" opacity=".7"/>
<path d="M296 162 Q332 170 326 212 Q322 238 300 244" fill="none" stroke="#e9eef2" stroke-width="15" stroke-linecap="round"/>
<path d="M296 162 Q332 170 326 212 Q322 238 300 244" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>
${vapor(200, 128, "#9bb3c2", 0.4, 0.75)}
${bean(86, 326, -22, "#3f2514", 0.85)}
${bean(308, 324, 22, "#3f2514", 0.8)}`
    return { fondo: ["#eaf2f9", "#b5cfe0"], cuerpo }
}

export function escenaFiltrosV60(): Escena {
    const pliegues = `<g stroke="#c5d3dd" stroke-width="2" opacity=".8"><line x1="168" y1="126" x2="180" y2="178"/><line x1="186" y1="122" x2="192" y2="178"/><line x1="204" y1="122" x2="204" y2="178"/><line x1="222" y1="124" x2="216" y2="178"/><line x1="240" y1="130" x2="226" y2="178"/></g>`
    const cuerpo = `<defs>
<linearGradient id="cajaFiltros" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f3f7fa"/><stop offset="1" stop-color="#cfdde6"/></linearGradient>
<linearGradient id="papel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e7eff4"/></linearGradient>
</defs>
<ellipse cx="200" cy="346" rx="110" ry="14" fill="#1f3447" opacity=".15"/>
<path d="M112 136 L288 136 L282 338 Q280 348 268 348 L132 348 Q120 348 118 338 Z" fill="url(#cajaFiltros)" stroke="#ffffff" stroke-width="3"/>
<path d="M112 136 L288 136 L286 180 L114 180 Z" fill="#3f7fb0"/>
<path d="M114 180 L286 180 L285 198 L115 198 Z" fill="#2f668f" opacity=".7"/>
${texto(200, 166, "CUMBRE", { size: 13, fill: "#ffffff", spacing: 4, weight: 800 })}
<path d="M136 120 Q200 86 264 120 L226 176 L174 176 Z" fill="url(#papel)" stroke="#ffffff" stroke-width="3"/>
${pliegues}
<path d="M148 122 Q200 100 252 122" fill="none" stroke="#d7e3eb" stroke-width="3"/>
<rect x="142" y="214" width="116" height="84" rx="10" fill="#edf4f9" stroke="#d4e1ea" stroke-width="2"/>
${texto(200, 250, "FILTROS", { size: 21, family: FUENTE_SERIF, fill: "#28455c" })}
${texto(200, 268, "PAPEL · TAMAÑO 02", { size: 7.6, fill: "#3f7fb0", spacing: 1, weight: 800 })}
<g transform="translate(200 286)"><circle r="19" fill="#3f7fb0"/><text x="0" y="7" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800" fill="#ffffff">100</text></g>
${texto(200, 332, "PIEZAS", { size: 8, fill: "#557086", spacing: 2.4, weight: 800 })}
<path d="M284 238 L322 220 L334 256 L302 276 Z" fill="#ffffff" stroke="#d9e4ec" stroke-width="2"/>
<path d="M292 242 L316 230 L322 252 L302 264 Z" fill="none" stroke="#c8d8e2" stroke-width="2"/>
<path d="M122 250 L94 236 L84 266 L110 282 Z" fill="#ffffff" stroke="#d9e4ec" stroke-width="2"/>
<path d="M114 250 L96 242 L90 260 L106 270 Z" fill="none" stroke="#c8d8e2" stroke-width="2"/>`
    return { fondo: ["#e7f0f8", "#aec8dc"], cuerpo }
}

export function escenaBasculaDigital(): Escena {
    const cuerpo = `<defs>
<linearGradient id="cuerpoBascula" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4d6170"/><stop offset="1" stop-color="#2a3843"/></linearGradient>
<linearGradient id="platoBascula" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e5edf2"/><stop offset="1" stop-color="#9fb2bf"/></linearGradient>
<linearGradient id="tazaPesaje" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#dbe5eb"/><stop offset="1" stop-color="#93a9b8"/></linearGradient>
</defs>
<ellipse cx="200" cy="344" rx="126" ry="15" fill="#172a3a" opacity=".18"/>
<rect x="86" y="214" width="228" height="118" rx="24" fill="url(#cuerpoBascula)"/>
<rect x="100" y="200" width="200" height="46" rx="15" fill="url(#platoBascula)"/>
<rect x="114" y="232" width="172" height="10" rx="5" fill="#17232c" opacity=".35"/>
<g transform="translate(200 206)">
<path d="M-48 0 L48 0 L38 52 Q36 60 24 60 L-24 60 Q-36 60 -38 52 Z" fill="url(#tazaPesaje)" stroke="#ffffff" stroke-width="3"/>
<ellipse cx="0" cy="0" rx="48" ry="13" fill="#f6fafc"/>
<ellipse cx="0" cy="1" rx="40" ry="9" fill="#5c3922"/>
<ellipse cx="0" cy="-2" rx="34" ry="7" fill="#7c4f2f"/>
${bean(-14, -4, -28, "#3d2212", 0.42)}${bean(8, -6, 24, "#3d2212", 0.42)}${bean(20, 0, -12, "#4b2b18", 0.38)}
<path d="M-36 10 L-31 48" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".55"/>
</g>
<rect x="112" y="264" width="122" height="44" rx="8" fill="#122027"/>
<rect x="118" y="270" width="110" height="32" rx="5" fill="#20343c"/>
${texto(173, 295, "18.0 g", { size: 25, fill: "#7fe3bd", family: "Consolas, 'Courier New', monospace", spacing: 1.5 })}
<circle cx="264" cy="276" r="11" fill="#6e8594"/><circle cx="264" cy="276" r="5" fill="#3a4c58"/>
<circle cx="288" cy="276" r="11" fill="#6e8594"/><circle cx="288" cy="276" r="5" fill="#3a4c58"/>
<rect x="252" y="296" width="48" height="8" rx="4" fill="#17232c" opacity=".7"/>
<circle cx="106" cy="250" r="4" fill="#7fe3bd"/>
${bean(72, 330, -22, "#3f2514", 0.8)}${bean(330, 330, 22, "#3f2514", 0.78)}`
    return { fondo: ["#e6eff7", "#a9c5da"], cuerpo }
}

export function escenaMolinoManual(): Escena {
    const cuerpo = `<defs>
<linearGradient id="maderaMolino" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c58b58"/><stop offset=".5" stop-color="#a2673b"/><stop offset="1" stop-color="#6f4224"/></linearGradient>
<linearGradient id="metalMolino" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f0f6f9"/><stop offset=".5" stop-color="#aebfca"/><stop offset="1" stop-color="#6e818e"/></linearGradient>
</defs>
<ellipse cx="200" cy="344" rx="104" ry="14" fill="#1f3447" opacity=".17"/>
<path d="M200 190 L200 148 L278 122" fill="none" stroke="#778b98" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M200 190 L200 148 L278 122" fill="none" stroke="#dfe9ee" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".8"/>
<circle cx="286" cy="119" r="16" fill="#5a3520"/>
<circle cx="282" cy="114" r="5" fill="#9a6a44" opacity=".65"/>
<path d="M152 196 L248 196 L238 234 L162 234 Z" fill="url(#metalMolino)"/>
<path d="M140 176 Q200 156 260 176 L248 202 L152 202 Z" fill="url(#metalMolino)"/>
<ellipse cx="200" cy="176" rx="60" ry="14" fill="#e8f0f4"/>
<ellipse cx="200" cy="177" rx="50" ry="10" fill="#5a3821"/>
${bean(176, 174, -24, "#3d2212", 0.5)}${bean(198, 180, 18, "#3d2212", 0.5)}${bean(222, 173, -8, "#4b2b18", 0.46)}
<rect x="130" y="226" width="140" height="112" rx="14" fill="url(#maderaMolino)"/>
<rect x="130" y="226" width="140" height="16" rx="7" fill="#7a4a29" opacity=".55"/>
<rect x="148" y="262" width="104" height="58" rx="10" fill="#e7c8a4" opacity=".35" stroke="#5e371c" stroke-width="2.5"/>
<path d="M160 276 Q200 268 240 276" fill="none" stroke="#6d4224" stroke-width="2" opacity=".5"/>
<circle cx="200" cy="292" r="11" fill="#5b341b"/>
<circle cx="196" cy="288" r="4" fill="#9d6b43" opacity=".6"/>
<path d="M142 248 Q138 290 148 326" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".18"/>
<rect x="130" y="308" width="140" height="12" rx="4" fill="#754626" opacity=".7"/>
${bean(84, 330, -24, "#3f2514", 0.85)}${bean(318, 328, 22, "#3f2514", 0.8)}${bean(304, 342, -6, "#5a3823", 0.62)}`
    return { fondo: ["#e9f1f8", "#b0cadd"], cuerpo }
}

export function escenaTazaTermica(): Escena {
    const cuerpo = `<defs>
<linearGradient id="termo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4f8fa"/><stop offset=".28" stop-color="#cfdce4"/><stop offset=".58" stop-color="#9bb0be"/><stop offset=".82" stop-color="#dbe6ec"/><stop offset="1" stop-color="#7e95a4"/></linearGradient>
<linearGradient id="tapaTermo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#425968"/><stop offset="1" stop-color="#1f303b"/></linearGradient>
</defs>
<ellipse cx="200" cy="344" rx="80" ry="13" fill="#1b3042" opacity=".18"/>
<path d="M160 152 Q200 144 240 152 L234 314 Q232 336 200 336 Q168 336 166 314 Z" fill="url(#termo)"/>
<path d="M172 162 Q170 250 174 314" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity=".5"/>
<path d="M226 164 Q230 250 226 312" fill="none" stroke="#506575" stroke-width="5" stroke-linecap="round" opacity=".35"/>
<rect x="170" y="222" width="60" height="66" rx="10" fill="#2f4a5c" opacity=".92"/>
<path d="M200 234 l6 12 13 2 -9 9 2 13 -12 -6 -12 6 2 -13 -9 -9 13 -2 Z" fill="#e6b45a" opacity=".9"/>
${texto(200, 276, "350 ml", { size: 13, fill: "#f3f8fb", weight: 800 })}
<rect x="166" y="142" width="68" height="18" rx="6" fill="#2a3e4b"/>
<path d="M154 116 Q200 104 246 116 L244 144 Q200 154 156 144 Z" fill="url(#tapaTermo)"/>
<ellipse cx="200" cy="116" rx="46" ry="11" fill="#3d5564"/>
<ellipse cx="200" cy="115" rx="32" ry="6" fill="#1d2c35"/>
<rect x="188" y="96" width="24" height="12" rx="5" fill="#1d2c35"/>
<path d="M224 100 Q244 102 242 120" fill="none" stroke="#5d7687" stroke-width="5" stroke-linecap="round"/>
${vapor(200, 104, "#9bb3c2", 0.42, 0.72)}
${bean(94, 330, -24, "#3f2514", 0.85)}${bean(306, 330, 22, "#3f2514", 0.8)}`
    return { fondo: ["#eaf2f9", "#b4cedf"], cuerpo }
}

export function escenaJarraVidrio(): Escena {
    const marcas = `<g stroke="#5d7b8e" stroke-width="2" opacity=".55"><line x1="248" y1="214" x2="232" y2="214"/><line x1="248" y1="246" x2="236" y2="246"/><line x1="248" y1="278" x2="232" y2="278"/><line x1="248" y1="310" x2="238" y2="310"/></g>
${texto(220, 218, "600", { size: 8, fill: "#4d6b7f", anchor: "end", weight: 700 })}
${texto(220, 250, "400", { size: 8, fill: "#4d6b7f", anchor: "end", weight: 700 })}
${texto(220, 282, "200", { size: 8, fill: "#4d6b7f", anchor: "end", weight: 700 })}`
    const cuerpo = `<defs>
<linearGradient id="vidrioJarra" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity=".65"/><stop offset=".4" stop-color="#ecf5fa" stop-opacity=".22"/><stop offset="1" stop-color="#a9c8da" stop-opacity=".45"/></linearGradient>
<linearGradient id="cafeJarra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b06c38"/><stop offset="1" stop-color="#4a2612"/></linearGradient>
</defs>
<ellipse cx="200" cy="344" rx="100" ry="14" fill="#1b3042" opacity=".17"/>
<path d="M244 156 Q302 158 296 212 Q290 258 244 266" fill="none" stroke="#ffffff" stroke-width="16" stroke-linecap="round" opacity=".6"/>
<path d="M244 156 Q302 158 296 212 Q290 258 244 266" fill="none" stroke="#9dbccd" stroke-width="5" stroke-linecap="round" opacity=".75"/>
<path d="M132 136 Q152 130 166 116 L170 136 L248 136 L242 316 Q240 336 214 336 L170 336 Q144 336 142 316 Z" fill="url(#vidrioJarra)" stroke="#ffffff" stroke-width="3.5" stroke-opacity=".92"/>
<path d="M146 194 L244 194 L239 314 Q238 330 214 330 L172 330 Q148 330 147 314 Z" fill="url(#cafeJarra)"/>
<ellipse cx="195" cy="194" rx="49" ry="8" fill="#c07f49"/>
<path d="M158 208 L164 310" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity=".32"/>
${marcas}
<path d="M192 146 L198 232" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".45"/>
<ellipse cx="195" cy="136" rx="58" ry="13" fill="#ffffff" opacity=".35" stroke="#ffffff" stroke-width="2.5"/>
<path d="M238 206 L248 204 L244 240 L236 238 Z" fill="#ffffff" opacity=".35"/>
${bean(88, 328, -24, "#3f2514", 0.85)}${bean(310, 328, 22, "#3f2514", 0.8)}`
    return { fondo: ["#e8f1f8", "#aec9dc"], cuerpo }
}
