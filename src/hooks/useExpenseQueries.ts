"use client"

import { useQuery } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import { fetchExpenseDetailsData } from '@/services/expense-details'
import { queryKeys } from '@/lib/query/client'

export function useExpenseCatalogs(enabled = true) {
  const { status } = useSession()
  return useQuery({ queryKey: queryKeys.catalogs, queryFn: fetchExpenseDetailsData,
    enabled: enabled && status === 'authenticated', staleTime: 5 * 60_000 })
}
