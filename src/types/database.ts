export type UserRole = 'rep' | 'manager' | 'admin'
export type CustomerType = 'on_trade' | 'off_con' | 'retail' | 'prospect'
export type CustomerSource = 'excel_import' | 'old_rnv' | 'current_rnv' | 'ngf_top' | 'meridian' | 'manual'
export type VisitStatus = 'planned' | 'visited' | 'cancelled' | 'no_one_available' | 'rescheduled' | 'completed'
export type OutcomeTag =
  | 'order_placed'
  | 'listing_secured'
  | 'meeting_booked'
  | 'tasting_booked'
  | 'training_done'
  | 'no_response'
  | 'stock_issue'
  | 'pricing_issue'
  | 'missing_wines'
  | 'relationship_building'
  | 'cold_call'
export type TaskType = 'follow_up_email' | 'call_customer' | 'check_stock' | 'door_tasting' | 'training' | 'admin' | 'order_submission' | 'other'

export interface Profile {
  id: string
  full_name: string | null
  email: string | null
  role: UserRole
  avatar_url: string | null
  daily_visit_target: number
  created_at: string
  updated_at: string
}

export interface Area {
  id: string
  name: string
  region: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface Customer {
  id: string
  name: string
  location_name: string | null
  group_brand_chain: string | null
  area_id: string | null
  suburb: string | null
  region: string | null
  address: string | null
  address_navigation: string | null
  lat: number | null
  lng: number | null
  customer_type: CustomerType
  status: string
  priority_tier: number
  source: CustomerSource
  last_visit_date: string | null
  next_follow_up_date: string | null
  notes: string | null
  tags: string[] | null
  assigned_rep_id: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export interface CustomerContact {
  id: string
  customer_id: string
  name: string | null
  role: string | null
  cell_number: string | null
  email: string | null
  sort_order: number
}

export interface CustomerWithRelations extends Customer {
  area?: Area | null
  contacts?: CustomerContact[]
}

export interface DailyPlan {
  id: string
  plan_date: string
  rep_id: string
  area_group_id: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface DailyPlanItem {
  id: string
  daily_plan_id: string
  customer_id: string
  planned_arrival_time: string | null
  planned_duration_mins: number
  visit_purpose: string | null
  is_backup: boolean
  is_pinned: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export interface DailyPlanItemWithCustomer extends DailyPlanItem {
  customer?: CustomerWithRelations
}

export interface Visit {
  id: string
  daily_plan_item_id: string | null
  customer_id: string
  rep_id: string
  visit_date: string
  status: VisitStatus
  planned_notes: string | null
  follow_up_notes: string | null
  next_follow_up_date: string | null
  is_productive: boolean | null
  copy_manager_on_followup: boolean
  actual_check_in: string | null
  actual_check_out: string | null
  actual_duration_mins: number | null
  is_ad_hoc: boolean
  created_at: string
  updated_at: string
}

export interface VisitOutcome {
  id: string
  visit_id: string
  outcome_tag: OutcomeTag
  notes: string | null
}

export interface CustomTask {
  id: string
  rep_id: string
  task_date: string
  daily_plan_item_id: string | null
  title: string
  task_type: TaskType
  planned_time: string | null
  estimated_duration_mins: number | null
  notes: string | null
  completed: boolean
  completed_at: string | null
  sort_order: number
  created_at: string
  updated_at: string
}

export interface SuccessStory {
  id: string
  rep_id: string
  story_date: string
  content: string
  customer_id: string | null
  visit_id: string | null
}

export interface ConversationItem {
  id: string
  rep_id: string
  task_date: string
  daily_plan_item_id: string
  customer_contact_id: string | null
  content: string
  sort_order: number
  created_at: string
  updated_at: string
}

export interface ConversationItemWithContact extends ConversationItem {
  contact?: CustomerContact | null
}

export interface RetailObservation {
  id: string
  rep_id: string
  observation_date: string
  store_name: string | null
  store_type: string | null
  notes: string | null
}

export interface FollowUp {
  id: string
  visit_id: string
  customer_id: string
  rep_id: string
  due_date: string
  notes: string | null
  completed_at: string | null
}
