/**
 * Configuración del catálogo público de un tenant.
 */

/** Elemento posicionado dentro del hero (migración 049, mini-canva).
 *  Coordenadas en PORCENTAJES del viewport (0-100); así la misma layout
 *  escala en móvil sin configuración extra. WYSIWYG en el editor. */
export interface HeroElemento {
    id: string
    /** 'texto' | 'logo' | 'redes' | 'red' | 'boton' */
    tipo: string
    /** Posición del borde superior-izquierdo, % del ancho/alto del hero */
    x: number
    y: number
    /** Ancho del elemento, % del hero (texto/logo: controla salto de línea/tamaño) */
    w?: number
    /** Solo texto: contenido, tipografía, tamaño px (desktop), color, peso, alineación.
     *  boton: texto del CTA + tamaño.  red: la red social que representa. */
    texto?: string
    fuente?: string      // clave de FUENTES_CATALOGO
    tamano?: number      // px en desktop; el render móvil escala ~0.62x
    color?: string       // hex #RRGGBB (texto del elemento, fondo del botón)
    peso?: string        // '400' | '600' | '700' | '800'
    align?: string       // 'left' | 'center' | 'right'
     red?: string         // 'instagram' | 'facebook' | 'tiktok' | 'whatsapp' (tipo 'red')
    /** Solo boton: radio del borde en px (999 = píldora; 0 = cuadrado). Ausente = píldora */
    radio?: number
    /** Solo boton: 'catalogo' (bajar al catálogo, default) | 'maps' (abrir Ubicación en Google Maps) */
    accion?: string
    /** Solo boton: 'solido' (default) | 'outline' (fantasma: fondo translúcido + borde de 2px) */
    estilo?: string
    /** Solo boton: color del texto del CTA; ''/ausente = automático por contraste */
    color_texto?: string
}

/** Reglas del bloque Hero (migración 049, Fase 1). Dict PARCIAL:
 *  todo lo ausente usa los defaults del render público. */
export interface HeroLayout {
    /** Posición del bloque de texto: 'centro' | 'arriba-izq' | 'abajo-izq' */
    texto_posicion?: "centro" | "arriba-izq" | "abajo-izq";
    /** Mostrar el logo circular (null/true = visible) */
    mostrar_logo?: boolean;
    /** Mostrar iconos de redes sociales del negocio (null/false = oculto) */
    mostrar_redes?: boolean;
    /** Mostrar el botón "Ver el catálogo" (null/true = visible) */
    mostrar_boton?: boolean;
    /** Mini-canva (Fase 2): elementos posicionados libremente.
     *  No vacío → el render público SOLO dibuja estos elementos. */
    elementos?: HeroElemento[];
    /** Layout INDEPENDIENTE para teléfono. Ausente → móvil hereda
     *  'elementos' escalado. El editor móvil escribe aquí directamente. */
    elementos_movil?: HeroElemento[];
}
export interface EditorialGuiaOpcion {
    nombre: string;
    resultado: string;
    descripcion: string;
}

/** Configuración del test de recomendación de la plantilla Editorial (mig 115). */
export interface EditorialGuia {
    mostrar?: boolean;
    nav?: string;
    titulo?: string;
    etiqueta?: string;
    resultados?: string[];
    opciones?: EditorialGuiaOpcion[];
}

/** Sección "Sobre el negocio" de la plantilla Editorial (mig 117).
 *  `imagen` es una URL de Cloudinary (o dataURL en la demo local). */
export interface EditorialSobre {
    mostrar?: boolean;
    titulo?: string;
    texto?: string;
    imagen?: string;
}

export interface CatalogoConfig {
    id: number;
    slug: string;
    activo: boolean;
    tema: string;
    template: string;  // 'grid-clasico' | 'grid-card' | 'menu' | 'menu-fotos' | 'editorial' | 'carta' | 'vitrina' | 'comic' | 'personalizado'
    /** Diseño a medida cuando template='personalizado' (mig 118): 'santa-fe' | 'menu-pdf' | ... */
    personalizado_id?: string;
    /** Miniaturas en plantillas tipo carta (Carta y personalizados de carta impresa, mig 118) */
    carta_fotos?: boolean;
    titulo: string;
    subtitulo: string;
    mostrar_precios: boolean;
    mostrar_stock: boolean;
    mostrar_categorias: boolean;
    /** null = el tenant nunca tocó el toggle (cada plantilla decide su default) */
    agrupar_por_categoria?: boolean | null;
    columnas_movil?: number;
    permitir_descarga?: boolean;
    ocultar_agotados?: boolean;
    /** Modo sin inventario (mig 109): false ⇒ el catálogo ignora stock/agotados */
    controlar_inventario?: boolean;
    relacion_imagen?: string;  // '1:1' (default) | '4:5' | '4:3' - relación global de las fotos de producto
    /** Fuente display del catálogo (migración 044): 'serif' default; claves en lib/catalogo-fuentes.ts */
    fuente?: string;
    banner_url?: string;
    banner_url_movil?: string;
    /** 'gradiente' | 'imagen' | 'hero' (pantalla completa) | 'portada' (tapa editorial con logo y título al pie) */
    hero_estilo?: string;
    banner_texto_color?: string;
    banner_mostrar_texto?: boolean;
    banner_mostrar_logo?: boolean;
    /** Iconos de redes sociales del negocio sobre el banner/hero (migración 059): null/true = visibles */
    banner_mostrar_redes?: boolean;
    anuncio_texto?: string;
    /** Fondo del catálogo con imagen (migración 045): '' = usa el color del tema */
    fondo_url?: string;
    /** Modo de dibujado: 'cover' (foto completa) | 'repeat' (textura tileada) */
    fondo_modo?: string;
    /** Opacidad de la imagen sobre el color de fondo (0-100) */
    fondo_opacidad?: number;
    /** Color hex bajo la imagen; '' = color del tema */
    fondo_color?: string;
    /** Portada Hero a pantalla completa (migración 047) */
    /** Imagen hero escritorio (crop 16:9, 1920×1080) */
    hero_url?: string;
    /** Imagen hero móvil (crop retrato, 750×1334); '' = usa hero_url centrado */
    hero_url_movil?: string;
    /** Color hex del velo sobre la imagen; '' = gradiente oscuro del tema */
    hero_color?: string;
    /** Opacidad del velo (0-100) */
    hero_opacidad?: number;
    /** Layout personalizable del hero (migración 049, Fase 1): dict PARCIAL.
     *  Claves ausentes = defaults (texto centro, logo/botón visibles, sin redes). */
    hero_layout?: HeroLayout;
    /** Canasta de compras del catálogo (migración 083): null/false = oculta */
    canasta_activada?: boolean;
    /** A dónde dirige el checkout: 'whatsapp' (wa.me, texto pre-cargado) | 'instagram' (DM + mensaje al portapapeles) */
    canasta_destino?: string;
    /** Apertura del mensaje del pedido (migración 084): vacío = '¡Hola {título}! Quiero hacer un pedido:' sin emoji */
    canasta_mensaje?: string;
    /** Categoría que se dibuja en el panel marmoleado de la plantilla Menú (mig 100). Vacío = ninguna */
    seccion_destacada?: string;
    /** Mensaje grande al final del menú (mig 101). Vacío = no se muestra */
    mensaje_cierre?: string;
    /** Logo transparente de la portada editorial (mig 102). Vacío = logo normal */
    portada_logo_url?: string;
    /** Frase del hero de la plantilla Editorial (mig 115). Vacío = usa titulo */
    frase_hero?: string;
    /** Título de la sección de productos de la plantilla Editorial (mig 115) */
    editorial_titulo_catalogo?: string;
    /** Test de recomendación configurable de la plantilla Editorial (mig 115) */
    editorial_guia?: EditorialGuia;
    /** Banda "Sobre el negocio" configurable de la plantilla Editorial (mig 117) */
    editorial_sobre?: EditorialSobre;
    /** Fondo/tratamiento de la portada en las plantillas full-page (mig 120).
     *  'auto' = portada de firma de la plantilla; 'topografia' | 'gradiente' |
     *  'imagen' | 'compacta'. La 'imagen' reutiliza hero_url/banner_url y velo. */
    portada_estilo?: string;
    /** Modo "Filas" (mig 121): cada sección como carril horizontal con flechas
     *  en escritorio y swipe en móvil (Editorial, Vitrina y Comic). */
    secciones_filas?: boolean;
    logo?: string;
    /** Contacto del tenant (GET /catalogo_gestion): para el mini canva del hero */
    telefono?: string;
    instagram?: string;
    facebook?: string;
    tiktok?: string;
    /** Ubicación del negocio (Plus Code o link de Google Maps): habilita "Cómo llegar" en el botón del hero */
    maps?: string;
    created_at?: string;
}

export interface Categoria {
    id: string;
    nombre: string;
    slug: string;
    total_productos: number;
    visible_en_catalogo?: boolean;
    /** Posición manual (drag & drop en Personalización > Catálogo). NULL = alfabético al final. */
    orden?: number | null;
    /** Título visible en el menú (mig 101); vacío = usar el nombre de la categoría */
    titulo_publico?: string;
    /** Nota de sección bajo el título en el menú (mig 101) */
    nota?: string;
    /** Categoría padre (mig 110): null = sección raíz */
    parent_id?: string | null;
    /** Nombre de la sección padre (mig 110); null en raíces */
    padre?: string | null;
}

/** Textos públicos por categoría que acompañan GET /public/catalogo/{slug} (mig 101). */
export interface CategoriaMetaPublica {
    titulo: string;
    nota: string;
}

// ── Contrato público del catálogo (GET /public/catalogo/{slug}) ──
// Tipos ÚNICOS compartidos por CatalogoView, las plantillas, el modal y la
// canasta. Antes cada archivo redefinía su propia copia y ya habían divergido
// (el modal conocía tamano_cm/precios que las listas no declaraban).

/** Variación pública de un producto: precio y stock propios por presentación. */
export interface VariacionPublica {
    id: number;
    nombre: string;
    precio: number;
    /** URL relativa al backend o absoluta de la foto de la variación */
    foto?: string;
    /** Tamaño propio de la variación (migración 066): pill "X cm" del modal */
    tamano_cm?: number | null;
    /** Stock propio (lotes con variacion_id); undefined = sin dato */
    stock?: number;
}

/** Producto tal cual lo devuelve GET /public/catalogo/{slug}. */
export interface ProductoPublico {
    producto: string;
    descripcion: string;
    imagen: string;
    precio_venta: number;
    /** Rango de precios de los lotes CON stock (backend): undefined = un solo precio */
    precio_min?: number;
    precio_max?: number;
    /** 0 en servicios y compuestos (sin inventario propio) */
    stock_total: number;
    categoria: string[];
    /** Galería completa: principal + extras de producto_imagenes */
    imagenes?: string[];
    /** Sufijo del precio en el catálogo ("c/u", "por kilo", "por litro"...) */
    sufijo_precio?: string;
    tamano_cm?: number;
    /** 'stock' | 'servicio' | 'compuesto' */
    tipo_producto?: string;
    variaciones?: VariacionPublica[];
    /** Desglose por lote [{precio, stock}] – solo productos SIN variaciones */
    precios?: { precio: number; stock: number }[];
    /** Posición ordinal por unidades vendidas activas (1 = más vendido); ausente = sin ventas */
    ranking_ventas?: number;
}

/** Config pública que expone el endpoint: CatalogoConfig sin identidad
 *  (id/slug/activo) ni contacto del negocio (ese viaja en `contacto`).
 *  Fuente backend: database/catalogo.py::_config_publica. */
export type CatalogoConfigPublico = Omit<
    CatalogoConfig,
    "id" | "slug" | "activo" | "telefono" | "instagram" | "facebook" | "tiktok" | "maps" | "created_at"
> & {
    /** Nombre del negocio (tenants.empresa) expuesto para la imagen OG. */
    empresa?: string;
};

/** Paleta ligada a las variables CSS del tema activo ([data-theme] en <html>):
 *  referencias var(--...), nunca colores literales. */
export interface PaletaTema {
    bg: string;
    bgCard: string;
    text: string;
    textMuted: string;
    primary: string;
    primaryDark: string;
    border: string;
    gradient: string;
}

/** Datos de contacto del negocio que acompañan la respuesta pública. */
export interface ContactoNegocio {
    telefono: string;
    correo: string;
    instagram: string;
    facebook: string;
    tiktok: string;
    sitio_web: string;
    maps: string;
}

/** Respuesta completa de GET /public/catalogo/{slug}. */
export interface RespuestaCatalogo {
    config: CatalogoConfigPublico;
    productos: ProductoPublico[];
    /** Orden manual de categorías (drag & drop): {nombre: posición} */
    orden_categorias?: Record<string, number>;
    /** Título público y nota por categoría (mig 101): {nombre: {titulo, nota}} */
    categorias_meta?: Record<string, CategoriaMetaPublica>;
    /** Mapa subsección → sección padre (mig 110); las raíces no aparecen */
    categorias_padre?: Record<string, string>;
    contacto?: ContactoNegocio;
    /** Giro del negocio ('restaurante' | 'tienda' | 'servicios') para textos públicos. */
    giro?: string;
    /** Idiomas activos además del español (migración 104). */
    idiomas?: IdiomaDisponible[];
}

/** Idioma traducido disponible para el catálogo público. */
export interface IdiomaDisponible {
    codigo: string;
    nombre: string;
}

/** Contenido traducible de la configuración (JSON de catalogo_traducciones). */
export interface TraduccionConfigContenido {
    titulo?: string;
    subtitulo?: string;
    anuncio_texto?: string;
    mensaje_cierre?: string;
    canasta_mensaje?: string;
}

export interface TraduccionHeroContenido {
    texto?: string;
}

export interface TraduccionCategoriaContenido {
    /** Nombre corto para etiquetas/tags (ej. Bebidas → Drinks). */
    nombre?: string;
    /** Título de la sección en el menú (catalogo_meta.titulo). */
    titulo?: string;
    nota?: string;
}

export interface TraduccionProductoContenido {
    nombre?: string;
    descripcion?: string;
    sufijo_precio?: string;
}

/** JSON por idioma del contenido del negocio (migración 104). */
export interface TraduccionCatalogo {
    config?: TraduccionConfigContenido;
    /** Textos del hero por id de elemento (el.muk…). */
    hero?: Record<string, TraduccionHeroContenido>;
    /** Clave = nombre interno original de la categoría. */
    categorias?: Record<string, TraduccionCategoriaContenido>;
    /** Clave = nombre original del producto en español. */
    productos?: Record<string, TraduccionProductoContenido>;
    /** Clave = id de la variación (string) → nombre traducido. */
    variaciones?: Record<string, string>;
}

/** Respuesta de GET /public/catalogo/{slug}/traduccion/{idioma}. */
export interface RespuestaTraduccionCatalogo {
    idioma: string;
    contenido: TraduccionCatalogo;
    actualizado_en?: string | null;
}

/** Contrato que CatalogoView pasa a cada plantilla (mapa TEMPLATES). */
export interface CatalogoPlantillaProps {
    productos: ProductoPublico[];
    config: CatalogoConfigPublico;
    tema: PaletaTema;
    busqueda: string;
    agrupado: boolean;
    onAbrirProducto?: (p: ProductoPublico) => void;
    ordenCategorias?: Record<string, number>;
    /** Título público y nota por categoría (mig 101), solo usado por el template Menú */
    categoriasMeta?: Record<string, CategoriaMetaPublica>;
    /** Mapa subsección → sección padre (mig 110). */
    categoriasPadre?: Record<string, string>;
    /** Giro del negocio para textos públicos ("Menú" en restaurante). */
    giro?: string;
}
