import { supabase } from '../lib/supabase'
import type { CustomTask } from '../types/database'

export async function fetchCustomTasks(taskDate: string, repId: string): Promise<CustomTask[]> {
  const { data, error } = await supabase
    .from('custom_tasks')
    .select('*')
    .eq('task_date', taskDate)
    .eq('rep_id', repId)
    .order('sort_order')
  if (error) throw error
  return data ?? []
}

export async function createCustomTask(task: Partial<CustomTask>): Promise<CustomTask> {
  const { data, error } = await supabase.from('custom_tasks').insert(task).select().single()
  if (error) throw error
  return data
}

export async function updateCustomTask(id: string, updates: Partial<CustomTask>): Promise<CustomTask> {
  const { data, error } = await supabase
    .from('custom_tasks')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteCustomTask(id: string) {
  const { error } = await supabase.from('custom_tasks').delete().eq('id', id)
  if (error) throw error
}
