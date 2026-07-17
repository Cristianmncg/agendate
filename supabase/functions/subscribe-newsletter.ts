// =========================================================
// Edge Function: subscribe-newsletter
// NUEVA (Fase D) — suscribe un correo a la lista de "avísame de nuevos
// eventos", sin necesidad de inscribirse a un evento puntual. Pasa por
// aquí (con captcha opcional) en vez de insertar directo desde el
// cliente, para evitar spam — mismo criterio que "submit-response".
//
// Body esperado: { email: string, turnstileToken?: string }
// =========================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };
}

async function verifyTurnstile(token: string, remoteIp: string | null) {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) return true;
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token || "");
  if (remoteIp) form.append("remoteip", remoteIp);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const data = await res.json();
  return !!data.success;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders() });

  try {
    const { email, turnstileToken } = await req.json();
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      return new Response(JSON.stringify({ error: "Correo inválido." }), { status: 400, headers: corsHeaders() });
    }

    const remoteIp = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for");
    const captchaOk = await verifyTurnstile(turnstileToken, remoteIp);
    if (!captchaOk) {
      return new Response(JSON.stringify({ error: "No pudimos verificar que eres humano. Intenta de nuevo." }), { status: 400, headers: corsHeaders() });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabase = createClient(supabaseUrl!, serviceKey!);

    const normalizedEmail = String(email).trim().toLowerCase();
    const { error } = await supabase.from("newsletter_subscribers").upsert({ email: normalizedEmail }, { onConflict: "email" });
    if (error) throw error;

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders(), "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders() });
  }
});
