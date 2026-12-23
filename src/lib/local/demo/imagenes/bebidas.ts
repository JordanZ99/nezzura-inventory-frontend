// ==============================================================================
// src/lib/local/demo/imagenes/bebidas.ts
// Cafés y frappes preparados de la barra de cafetería.
// ==============================================================================

import { type Escena, bean, vapor } from "./base"

export function escenaEspressoDoble(): Escena {
    const cuerpo = `<defs>
<linearGradient id="taza" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fffaf2"/><stop offset=".55" stop-color="#f3e3ce"/><stop offset="1" stop-color="#dcc4a8"/></linearGradient>
</defs>
<ellipse cx="200" cy="322" rx="112" ry="20" fill="#3a2114" opacity=".13"/>
<ellipse cx="200" cy="312" rx="104" ry="23" fill="#eddecb"/>
<ellipse cx="200" cy="306" rx="104" ry="22" fill="#fdf8f0"/>
<ellipse cx="200" cy="306" rx="72" ry="12" fill="#e7d4ba"/>
<path d="M250 226 Q296 226 290 262 Q284 294 244 288" fill="none" stroke="#e3ceb2" stroke-width="18" stroke-linecap="round"/>
<path d="M250 226 Q296 226 290 262 Q284 294 244 288" fill="none" stroke="#fff8ef" stroke-width="10" stroke-linecap="round"/>
<ellipse cx="200" cy="306" rx="58" ry="12" fill="#b79774" opacity=".45"/>
<path d="M146 210 Q146 292 174 300 Q200 306 226 300 Q254 292 254 210 Z" fill="url(#taza)"/>
<path d="M150 222 Q152 282 172 294" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".55"/>
<ellipse cx="200" cy="210" rx="54" ry="15" fill="#f5e6d2"/>
<ellipse cx="200" cy="210" rx="47" ry="12" fill="#3a1f12"/>
<ellipse cx="200" cy="209" rx="42" ry="10" fill="#6f3d1f"/>
<ellipse cx="200" cy="209" rx="34" ry="8" fill="#c4823f"/>
<path d="M170 209 Q192 201 218 207 Q230 211 226 214 Q194 218 170 214 Z" fill="#e4ad67"/>
<path d="M186 209 Q200 205 214 210" fill="none" stroke="#f4cc93" stroke-width="3" stroke-linecap="round" opacity=".85"/>
${vapor(200, 188, "#b9895f", 0.5, 0.85)}
${bean(110, 300, -28, "#4e2f1d", 0.85)}
${bean(292, 302, 24, "#4e2f1d", 0.8)}
${bean(88, 326, 12, "#6a4429", 0.7)}`
    return { fondo: ["#f5e7d8", "#dbb795"], cuerpo }
}

export function escenaFiltradoDia(): Escena {
    const cuerpo = `<defs>
<linearGradient id="jarro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a15b2c"/><stop offset="1" stop-color="#5a2f16"/></linearGradient>
<linearGradient id="ceramica" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9e3ec"/></linearGradient>
</defs>
<ellipse cx="200" cy="340" rx="106" ry="15" fill="#3a2114" opacity=".14"/>
<path d="M250 252 Q292 250 286 290 Q280 320 246 312" fill="none" stroke="#ffffff" stroke-width="14" stroke-linecap="round" opacity=".65"/>
<path d="M250 252 Q292 250 286 290 Q280 320 246 312" fill="none" stroke="#b9cfdf" stroke-width="4" stroke-linecap="round" opacity=".6"/>
<path d="M144 234 L256 234 L248 324 Q246 338 226 338 L174 338 Q154 338 152 324 Z" fill="#ffffff" opacity=".45"/>
<path d="M152 268 L248 268 L244 322 Q242 332 226 332 L174 332 Q158 332 156 322 Z" fill="url(#jarro)"/>
<ellipse cx="200" cy="268" rx="48" ry="9" fill="#b56c37"/>
<path d="M144 234 L256 234 L248 324 Q246 338 226 338 L174 338 Q154 338 152 324 Z" fill="none" stroke="#ffffff" stroke-width="3" stroke-opacity=".85"/>
<path d="M158 248 L160 318" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".4"/>
<ellipse cx="200" cy="234" rx="56" ry="12" fill="#ffffff" opacity=".45" stroke="#ffffff" stroke-width="2"/>
<path d="M132 158 L268 158 L246 116 Q200 108 154 116 Z" fill="#f7eddc" stroke="#e2d2b9" stroke-width="2"/>
<path d="M150 118 l8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6 8 -6 8 6" fill="none" stroke="#d8c5a8" stroke-width="2" opacity=".7"/>
<path d="M116 158 L284 158 L234 238 L166 238 Z" fill="url(#ceramica)"/>
<path d="M242 158 L284 158 L234 238 L214 238 Z" fill="#aebfd0" opacity=".32"/>
<path d="M140 178 Q200 192 262 180" fill="none" stroke="#c9d6e2" stroke-width="3.5" stroke-linecap="round"/>
<path d="M152 198 Q200 210 250 200" fill="none" stroke="#c9d6e2" stroke-width="3.5" stroke-linecap="round"/>
<path d="M164 218 Q200 228 238 218" fill="none" stroke="#c9d6e2" stroke-width="3.5" stroke-linecap="round"/>
<ellipse cx="200" cy="158" rx="84" ry="19" fill="#ffffff"/>
<ellipse cx="200" cy="158" rx="76" ry="15" fill="#f5edde"/>
<ellipse cx="200" cy="159" rx="63" ry="11" fill="#5e3a22"/>
<ellipse cx="200" cy="158" rx="52" ry="8" fill="#7a4a2c"/>
<path d="M166 158 Q200 150 234 158" fill="none" stroke="#a06a45" stroke-width="3" opacity=".7"/>
${vapor(200, 114, "#b9895f", 0.45, 0.9)}
${bean(94, 324, -24, "#4a2c1a", 0.88)}
${bean(302, 326, 22, "#4a2c1a", 0.85)}`
    return { fondo: ["#f6efe4", "#dcc8ad"], cuerpo }
}

export function escenaCapuchino(): Escena {
    const cuerpo = `<defs>
<linearGradient id="tazaCap" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fffaf3"/><stop offset=".5" stop-color="#f4e6d4"/><stop offset="1" stop-color="#dcc5aa"/></linearGradient>
<radialGradient id="espuma" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#fffaf1"/><stop offset="1" stop-color="#efdcc4"/></radialGradient>
</defs>
<ellipse cx="200" cy="326" rx="112" ry="20" fill="#3a2114" opacity=".13"/>
<ellipse cx="200" cy="316" rx="106" ry="24" fill="#ecdcc8"/>
<ellipse cx="200" cy="310" rx="106" ry="23" fill="#fdf7ee"/>
<ellipse cx="200" cy="310" rx="74" ry="13" fill="#e7d3b9"/>
<path d="M260 236 Q312 236 304 272 Q296 302 254 296" fill="none" stroke="#e3ceb2" stroke-width="20" stroke-linecap="round"/>
<path d="M260 236 Q312 236 304 272 Q296 302 254 296" fill="none" stroke="#fff8ef" stroke-width="12" stroke-linecap="round"/>
<ellipse cx="200" cy="310" rx="64" ry="12" fill="#b79774" opacity=".4"/>
<path d="M128 218 Q128 306 200 316 Q272 306 272 218 Z" fill="url(#tazaCap)"/>
<path d="M134 232 Q138 288 172 302" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity=".55"/>
<path d="M140 268 Q200 286 260 268" fill="none" stroke="#d8b790" stroke-width="5" opacity=".55"/>
<ellipse cx="200" cy="218" rx="72" ry="19" fill="#f6e7d3"/>
<ellipse cx="200" cy="218" rx="64" ry="15" fill="url(#espuma)"/>
<path d="M200 230 C188 220 176 218 176 210 C176 203 186 202 192 208 C196 212 198 216 200 220 C202 216 204 212 208 208 C214 202 224 203 224 210 C224 218 212 220 200 230 Z" fill="#b57a45" opacity=".9"/>
<path d="M200 226 C194 220 196 214 200 212 C204 214 206 220 200 226 Z" fill="#f7e7cf" opacity=".7"/>
<g fill="#8a5a36" opacity=".55"><circle cx="168" cy="216" r="1.8"/><circle cx="174" cy="224" r="1.5"/><circle cx="230" cy="214" r="1.8"/><circle cx="236" cy="222" r="1.5"/><circle cx="156" cy="210" r="1.4"/><circle cx="244" cy="210" r="1.4"/></g>
${vapor(200, 186, "#b9895f", 0.5, 0.95)}
${bean(96, 306, -26, "#4e2f1d", 0.8)}
${bean(300, 304, 24, "#4e2f1d", 0.8)}`
    return { fondo: ["#f2e2d2", "#d3b08f"], cuerpo }
}

export function escenaLatteVainilla(): Escena {
    const flor = `<g transform="translate(294 252)"><g fill="#fffaf0" stroke="#e8dcc4" stroke-width="1.5"><ellipse cx="0" cy="-8" rx="4.5" ry="9"/><ellipse cx="0" cy="-8" rx="4.5" ry="9" transform="rotate(72)"/><ellipse cx="0" cy="-8" rx="4.5" ry="9" transform="rotate(144)"/><ellipse cx="0" cy="-8" rx="4.5" ry="9" transform="rotate(216)"/><ellipse cx="0" cy="-8" rx="4.5" ry="9" transform="rotate(288)"/></g><circle r="4" fill="#e9b949"/></g>`
    const cuerpo = `<defs>
<linearGradient id="latte" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e7ca"/><stop offset=".14" stop-color="#f1dcb6"/><stop offset=".24" stop-color="#b97a45"/><stop offset=".55" stop-color="#d4a26c"/><stop offset=".85" stop-color="#f0dcb8"/><stop offset="1" stop-color="#f7ead2"/></linearGradient>
</defs>
<ellipse cx="200" cy="346" rx="94" ry="13" fill="#3a2114" opacity=".14"/>
<ellipse cx="200" cy="338" rx="78" ry="13" fill="#b78a5e"/>
<ellipse cx="200" cy="334" rx="72" ry="11" fill="#c99b6d"/>
<path d="M152 140 L248 140 L234 316 Q232 334 200 334 Q168 334 166 316 Z" fill="#ffffff" opacity=".28"/>
<path d="M158 172 L242 172 L231 312 Q229 326 200 326 Q171 326 169 312 Z" fill="url(#latte)"/>
<path d="M158 205 Q200 215 242 205" fill="none" stroke="#8a5527" stroke-width="3" opacity=".4"/>
<path d="M159 216 Q200 226 241 216" fill="none" stroke="#fff2dc" stroke-width="2.5" opacity=".5"/>
<ellipse cx="200" cy="172" rx="42" ry="10" fill="#f7e8ce"/>
<ellipse cx="200" cy="171" rx="33" ry="7" fill="#fffaf0"/>
<path d="M152 140 L248 140 L234 316 Q232 334 200 334 Q168 334 166 316 Z" fill="none" stroke="#ffffff" stroke-width="3" stroke-opacity=".85"/>
<ellipse cx="200" cy="140" rx="48" ry="11" fill="#ffffff" opacity=".35" stroke="#ffffff" stroke-width="2.5"/>
<path d="M164 158 L173 306" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity=".38"/>
${vapor(200, 128, "#b9895f", 0.45, 0.85)}
<path d="M110 330 Q100 302 112 282" fill="none" stroke="#5f3d24" stroke-width="8" stroke-linecap="round"/>
<path d="M110 330 Q100 302 112 282" fill="none" stroke="#8a5f38" stroke-width="2.5" stroke-linecap="round"/>
${flor}`
    return { fondo: ["#fbf1dd", "#ecd2a2"], cuerpo }
}

export function escenaColdBrew(): Escena {
    const cuerpo = `<defs>
<linearGradient id="frio" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a4a2a"/><stop offset=".35" stop-color="#4a2a17"/><stop offset="1" stop-color="#24130b"/></linearGradient>
</defs>
<ellipse cx="200" cy="344" rx="92" ry="13" fill="#1f3a44" opacity=".18"/>
<path d="M240 168 L288 86" fill="none" stroke="#eef6f7" stroke-width="13" stroke-linecap="round"/>
<path d="M240 168 L288 86" fill="none" stroke="#3f8c9c" stroke-width="7" stroke-linecap="round" stroke-dasharray="10 12"/>
<path d="M154 146 L246 146 L235 322 Q233 334 200 334 Q167 334 165 322 Z" fill="url(#frio)"/>
<ellipse cx="200" cy="146" rx="45" ry="10" fill="#8a5a36"/>
<rect x="164" y="166" width="34" height="34" rx="7" transform="rotate(-14 181 183)" fill="#ffffff" opacity=".25" stroke="#ffffff" stroke-opacity=".4" stroke-width="2"/>
<rect x="204" y="196" width="32" height="32" rx="7" transform="rotate(16 220 212)" fill="#ffffff" opacity=".22" stroke="#ffffff" stroke-opacity=".35" stroke-width="2"/>
<rect x="172" y="238" width="30" height="30" rx="6" transform="rotate(6 187 253)" fill="#ffffff" opacity=".2" stroke="#ffffff" stroke-opacity=".3" stroke-width="2"/>
<path d="M152 128 L248 128 L235 320 Q233 338 200 338 Q167 338 165 320 Z" fill="#ffffff" opacity=".2"/>
<path d="M152 128 L248 128 L235 320 Q233 338 200 338 Q167 338 165 320 Z" fill="none" stroke="#ffffff" stroke-width="3" stroke-opacity=".9"/>
<ellipse cx="200" cy="128" rx="48" ry="11" fill="#ffffff" opacity=".35" stroke="#ffffff" stroke-width="2.5"/>
<path d="M162 148 L171 310" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity=".35"/>
<g fill="#ffffff" opacity=".5"><circle cx="160" cy="196" r="3"/><circle cx="243" cy="180" r="3"/><circle cx="157" cy="252" r="3.5"/><circle cx="239" cy="242" r="3"/><circle cx="162" cy="296" r="2.5"/><circle cx="234" cy="292" r="2.5"/></g>
${bean(104, 330, -22, "#3f2414", 0.9)}
${bean(298, 330, 24, "#3f2414", 0.85)}`
    return { fondo: ["#dceff2", "#a8cfd8"], cuerpo }
}

interface OpcionesFrappe {
    fondo: [string, string]
    bebida: [string, string, string]
    popote: string
    caramelo?: boolean
}

function escenaFrappe(o: OpcionesFrappe): Escena {
    const [claro, medio, oscuro] = o.bebida
    const adorno = o.caramelo
        ? `<g fill="none" stroke="#b5621b" stroke-width="4" stroke-linecap="round"><path d="M162 152 Q176 136 190 150 T218 150 T240 144"/><path d="M170 132 Q184 118 200 130 T230 128"/><path d="M152 162 q-1 14 5 20"/><path d="M246 160 q3 12 -4 20"/><path d="M196 112 q6 6 12 2"/></g>`
        : `<g fill="#6b4028" opacity=".55"><circle cx="178" cy="144" r="2"/><circle cx="192" cy="130" r="1.8"/><circle cx="212" cy="138" r="2"/><circle cx="224" cy="124" r="1.6"/><circle cx="188" cy="112" r="1.6"/></g>${bean(212, 124, 24, "#5a3521", 0.55)}`

    const cuerpo = `<defs>
<linearGradient id="frappe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${claro}"/><stop offset=".5" stop-color="${medio}"/><stop offset="1" stop-color="${oscuro}"/></linearGradient>
</defs>
<ellipse cx="200" cy="346" rx="94" ry="13" fill="#3a2114" opacity=".15"/>
<path d="M232 150 L278 78" fill="none" stroke="#fff6e8" stroke-width="13" stroke-linecap="round"/>
<path d="M232 150 L278 78" fill="none" stroke="${o.popote}" stroke-width="6" stroke-linecap="round" stroke-dasharray="10 11"/>
<path d="M152 140 L248 140 L234 322 Q232 336 200 336 Q168 336 166 322 Z" fill="url(#frappe)"/>
<path d="M160 230 Q200 250 240 228" fill="none" stroke="#fff1dc" stroke-width="5" stroke-linecap="round" opacity=".35"/>
<path d="M164 270 Q200 290 236 268" fill="none" stroke="#fff1dc" stroke-width="5" stroke-linecap="round" opacity=".3"/>
<path d="M168 304 Q200 318 232 302" fill="none" stroke="#fff1dc" stroke-width="4" stroke-linecap="round" opacity=".25"/>
<path d="M152 140 L248 140 L234 322 Q232 336 200 336 Q168 336 166 322 Z" fill="none" stroke="#ffffff" stroke-width="3" stroke-opacity=".9"/>
<ellipse cx="200" cy="140" rx="48" ry="11" fill="#ffffff" opacity=".25" stroke="#ffffff" stroke-width="2.5"/>
<path d="M162 154 L171 312" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity=".35"/>
<ellipse cx="200" cy="156" rx="54" ry="22" fill="#fffaf2"/>
<ellipse cx="200" cy="138" rx="42" ry="20" fill="#fffaf2"/>
<ellipse cx="200" cy="122" rx="28" ry="16" fill="#fffaf2"/>
<ellipse cx="200" cy="110" rx="14" ry="10" fill="#fffaf2"/>
<path d="M158 158 Q178 142 200 154 Q222 142 242 158" fill="none" stroke="#e7d4bd" stroke-width="3.5" stroke-linecap="round"/>
<path d="M170 136 Q188 126 200 138 Q214 126 230 136" fill="none" stroke="#e7d4bd" stroke-width="3" stroke-linecap="round"/>
${adorno}
${bean(104, 332, -22, "#3f2414", 0.88)}
${bean(298, 332, 24, "#3f2414", 0.82)}`
    return { fondo: o.fondo, cuerpo }
}

export function escenaFrappeCafe(): Escena {
    return escenaFrappe({
        fondo: ["#f4e6d9", "#d8bba0"],
        bebida: ["#e8cba7", "#c69a6d", "#9f7248"],
        popote: "#b9875a",
    })
}

export function escenaFrappeCaramelo(): Escena {
    return escenaFrappe({
        fondo: ["#fbe9c9", "#e6bc80"],
        bebida: ["#efc482", "#cc8735", "#9f5f1c"],
        popote: "#c27a26",
        caramelo: true,
    })
}
