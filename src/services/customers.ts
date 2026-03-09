import { supabase } from '../lib/supabase'
import type { Customer, CustomerWithRelations } from '../types/database'

export async function fetchCustomers(repId?: string): Promise<Customer[]> {
  let query = supabase
    .from('customers')
    .select('*')
    .is('deleted_at', null)
    .order('name')

  if (repId) {
    query = query.or(`assigned_rep_id.eq.${repId},assigned_rep_id.is.null`)
  }

  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export async function fetchCustomer(id: string): Promise<CustomerWithRelations | null> {
  const { data, error } = await supabase
    .from('customers')
    .select(`
      *,
      area:areas(*),
      contacts:customer_contacts(*)
    `)
    .eq('id', id)
    .single()
  if (error) return null
  return data
}

export async function createCustomer(customer: Partial<Customer>): Promise<Customer> {
  const { data, error } = await supabase
    .from('customers')
    .insert(customer)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateCustomer(id: string, updates: Partial<Customer>): Promise<Customer> {
  const { data, error } = await supabase
    .from('customers')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function upsertCustomerContact(
  customerId: string,
  contact: { name?: string; cell_number?: string; role?: string; sort_order?: number }
) {
  const { data, error } = await supabase
    .from('customer_contacts')
    .insert({ customer_id: customerId, ...contact })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteCustomerContact(id: string) {
  const { error } = await supabase.from('customer_contacts').delete().eq('id', id)
  if (error) throw error
}

export async function updateCustomerContact(id: string, updates: { name?: string; cell_number?: string; role?: string }) {
  const { data, error } = await supabase
    .from('customer_contacts')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function searchCustomers(
  searchTerm: string,
  opts?: { areaIds?: string[]; repId?: string | null; excludeIds?: string[]; limit?: number }
): Promise<Customer[]> {
  if (!searchTerm || searchTerm.trim().length < 2) return []
  const q = searchTerm.trim().replace(/'/g, "''")
  const term = `%${q}%`
  let query = supabase
    .from('customers')
    .select('*')
    .or(`name.ilike.'${term}',location_name.ilike.'${term}'`)
    .eq('status', 'active')
    .is('deleted_at', null)
    .order('name')
    .limit(opts?.limit ?? 20)

  if (opts?.areaIds?.length) {
    query = query.in('area_id', opts.areaIds)
  }
  if (opts?.repId) {
    query = query.or(`assigned_rep_id.eq.${opts.repId},assigned_rep_id.is.null`)
  }
  if (opts?.excludeIds?.length) {
    query = query.not('id', 'in', `(${opts.excludeIds.join(',')})`)
  }

  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export async function fetchCustomersByArea(areaId: string, repId?: string): Promise<Customer[]> {
  let query = supabase
    .from('customers')
    .select('*')
    .eq('area_id', areaId)
    .eq('status', 'active')
    .is('deleted_at', null)
    .order('last_visit_date', { ascending: true, nullsFirst: true })

  if (repId) {
    query = query.or(`assigned_rep_id.eq.${repId},assigned_rep_id.is.null`)
  }

  const { data, error } = await query
  if (error) throw error
  return data ?? []
}
