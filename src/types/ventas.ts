export interface ItemCarrito {
    producto: string;
    cantidad: number;
    precio_real: number;
    id_lote?: string;
    // Nombre de la variación vendida (ej. "Doble", "S") — cambia el precio
    variacion?: string;
    // Venta libre (migración 036): texto libre para el ticket ("Cereal",
    // "Silla usada") y costo opcional capturado en el POS. Solo el renglón
    // del producto genérico 'Venta libre' los lleva.
    descripcion?: string;
    costo?: number;
    // Categoría del tenant elegida en el POS (migración 060); solo venta libre
    categoria?: string;
}

export interface Venta {
    id: number;
    n_ticket: number;
    fecha: string;
    producto: string;
    cantidad: number;
    precio_lista: number;
    precio_real: number;
    costo_unitario: number;
    total_venta: number;
    ganancia_bruta: number;
    estado: string;
    // 'stock' | 'servicio' | 'compuesto' — para saber en el historial si la venta consumió inventario
    tipo_producto?: string;
    // Nombre de la variación vendida (ej. "Doble", "S") — vacío = sin variación
    variacion?: string;
    // Venta libre (migración 036): texto libre del renglón ("Cereal",
    // "Silla usada"); solo lo traen las ventas del producto genérico.
    descripcion?: string | null;
    // Categoría del tenant (migración 060); solo venta libre, null = sin categoría
    categoria?: string | null;
    // Consumo real de materiales de una venta COMPUESTA (solo compuestos)
    consumo?: { material: string; id_lote: string | null; cantidad: number; costo: number }[] | null;
    // Orden (ticket) a la que pertenece el renglón (migración 032)
    orden_id?: string;
}

// Pago individual dentro de un ticket (efectivo o tarjeta; el mixto son varios)
export interface PagoOrden {
    metodo: string;
    monto: number;
    referencia?: string | null;
    terminal_id?: string | null;
    terminal_nombre?: string | null;
    comision?: number;
}

// Terminal bancaria del negocio con su tarifa real (Fase B)
export interface Terminal {
    id: string;
    nombre: string;
    banco?: string | null;
    comision_debito_pct: number;
    comision_credito_pct: number;
    comision_fija: number;
    activo: boolean;
    // Integración con terminal física (migración 111). null/undefined = solo comisión manual.
    proveedor?: "mercadopago" | string | null;
    proveedor_terminal_id?: string | null;
    predeterminada?: boolean;
}

// Terminal descubierta en la cuenta de Mercado Pago (Orders API).
export interface TerminalMercadoPago {
    id: string;
    pos_id?: string | null;
    store_id?: string | null;
    external_pos_id?: string | null;
    operating_mode?: string | null;
}

export type EstadoPagoTerminal =
    | "enviando" | "pendiente" | "aprobado" | "registrado" | "rechazado"
    | "cancelado" | "expirado" | "cancelando" | "revisar" | "error" | "reembolsado";

// Pago en una terminal física (pagos_terminal, migración 111).
export interface PagoTerminal {
    id: string;
    terminal_id?: string | null;
    mesa_id?: string | null;
    proveedor: string;
    proveedor_order_id?: string | null;
    estado: EstadoPagoTerminal;
    estado_proveedor?: string | null;
    estado_detalle?: string | null;
    monto: number;
    mensaje?: string | null;
    orden_id?: string | null;
    creado_en?: string;
    actualizado_en?: string;
}

// Turno de caja con arqueo (Fase C)
export interface Turno {
    id: string;
    estado: "Abierto" | "Cerrado";
    abierta_en: string;
    cerrada_en: string | null;
    monto_apertura: number;
    efectivo_esperado: number | null;
    efectivo_contado: number | null;
    diferencia: number | null;
    notas?: string | null;
    num_ordenes: number;
    total_turno: number;
    efectivo_cobrado: number;
}

// Ticket/orden de venta: cabecera de un cobro que agrupa sus renglones
export interface Orden {
    id: string;
    n_ticket: number;
    fecha: string;
    total: number;
    ganancia: number;
    cantidad_items: number;
    estado: string; // 'Activa' | 'Anulada'
    ventas: Venta[];
    // Cobro (Fase A): NULL/undefined en órdenes legadas = "No registrado"
    metodo_pago?: string | null; // 'efectivo' | 'tarjeta_debito' | 'tarjeta_credito' | 'mixto'
    pagos?: PagoOrden[] | null;
    propina?: number;
    monto_recibido?: number | null;
    cambio?: number | null;
    comision_total?: number;
    turno_id?: string | null;
    // Mesa de origen (Fase 2): snapshot del ticket cobrado en mesa
    mesa_id?: string | null;
    mesa_nombre?: string | null;
}

// ── Estadísticas server-side: respuestas de la BDD, no dumps de renglones ──

// Totales de UN producto en el período (GET /stats/productos)
export interface StatsProducto {
    producto: string;
    total: number;
    unidades: number;
    ganancia: number;
    num_ventas: number;
}

// Totales de UNA categoría en el período (GET /stats/resumen → top_categorias)
export interface StatsCategoria {
    categoria: string;
    total: number;
    unidades: number;
    ganancia: number;
    num_ventas: number;
}

// Totales de la ventana anterior de igual duración (comparativa del Resumen)
export interface AnteriorStats {
    total_vendido: number;
    ganancia_bruta: number;
    total_gastos: number;
    ganancia_neta: number;
}

// KPIs del período (GET /stats/resumen)
export interface ResumenStats {
    total_vendido: number;
    ganancia_bruta: number;
    unidades: number;
    num_ventas: number;
    num_anuladas: number;
    tickets: number;
    ticket_promedio: number;
    total_gastos: number;
    gastos_pendientes: number;
    cobros_por_metodo: {
        efectivo: number;
        tarjeta_debito: number;
        tarjeta_credito: number;
        puntos: number;
        no_registrado: number;
    };
    propinas: number;
    con_metodo: boolean;
    por_terminal: { nombre: string; cobrado: number; comision: number }[];
    top_productos: StatsProducto[];
    /** Participación por categoría: un producto multi-categoría suma en cada una. */
    top_categorias: StatsCategoria[];
    /** null con histórico abierto (?todo=true) o sin inicio de rango. */
    anterior: AnteriorStats | null;
}

// Cubo temporal de la serie (GET /stats/serie): día/semana/més según el rango
export interface FilaSerie {
    periodo: string;   // 'YYYY-MM-DD' (inicio del cubo)
    ventas: number;
    ganancia: number;
    gastos: number;
}

// Historial de tickets paginado en servidor (GET /ventas/ordenes/paginadas)
export interface RespuestaOrdenesPaginadas {
    ordenes: Orden[];
    total: number;
    pagina: number;
    por_pagina: number;
    total_paginas: number;
}
