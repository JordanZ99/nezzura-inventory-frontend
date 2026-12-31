"use client"
// ==============================================================================
// src/components/estadisticas/crm/ModalCliente.tsx
// Alta / edición de cliente con divulgación progresiva: primero los campos
// esenciales (nombre + contacto configurado) y "Más datos" para cumpleaños,
// origen, notas y contraseña.
// ==============================================================================

import { useState } from "react"
import Icon from "@/components/ui/Icon"
import type { ClienteCampos } from "@/types"
import { Campo, Overlay, btnPlano, inputError, inputTabla } from "./crmUi"
import type { FormCliente } from "./tipos"

interface Props {
    editandoId: string | null
    editandoNombre: string
    form: FormCliente
    setForm: (form: FormCliente) => void
    campos: ClienteCampos
    faltantesObligatorios: string[]
    falta: (campo: string) => boolean
    intentoGuardar: boolean
    guardando: boolean
    onCerrar: () => void
    onGuardar: () => void
}

export default function ModalCliente({
    editandoId,
    editandoNombre,
    form,
    setForm,
    campos,
    faltantesObligatorios,
    falta,
    intentoGuardar,
    guardando,
    onCerrar,
    onGuardar,
}: Props) {
    const [mostrarMas, setMostrarMas] = useState(false)

    return (
        <Overlay onClose={onCerrar} ancho={520}>
            <h3 style={{ margin: "0 0 4px", fontSize: "1.05rem", fontWeight: 800 }}>
                {editandoId ? "Editar cliente" : "Añadir cliente"}
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                {editandoId
                    ? `Actualiza los datos de ${editandoNombre}.`
                    : "El nombre es obligatorio; los demás campos según cómo configuraste Mi Negocio."}
            </p>

            <Campo label="Nombre" requerido error={falta("nombre") ? "Campo obligatorio" : undefined}>
                <input
                    style={falta("nombre") ? inputError : inputTabla}
                    value={form.nombre}
                    onChange={e => setForm({ ...form, nombre: e.target.value })}
                    placeholder="Ej. María López"
                    autoFocus
                />
            </Campo>

            {campos.email.activo && (
                <Campo label="Correo" requerido={campos.email.requerido} error={falta("correo") ? "Campo obligatorio" : undefined}>
                    <input
                        style={falta("correo") ? inputError : inputTabla}
                        value={form.email}
                        onChange={e => setForm({ ...form, email: e.target.value })}
                        placeholder="cliente@correo.com"
                        type="email"
                    />
                </Campo>
            )}

            {campos.telefono.activo && (
                <Campo label="Número" requerido={campos.telefono.requerido} error={falta("número") ? "Campo obligatorio" : undefined}>
                    <input
                        style={falta("número") ? inputError : inputTabla}
                        value={form.telefono}
                        onChange={e => setForm({ ...form, telefono: e.target.value })}
                        placeholder="998 123 4567"
                        type="tel"
                    />
                </Campo>
            )}

            <button
                type="button"
                className="btn-ghost"
                onClick={() => setMostrarMas(v => !v)}
                style={{ fontSize: "0.75rem", padding: "6px 10px", marginBottom: 12, display: "inline-flex", alignItems: "center", gap: 6 }}
                aria-expanded={mostrarMas}
            >
                <Icon name={mostrarMas ? "ChevronUp" : "ChevronDown"} size={14} />
                {mostrarMas ? "Ocultar datos adicionales" : "Más datos (cumpleaños, origen, notas, contraseña)"}
            </button>

            {mostrarMas && (
                <>
                    {campos.pin.activo && (
                        <Campo label="Contraseña" requerido={campos.pin.requerido && Boolean(editandoId)} error={falta("contraseña") ? "Campo obligatorio" : undefined}>
                            <input
                                style={falta("contraseña") ? inputError : inputTabla}
                                value={form.pin}
                                onChange={e => setForm({ ...form, pin: e.target.value })}
                                placeholder={editandoId ? "Déjalo vacío para conservar la actual" : "Contraseña de identificación en el POS"}
                                type="password"
                            />
                        </Campo>
                    )}
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <div style={{ flex: "1 1 160px" }}>
                            <Campo label="Cumpleaños" requerido={false}>
                                <input
                                    style={inputTabla}
                                    value={form.cumpleanos}
                                    type="date"
                                    onChange={e => setForm({ ...form, cumpleanos: e.target.value })}
                                />
                            </Campo>
                        </div>
                        <div style={{ flex: "2 1 200px" }}>
                            <Campo label="Origen / campaña" requerido={false}>
                                <input
                                    style={inputTabla}
                                    value={form.origen}
                                    onChange={e => setForm({ ...form, origen: e.target.value })}
                                    placeholder="Ej. Volante, WhatsApp, Referido…"
                                />
                            </Campo>
                        </div>
                    </div>
                    <Campo label="Notas" requerido={false}>
                        <input
                            style={inputTabla}
                            value={form.notas}
                            onChange={e => setForm({ ...form, notas: e.target.value })}
                            placeholder="Familia, preferencias…"
                        />
                    </Campo>
                </>
            )}

            {intentoGuardar && faltantesObligatorios.length > 0 && (
                <p style={{ margin: "0 0 4px", fontSize: "0.78rem", fontWeight: 700, color: "var(--status-error-text)", display: "flex", alignItems: "center", gap: 6 }}>
                    <Icon name="TriangleAlert" size={14} /> Falta: {faltantesObligatorios.join(", ")}
                </p>
            )}

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
                <button className="btn-ghost" style={btnPlano} onClick={onCerrar}>Cancelar</button>
                <button className="btn-primary" style={{ ...btnPlano, border: "none" }} onClick={onGuardar} disabled={guardando}>
                    <Icon name="Save" size={15} /> {guardando ? "Guardando…" : "Guardar cliente"}
                </button>
            </div>
        </Overlay>
    )
}
