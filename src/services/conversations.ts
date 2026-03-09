import { supabase } from '../lib/supabase'
import type { ConversationItem } from '../types/database'

export async function fetchConversationItems(taskDate: string, repId: string): Promise<ConversationItem[]> {
  const { data, error } = await supabase
    .from('conversation_items')
    .select('*')
    .eq('task_date', taskDate)
    .eq('rep_id', repId)
    .order('sort_order')
  if (error) throw error
  return data ?? []
}

export async function createConversationItem(item: Partial<ConversationItem>) {
  const { data, error } = await supabase
    .from('conversation_items')
    .insert(item)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateConversationItem(id: string, updates: Partial<Pick<ConversationItem, 'content'>>) {
  const { data, error } = await supabase
    .from('conversation_items')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteConversationItem(id: string) {
  const { error } = await supabase.from('conversation_items').delete().eq('id', id)
  if (error) throw error
}
