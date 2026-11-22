import { createClient } from '@supabase/supabase-js';

// The anon/publishable key is safe to use in the browser because
// row level security protects the data. NEVER put the service role key here.
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export const money = (ngwee) => 'K' + ((ngwee ?? 0) / 100).toFixed(2);
