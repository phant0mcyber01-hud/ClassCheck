import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!url || !anonKey) {
  console.error("Не заданы VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (см. web/.env.example)");
}

export const supabase = createClient(url ?? "http://localhost:54321", anonKey ?? "anon");
