import { createClient } from "@supabase/supabase-js";

// Estas dos variables se configuran en el archivo .env (ver .env.example)
// y en las variables de entorno del proyecto en Vercel.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
export const SUPABASE_ANON_KEY = supabaseAnonKey;

// URL base de las Edge Functions (mismo proyecto de Supabase)
export const FUNCTIONS_URL = `${supabaseUrl}/functions/v1`;
