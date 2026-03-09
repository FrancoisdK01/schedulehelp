import { supabase } from '../lib/supabase'
import type { Area } from '../types/database'

export async function fetchAreas(): Promise<Area[]> {
  const { data, error } = await supabase
    .from('areas')
    .select('*')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return data ?? []
}

export async function createArea(area: Partial<Area>): Promise<Area> {
  const { data, error } = await supabase.from('areas').insert(area).select().single()
  if (error) throw error
  return data
}

export async function updateArea(id: string, updates: Partial<Area>): Promise<Area> {
  const { data, error } = await supabase
    .from('areas')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteArea(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_area', { area_id: id })
  if (error) throw error
}
