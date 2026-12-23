// ==============================================================================
// src/lib/local/demo/imagenes/reposteria.ts
// Repostería artesanal de la tostadora: galleta, brownie, concha y panqué.
// ==============================================================================

import { type Escena, texto, bean, sombra } from "./base"

export function escenaGalletaAvena(): Escena {
    const chips = [
        [154, 208, -18], [236, 198, 22], [188, 176, 8], [258, 248, -12],
        [140, 264, 16], [206, 254, -24], [220, 286, 10], [172, 300, -8],
        [268, 214, 28], [162, 242, 4],
    ].map(([x, y, r], i) => bean(x, y, r, i % 2 ? "#3f2313" : "#5b3520", 0.52, 0.92)).join("")
    const avena = `<g fill="#f5dfb2" opacity=".85"><ellipse cx="180" cy="222" rx="7" ry="3" transform="rotate(22 180 222)"/><ellipse cx="242" cy="230" rx="7" ry="3" transform="rotate(-28 242 230)"/><ellipse cx="206" cy="196" rx="6" ry="2.6" transform="rotate(-8 206 196)"/><ellipse cx="146" cy="240" rx="6" ry="2.6" transform="rotate(48 146 240)"/><ellipse cx="228" cy="270" rx="7" ry="3" transform="rotate(-12 228 270)"/><ellipse cx="184" cy="274" rx="6" ry="2.6" transform="rotate(30 184 274)"/><ellipse cx="264" cy="282" rx="6" ry="2.4" transform="rotate(18 264 282)"/><ellipse cx="126" cy="286" rx="6" ry="2.4" transform="rotate(-24 126 286)"/></g>`
    const migas = [[94, 320], [112, 334], [304, 318], [326, 304], [286, 338], [70, 306]].map(([x, y], i) =>
        `<circle cx="${x}" cy="${y}" r="${i % 2 ? 3 : 4.5}" fill="#b9793f" opacity=".75"/>`
    ).join("")
    const cuerpo = `<defs>
<radialGradient id="galleta" cx="42%" cy="34%" r="72%"><stop offset="0" stop-color="#e6b777"/><stop offset=".58" stop-color="#c88a4c"/><stop offset="1" stop-color="#9b6232"/></radialGradient>
</defs>
<ellipse cx="200" cy="306" rx="132" ry="38" fill="#f4e5cf"/>
<ellipse cx="200" cy="302" rx="122" ry="32" fill="#fffaf2"/>
<ellipse cx="200" cy="304" rx="110" ry="26" fill="#ead4b9" opacity=".65"/>
${sombra(200, 306, 100, 18, "#4a2c18", 0.16)}
<path d="M110 238 Q102 204 126 180 Q142 152 178 148 Q212 134 246 150 Q280 154 292 184 Q314 214 300 250 Q300 284 268 300 Q242 322 204 318 Q166 322 138 300 Q112 278 110 238 Z" fill="url(#galleta)" stroke="#8a552b" stroke-width="4"/>
<path d="M126 226 Q128 190 160 168 Q190 150 222 158 Q260 160 276 190" fill="none" stroke="#f2cf9b" stroke-width="7" stroke-linecap="round" opacity=".45"/>
<g fill="#8f5a2e" opacity=".35"><circle cx="166" cy="206" r="4"/><circle cx="250" cy="234" r="5"/><circle cx="196" cy="290" r="4"/><circle cx="144" cy="284" r="3.5"/><circle cx="238" cy="172" r="3.5"/><circle cx="204" cy="158" r="3"/></g>
${avena}
${chips}
${migas}
<g transform="translate(312 150) rotate(14)"><rect x="-22" y="-28" width="44" height="56" rx="8" fill="#fffaf2" stroke="#d8b98e" stroke-width="2"/><path d="M-12 -14 Q0 -22 12 -14 M-12 0 Q0 -8 12 0 M-12 14 Q0 6 12 14" fill="none" stroke="#b98545" stroke-width="3" stroke-linecap="round"/></g>`
    return { fondo: ["#fbf0df", "#e6c79c"], cuerpo }
}

export function escenaBrownie(): Escena {
    const cuerpo = `<defs>
<linearGradient id="brownieTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b3a22"/><stop offset=".5" stop-color="#4a2414"/><stop offset="1" stop-color="#2e140b"/></linearGradient>
<linearGradient id="brownieSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b1c0f"/><stop offset="1" stop-color="#22100a"/></linearGradient>
<linearGradient id="dulceLeche" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f0c27c"/><stop offset="1" stop-color="#c88636"/></linearGradient>
</defs>
<ellipse cx="200" cy="306" rx="134" ry="38" fill="#f3e0c8"/>
<ellipse cx="200" cy="302" rx="122" ry="32" fill="#fffaf2"/>
<path d="M112 166 L288 156 L300 288 L124 300 Z" fill="#f4e8d6" opacity=".55"/>
${sombra(200, 308, 106, 20, "#2e160c", 0.22)}
<g transform="translate(10 -10) rotate(-5 200 236)">
<path d="M124 174 L278 164 L288 280 L134 292 Z" fill="url(#brownieSide)"/>
<path d="M124 174 L278 164 L270 160 L116 170 Z" fill="#7a4528"/>
<path d="M116 170 L270 160 L280 272 L128 284 Z" fill="url(#brownieTop)" stroke="#241009" stroke-width="2"/>
<path d="M136 186 Q180 172 224 180 Q254 186 266 178" fill="none" stroke="#9a5c38" stroke-width="4" stroke-linecap="round" opacity=".65"/>
<g fill="#c9864a" opacity=".65"><ellipse cx="158" cy="206" rx="6" ry="3.5" transform="rotate(18 158 206)"/><ellipse cx="226" cy="246" rx="7" ry="3.5" transform="rotate(-14 226 246)"/><ellipse cx="176" cy="262" rx="5" ry="3" transform="rotate(30 176 262)"/><ellipse cx="246" cy="196" rx="5" ry="3" transform="rotate(-26 246 196)"/></g>
</g>
<g transform="translate(0 8) rotate(3 200 250)">
<path d="M112 236 L278 224 L288 296 L122 308 Z" fill="url(#brownieSide)"/>
<path d="M112 236 L278 224 L270 220 L104 232 Z" fill="#7a4528"/>
<path d="M104 232 L270 220 L280 288 L116 300 Z" fill="url(#brownieTop)" stroke="#241009" stroke-width="2"/>
<path d="M120 250 Q162 234 206 242 Q240 248 266 238" fill="none" stroke="url(#dulceLeche)" stroke-width="7" stroke-linecap="round"/>
<path d="M128 266 Q170 252 214 258 Q246 262 270 254" fill="none" stroke="url(#dulceLeche)" stroke-width="5" stroke-linecap="round" opacity=".85"/>
<g fill="#c9864a" opacity=".7"><ellipse cx="150" cy="248" rx="7" ry="4" transform="rotate(20 150 248)"/><ellipse cx="232" cy="272" rx="8" ry="4" transform="rotate(-12 232 272)"/><ellipse cx="186" cy="282" rx="6" ry="3.5" transform="rotate(32 186 282)"/><ellipse cx="248" cy="246" rx="6" ry="3" transform="rotate(-24 248 246)"/></g>
${bean(176, 246, 24, "#2c160c", 0.55)}
</g>
${bean(86, 306, -26, "#3f2414", 0.85)}
${bean(318, 300, 20, "#3f2414", 0.8)}
${bean(304, 322, -6, "#5a3823", 0.68)}
<g fill="#5a2e18" opacity=".7"><circle cx="120" cy="320" r="4"/><circle cx="136" cy="332" r="3"/><circle cx="284" cy="330" r="4"/><circle cx="270" cy="338" r="2.6"/></g>`
    return { fondo: ["#f5e8d8", "#d9b995"], cuerpo }
}

export function escenaConchaCafe(): Escena {
    const surcos = `<g fill="none" stroke="#5c351d" stroke-width="4" stroke-linecap="round" opacity=".82">
<path d="M200 176 Q180 200 168 240 Q160 268 164 292"/>
<path d="M200 176 Q222 198 234 238 Q242 266 238 290"/>
<path d="M200 176 Q158 190 136 222 Q122 246 122 270"/>
<path d="M200 176 Q244 188 266 218 Q280 242 280 266"/>
<path d="M200 176 Q146 188 112 224"/>
<path d="M200 176 Q256 186 290 220"/>
<path d="M200 176 Q166 230 156 286"/>
<path d="M200 176 Q236 228 246 284"/>
</g>`
    const azucar = `<g fill="#fff7ea" opacity=".85"><circle cx="168" cy="214" r="2.2"/><circle cx="232" cy="206" r="2"/><circle cx="146" cy="252" r="2.4"/><circle cx="256" cy="250" r="2.2"/><circle cx="190" cy="262" r="1.8"/><circle cx="218" cy="238" r="2"/><circle cx="206" cy="290" r="2"/><circle cx="264" cy="222" r="1.6"/><circle cx="136" cy="230" r="1.8"/></g>`
    const cuerpo = `<defs>
<radialGradient id="panConcha" cx="44%" cy="36%" r="70%"><stop offset="0" stop-color="#f0c583"/><stop offset=".65" stop-color="#d59a53"/><stop offset="1" stop-color="#a86d34"/></radialGradient>
<radialGradient id="costraConcha" cx="42%" cy="32%" r="72%"><stop offset="0" stop-color="#c99262"/><stop offset=".55" stop-color="#9c633c"/><stop offset="1" stop-color="#694022"/></radialGradient>
</defs>
<ellipse cx="200" cy="304" rx="136" ry="38" fill="#f4e2c6"/>
<ellipse cx="200" cy="300" rx="124" ry="32" fill="#fffaf2"/>
<ellipse cx="200" cy="302" rx="110" ry="26" fill="#ecd7b9" opacity=".65"/>
${sombra(200, 306, 104, 18, "#4a2c18", 0.17)}
<path d="M110 272 Q108 258 124 260 Q140 246 164 248 Q174 228 200 228 Q226 228 236 248 Q260 246 276 260 Q292 258 290 272 Q300 296 274 314 Q244 334 200 334 Q156 334 126 314 Q100 296 110 272 Z" fill="url(#panConcha)" stroke="#9a632f" stroke-width="3"/>
<ellipse cx="200" cy="236" rx="94" ry="76" fill="url(#costraConcha)" stroke="#5a371e" stroke-width="4"/>
<path d="M122 224 Q140 176 200 168 Q260 172 278 222" fill="none" stroke="#e2b383" stroke-width="6" stroke-linecap="round" opacity=".4"/>
${surcos}
${azucar}
<path d="M122 278 Q152 318 200 322 Q248 318 278 278" fill="none" stroke="#f4d5a8" stroke-width="5" stroke-linecap="round" opacity=".35"/>
<g fill="#b97b42" opacity=".8"><circle cx="92" cy="318" r="5"/><circle cx="112" cy="332" r="3.4"/><circle cx="310" cy="314" r="4.5"/><circle cx="290" cy="332" r="3"/><circle cx="328" cy="296" r="3"/></g>
<g transform="translate(86 164) rotate(-7)"><circle r="22" fill="#fffaf2" stroke="#d8b98e" stroke-width="2"/><path d="M-12 0 Q0 -10 12 0 Q0 10 -12 0 Z" fill="#6f4027"/><path d="M-5 0 Q0 -3 5 0" fill="none" stroke="#f5e6d3" stroke-width="2.4" stroke-linecap="round"/></g>`
    return { fondo: ["#fbead7", "#e9c39a"], cuerpo }
}

export function escenaPanqueCafeNuez(): Escena {
    const nueces = [[148, 214], [252, 238], [206, 178], [170, 272], [244, 286]].map(([x, y], i) =>
        `<g transform="translate(${x} ${y}) rotate(${i % 2 ? 24 : -18})"><ellipse rx="16" ry="12" fill="#b88145"/><path d="M-12 0 Q-4 -8 6 -2 Q0 6 -8 4 M-2 -8 Q4 -4 10 -6 M2 6 Q8 4 12 0" fill="none" stroke="#7a4f26" stroke-width="2.4" stroke-linecap="round"/></g>`
    ).join("")
    const cuerpo = `<defs>
<linearGradient id="panqueCostra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b06f32"/><stop offset="1" stop-color="#7e481f"/></linearGradient>
<linearGradient id="panqueMigajon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2cf95"/><stop offset=".55" stop-color="#d8a868"/><stop offset="1" stop-color="#b57f47"/></linearGradient>
<linearGradient id="glaseado" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff4dd"/><stop offset="1" stop-color="#e6c494"/></linearGradient>
</defs>
<ellipse cx="200" cy="310" rx="138" ry="38" fill="#f4e2c8"/>
<ellipse cx="200" cy="306" rx="126" ry="32" fill="#fffaf2"/>
<ellipse cx="200" cy="308" rx="112" ry="26" fill="#ead4b7" opacity=".65"/>
${sombra(200, 310, 108, 18, "#4a2c18", 0.18)}
<g transform="translate(40 -14) rotate(8 210 220)">
<path d="M148 180 Q210 138 272 180 L274 286 Q210 306 146 286 Z" fill="url(#panqueCostra)" stroke="#6f3e1c" stroke-width="3"/>
<path d="M158 188 Q210 154 262 188 L264 278 Q210 296 156 278 Z" fill="url(#panqueMigajon)"/>
</g>
<g transform="translate(-18 10) rotate(-3 200 240)">
<path d="M124 152 Q200 122 276 152 L282 304 Q278 322 256 326 L144 326 Q122 322 118 304 Z" fill="url(#panqueCostra)" stroke="#6f3e1c" stroke-width="4"/>
<path d="M138 168 Q200 142 262 168 L266 298 Q262 310 248 314 L152 314 Q138 310 134 298 Z" fill="url(#panqueMigajon)"/>
<path d="M142 192 Q174 176 200 190 Q232 204 258 186" fill="none" stroke="#9c6532" stroke-width="7" stroke-linecap="round" opacity=".45"/>
<path d="M136 250 Q170 232 202 246 Q232 260 262 244" fill="none" stroke="#9c6532" stroke-width="7" stroke-linecap="round" opacity=".4"/>
<path d="M140 286 Q176 272 208 284 Q236 294 260 282" fill="none" stroke="#a56d38" stroke-width="5" stroke-linecap="round" opacity=".35"/>
${nueces}
<path d="M132 164 Q156 152 184 160 Q176 176 156 178 Q138 178 132 164 Z" fill="url(#glaseado)"/>
<path d="M214 148 Q244 144 268 158 Q258 174 234 172 Q218 166 214 148 Z" fill="url(#glaseado)" opacity=".9"/>
<path d="M164 176 Q160 192 168 202 M236 170 Q242 186 236 198" fill="none" stroke="#fff2d8" stroke-width="5" stroke-linecap="round" opacity=".85"/>
${bean(184, 232, 20, "#3f2414", 0.62)}
${bean(224, 286, -16, "#3f2414", 0.58)}
</g>
${bean(88, 322, -24, "#3f2414", 0.82)}
${bean(318, 322, 22, "#3f2414", 0.78)}
<g fill="#b57942" opacity=".8"><circle cx="108" cy="334" r="4"/><circle cx="294" cy="338" r="3.6"/><circle cx="330" cy="306" r="3"/><circle cx="76" cy="304" r="3"/></g>
${texto(200, 368, "CUMBRE · HORNEADO EN CASA", { size: 8, fill: "#7a4d2b", spacing: 1.8, weight: 800, opacity: 0.7 })}`
    return { fondo: ["#fbf0dd", "#e5c193"], cuerpo }
}
