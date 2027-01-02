"use client"

import { useEffect, useSyncExternalStore } from "react"
import { useRemoteQuery } from "@/hooks/useRemoteData"
import { queryKeys } from "@/lib/query/client"
import { fetchEmailImportPending } from "@/services/email-import"

const KEY = "email-import-enabled"
const never = () => () => {}

/** Si esta cuenta importa movimientos del correo. Recuerda la última respuesta para que el menú no salte al cargar. */
export function useEmailImportEnabled() {
  const remembered = useSyncExternalStore(never, () => localStorage.getItem(KEY) === "1", () => false)
  // Misma consulta que el aviso del resumen: null significa que no está habilitada.
  const { data } = useRemoteQuery([...queryKeys.email, "pending"], fetchEmailImportPending)
  useEffect(() => {
    if (data !== undefined) localStorage.setItem(KEY, data === null ? "0" : "1")
  }, [data])
  return data === undefined ? remembered : data !== null
}
