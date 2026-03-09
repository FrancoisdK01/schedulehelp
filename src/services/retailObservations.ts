import { supabase } from '../lib/supabase'

export async function createRetailObservation(
  repId: string,
  observationDate: string,
  storeName: string,
  storeType: string,
  notes?: string
) {
  const { data, error } = await supabase
    .from('retail_observations')
    .insert({ rep_id: repId, observation_date: observationDate, store_name: storeName, store_type: storeType, notes: notes ?? null })
    .select()
    .single()
  if (error) throw error
  return data
}
