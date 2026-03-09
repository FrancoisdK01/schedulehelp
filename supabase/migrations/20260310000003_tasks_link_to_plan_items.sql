-- Link custom_tasks to daily_plan_items (planned visits)
ALTER TABLE custom_tasks
  ADD COLUMN daily_plan_item_id UUID REFERENCES daily_plan_items(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_custom_tasks_daily_plan_item ON custom_tasks(daily_plan_item_id);
