"use client"
// ==============================================================================
// src/hooks/useAlmacenamiento.ts
// Hook del medidor de almacenamiento (cuota por plan, migración 071).
//
// Con react-query: la caché evita pedir el uso en cada render y el
// refetchInterval suave mantiene la barra al día tras subir fotos desde
// cualquier módulo o pestaña (el peso solo crece con subidas, nunca de
// otra forma).
// ==============================================================================

import { useQuery } from "@tanstack/react-query"
import {
    almacenamientoApi,
    type UsoAlmacenamiento,
    type UsoCloudinary,
} from "@/lib/api/almacenamiento"
import { obtenerModo } from "@/lib/local/modo"

export function useAlmacenamiento() {
    // El uso de almacenamiento es un dato del servidor (cuota por plan): en
    // Modo Local y en la demo no existe. Sin esto, Ajustes → Almacenamiento y
    // respaldo, y el medidor, disparaban un request condenado a fallar al montar en local/demo.
    const enNube = obtenerModo() === "nube"
    return useQuery<UsoAlmacenamiento>({
        queryKey: ["uso-almacenamiento"],
        queryFn: () => almacenamientoApi.getUso(),
        enabled: enNube,
        staleTime: 60_000,
        retry: 0,
        refetchInterval: 60_000,
    })
}

/**
 * Uso global de la cuenta de Cloudinary (solo se llama desde la vista del
 * dueño/admin). El backend cachea el dato en BD: 15 min es suficiente y evita
 * golpear el Admin API de Cloudinary en cada navegación.
 */
export function useCloudinaryUso() {
    const enNube = obtenerModo() === "nube"
    return useQuery<UsoCloudinary>({
        queryKey: ["uso-cloudinary"],
        queryFn: () => almacenamientoApi.getCloudinary(),
        enabled: enNube,
        staleTime: 5 * 60_000,
        retry: 0,
        refetchInterval: 15 * 60_000,
    })
}
