import { supabase } from '../lib/supabase'
import type { Visit, VisitStatus, OutcomeTag } from '../types/database'

export async function createVisit(
  customerId: string,
  repId: string,
  visitDate: string,
  opts?: {
    dailyPlanItemId?: string
    isAdHoc?: boolean
    status?: VisitStatus
    plannedNotes?: string
  }
) {
  const { data, error } = await supabase
    .from('visits')
    .insert({
      customer_id: customerId,
      rep_id: repId,
      visit_date: visitDate,
      daily_plan_item_id: opts?.dailyPlanItemId ?? null,
      is_ad_hoc: opts?.isAdHoc ?? false,
      status: opts?.status ?? 'planned',
      planned_notes: opts?.plannedNotes ?? null,
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateVisit(id: string, updates: Partial<Visit>) {
  const { data, error } = await supabase
    .from('visits')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function addVisitOutcome(visitId: string, outcomeTag: OutcomeTag, notes?: string) {
  const { data, error } = await supabase
    .from('visit_outcomes')
    .insert({ visit_id: visitId, outcome_tag: outcomeTag, notes: notes ?? null })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteVisit(id: string) {
  const { error } = await supabase.from('visits').delete().eq('id', id)
  if (error) throw error
}

export async function removeVisitOutcome(id: string) {
  const { error } = await supabase.from('visit_outcomes').delete().eq('id', id)
  if (error) throw error
}

export async function fetchVisitWithDetails(visitId: string) {
  const { data, error } = await supabase
    .from('visits')
    .select(`
      *,
      customer:customers(*, area:areas(*)),
      visit_outcomes(*)
    `)
    .eq('id', visitId)
    .single()
  if (error) throw error
  return data
}

export async function fetchVisitsForDate(visitDate: string, repId: string) {
  const { data, error } = await supabase
    .from('visits')
    .select(`
      *,
      customer:customers(*, area:areas(*)),
      visit_outcomes(*),
      daily_plan_item:daily_plan_items(*)
    `)
    .eq('visit_date', visitDate)
    .eq('rep_id', repId)
    .order('created_at')
  if (error) throw error
  return data ?? []
}
