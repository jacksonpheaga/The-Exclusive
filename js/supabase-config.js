// Paste your Supabase Project URL and anon public key below.
// In Supabase, find them under Project Settings > API.
const SUPABASE_URL = "https://vfzddjgrjcckmkxvkske.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_H4Pdpjced_0pcEo2qiqiZA_MCJcKtmG";

const isSupabaseConfigured =
  SUPABASE_URL.startsWith("https://") && SUPABASE_ANON_KEY !== "YOUR_SUPABASE_ANON_KEY";

const supabaseClient =
  isSupabaseConfigured && typeof supabase !== "undefined"
    ? supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;