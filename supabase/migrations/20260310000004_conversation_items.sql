-- Conversation items: notes on what was discussed with contacts during daily visits
CREATE TABLE conversation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rep_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  task_date DATE NOT NULL,
  daily_plan_item_id UUID REFERENCES daily_plan_items(id) ON DELETE CASCADE NOT NULL,
  customer_contact_id UUID REFERENCES customer_contacts(id) ON DELETE SET NULL,
  content TEXT NOT NULL,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conversation_items_rep_date ON conversation_items(rep_id, task_date);
ALTER TABLE conversation_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reps manage own conversation_items" ON conversation_items
  FOR ALL TO authenticated
  USING (rep_id = auth.uid())
  WITH CHECK (rep_id = auth.uid());
