import { supabase } from '../lib/supabase'
import type { DailyPlanItem } from '../types/database'

export async function fetchDailyPlan(planDate: string, repId: string) {
  const { data: plan, error } = await supabase
    .from('daily_plans')
    .select(`
      *,
      items:daily_plan_items(
        *,
        customer:customers(
          *,
          area:areas(*),
          contacts:customer_contacts(*)
        )
      )
    `)
    .eq('plan_date', planDate)
    .eq('rep_id', repId)
    .single()

  if (error && error.code !== 'PGRST116') throw error
  return plan
}

export async function upsertDailyPlan(planDate: string, repId: string, areaGroupId?: string | null, notes?: string) {
  const { data, error } = await supabase
    .from('daily_plans')
    .upsert(
      { plan_date: planDate, rep_id: repId, area_group_id: areaGroupId, notes, updated_at: new Date().toISOString() },
      { onConflict: 'plan_date,rep_id' }
    )
    .select()
    .single()
  if (error) throw error
  return data
}

export async function addPlanItem(
  dailyPlanId: string,
  customerId: string,
  opts?: {
    plannedArrivalTime?: string
    plannedDurationMins?: number
    visitPurpose?: string
    isBackup?: boolean
    isPinned?: boolean
    sortOrder?: number
  }
) {
  const { data, error } = await supabase
    .from('daily_plan_items')
    .insert({
      daily_plan_id: dailyPlanId,
      customer_id: customerId,
      planned_arrival_time: opts?.plannedArrivalTime ?? null,
      planned_duration_mins: opts?.plannedDurationMins ?? 30,
      visit_purpose: opts?.visitPurpose ?? null,
      is_backup: opts?.isBackup ?? false,
      is_pinned: opts?.isPinned ?? false,
      sort_order: opts?.sortOrder ?? 0,
    })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updatePlanItem(id: string, updates: Partial<DailyPlanItem>) {
  const { data, error } = await supabase
    .from('daily_plan_items')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function reorderPlanItems(itemIds: string[]) {
  const updates = itemIds.map((id, i) =>
    supabase.from('daily_plan_items').update({ sort_order: i, updated_at: new Date().toISOString() }).eq('id', id)
  )
  await Promise.all(updates)
}

export async function removePlanItem(id: string) {
  const { error } = await supabase.from('daily_plan_items').delete().eq('id', id)
  if (error) throw error
}

export async function swapPlanItem(planItemId: string, newCustomerId: string) {
  const { data, error } = await supabase
    .from('daily_plan_items')
    .update({ customer_id: newCustomerId, updated_at: new Date().toISOString() })
    .eq('id', planItemId)
    .select()
    .single()
  if (error) throw error
  return data
}
