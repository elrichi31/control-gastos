"use client"
import { useSession } from 'next-auth/react'
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'

/** `keepPrevious`: al cambiar la clave (página, búsqueda) se conserva lo anterior hasta que llega lo nuevo. */
export function useRemoteQuery<T>(queryKey: QueryKey, queryFn: (signal: AbortSignal) => Promise<T>, { keepPrevious, ...options }: { enabled?: boolean; staleTime?: number; refetchInterval?: number; keepPrevious?: boolean } = {}) {
  const { status } = useSession()
  return useQuery({ queryKey, queryFn: ({ signal }) => queryFn(signal), ...options, placeholderData: keepPrevious ? keepPreviousData : undefined, enabled: status === 'authenticated' && options.enabled !== false })
}

/** Financial writes never retry automatically. Inactive views are marked stale.
 *  The mutation resolves as soon as the server confirms the write: affected views reload in the
 *  background instead of holding the form (e.g. a new expense waiting for the whole history). */
export function useRemoteMutation<T, V>(mutationFn: (variables: V) => Promise<T>, keys: readonly QueryKey[]) {
  const client = useQueryClient()
  return useMutation({ mutationFn, retry: false, onSuccess: () => {
    for (const queryKey of keys) void client.invalidateQueries({ queryKey })
  } })
}

export type CachedRead = <T>(key: QueryKey, load: () => Promise<T>) => Promise<T>
export function useCachedRead(): CachedRead {
  const client = useQueryClient()
  return (queryKey, queryFn) => client.fetchQuery({ queryKey, queryFn })
}
