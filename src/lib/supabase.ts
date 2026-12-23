import { createClient } from "@supabase/supabase-js";

// Anon (publishable) kalit brauzerda ochiq bo'lishi mumkin;
// xavfsizlik Supabase'dagi Row Level Security siyosatlari bilan ta'minlanadi.
export const supabaseUrl = "https://zhmwstubcukntwffncjh.supabase.co";
export const supabaseKey = "sb_publishable_af0S2T8HIUqvUBZRwNzE-w_yjNxvRwF";

export const supabase = createClient(supabaseUrl, supabaseKey);
