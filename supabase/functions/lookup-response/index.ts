// =========================================================
// Edge Function: lookup-response
// NUEVA — permite que una persona recupere SU PROPIA respuesta ya
// enviada (buscándola por asunto + su correo) para poder editarla
// antes de reenviarla. No requiere login (la usa el público desde
// el formulario), pero solo devuelve datos si el correo coincide
// exactamente con una respuesta existente para ese asunto — nunca
// lista ni expone respuestas de otras personas.
//
// Body esperado: { topic_id: string, email: string }
// Respuesta: { found: boolean, response?: {...} }
// =========================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders() });

  try {
    const { topic_id, email } = await req.json();
    if (!topic_id || !email) {
      return new Response(JSON.stringify({ error: "topic_id y email son requeridos" }), { status: 400, headers: corsHeaders() });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabase = createClient(supabaseUrl!, serviceKey!);

    const normalizedEmail = String(email).trim().toLowerCase();

    const { data: topic } = await supabase.from("topics").select("status").eq("id", topic_id).single();
    if (!topic || topic.status !== "open") {
      return new Response(JSON.stringify({ found: false }), { headers: { ...corsHeaders(), "Content-Type": "application/json" } });
    }

    const { data: existing, error } = await supabase
      .from("responses")
      .select("name, email, phone, country, age, notes, slots")
      .eq("topic_id", topic_id)
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (error) throw error;

    return new Response(JSON.stringify({ found: !!existing, response: existing || null }), {
      headers: { ...corsHeaders(), "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders() });
  }
});
