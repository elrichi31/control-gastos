import { NextRequest, NextResponse } from 'next/server'
import { getAuthenticatedSupabaseClient } from '@/lib/auth'

// GET: Obtener un presupuesto mensual específico por ID
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error: authError, supabase, userId } = await getAuthenticatedSupabaseClient(req)
  if (authError) return authError

  const { id } = await params

  if (!id) {
    return NextResponse.json({ error: 'Falta el parámetro id' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('presupuesto_mensual')
    .select('*')
    .eq('id', id)
    .eq('user_id', userId)
    .single()

  if (error) {
    console.error('Error al obtener presupuesto:', error)
    return NextResponse.json({ error: 'Error al obtener el presupuesto' }, { status: 500 })
  }
  if (!data) return NextResponse.json({ error: 'Presupuesto no encontrado' }, { status: 404 })
  
  const { anio, mes, total, gastos_registrados, tendencia, estado, limite = null } = data
  return NextResponse.json({ id: data.id, anio, mes, total, gastos_registrados, tendencia, estado, limite })
}
