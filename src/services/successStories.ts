import { supabase } from '../lib/supabase'

export async function fetchSuccessStoriesForWeek(startDate: string, endDate: string, repId: string) {
  const { data, error } = await supabase
    .from('success_stories')
    .select('*')
    .eq('rep_id', repId)
    .gte('story_date', startDate)
    .lte('story_date', endDate)
    .order('story_date', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function createSuccessStory(repId: string, storyDate: string, content: string, customerId?: string, visitId?: string) {
  const { data, error } = await supabase
    .from('success_stories')
    .insert({ rep_id: repId, story_date: storyDate, content, customer_id: customerId ?? null, visit_id: visitId ?? null })
    .select()
    .single()
  if (error) throw error
  return data
}
