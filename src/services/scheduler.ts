import { supabase } from '../lib/supabase'
import type { Customer } from '../types/database'
import { differenceInDays, parseISO } from 'date-fns'

interface ScoringWeights {
  days_since_visit: number
  active_status: number
  priority_tier: number
  overdue_followup: number
  order_opportunity: number
  listing_opportunity: number
  training_needed: number
  new_prospect: number
}

const DEFAULT_WEIGHTS: ScoringWeights = {
  days_since_visit: 2,
  active_status: 10,
  priority_tier: 3,
  overdue_followup: 5,
  order_opportunity: 4,
  listing_opportunity: 3,
  training_needed: 2,
  new_prospect: 6,
}

let cachedWeights: ScoringWeights | null = null

export async function getScoringWeights(): Promise<ScoringWeights> {
  if (cachedWeights) return cachedWeights
  const { data } = await supabase.from('scoring_config').select('key, value')
  if (!data || data.length === 0) return DEFAULT_WEIGHTS
  const weights = { ...DEFAULT_WEIGHTS }
  for (const row of data) {
    if (row.key in weights) (weights as Record<string, number>)[row.key] = Number(row.value)
  }
  cachedWeights = weights
  return weights
}

export function scoreCustomer(customer: Customer, weights: ScoringWeights, today: Date = new Date()): number {
  let score = 0

  // Days since last visit - older = higher priority
  if (customer.last_visit_date) {
    const days = differenceInDays(today, parseISO(customer.last_visit_date))
    score += Math.min(days * weights.days_since_visit, 100)
  } else {
    score += 50 // Never visited = high priority
  }

  // Active status
  if (customer.status === 'active') score += weights.active_status

  // Priority tier (5 = most visits in 6 weeks, 1 = least) - higher = more score
  score += customer.priority_tier * weights.priority_tier

  // Overdue follow-up
  if (customer.next_follow_up_date) {
    const due = parseISO(customer.next_follow_up_date)
    if (due < today) score += weights.overdue_followup
  }

  // New/prospect
  if (customer.customer_type === 'prospect') score += weights.new_prospect

  return score
}

export async function getSuggestedCustomers(
  areaIds: string[],
  repId: string | null,
  limit: number = 12,
  excludeIds: string[] = []
): Promise<Customer[]> {
  if (areaIds.length === 0) return []

  let query = supabase
    .from('customers')
    .select('*')
    .in('area_id', areaIds)
    .eq('status', 'active')
    .is('deleted_at', null)

  if (excludeIds.length > 0) {
    query = query.not('id', 'in', `(${excludeIds.join(',')})`)
  }

  if (repId) {
    query = query.or(`assigned_rep_id.eq.${repId},assigned_rep_id.is.null`)
  }

  const { data: customers, error } = await query
  if (error) throw error
  if (!customers?.length) return []

  const weights = await getScoringWeights()
  const today = new Date()
  const scored = customers
    .map((c) => ({ customer: c, score: scoreCustomer(c, weights, today) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)

  return scored.map((s) => {
    const c = s.customer as Record<string, unknown>
    const nameVal = c.name ?? c.location_name ?? c.Name ?? c.LocationName ?? ''
    return {
      ...c,
      name: String(nameVal ?? '').trim(),
      location_name: c.location_name ?? c.name ?? c.LocationName ?? c.Name ?? null,
    } as Customer
  })
}

export async function getBackupCustomers(
  areaId: string,
  repId: string | null,
  excludeIds: string[],
  limit: number = 4
): Promise<Customer[]> {
  return getSuggestedCustomers([areaId], repId, limit, excludeIds)
}
