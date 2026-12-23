// =========================================================
// Edge Function: verify-ticket
// Valida un token de boleto (el que va codificado en el QR) verificando
// su firma HMAC, y confirma que corresponda a una inscripción real.
//
// Si el boleto es válido y es la PRIMERA vez que se escanea, esta misma
// llamada marca el ingreso (checked_in_at) — no hace falta una segunda
// petición para "confirmar". El UPDATE se hace con una condición atómica
// (WHERE checked_in_at IS NULL) para que dos escaneos casi simultáneos
// del mismo boleto nunca lo marquen dos veces por error.
//
// Requiere sesión de administrador (Authorization: Bearer <access_token>).
//
// Body esperado: { token: string }
// Respuesta: { valid: boolean, reason?: string, alreadyCheckedIn?: boolean, checkedInAt?: string, registration?: {...} }
// =========================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };
}

async function signPayload(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sigBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sigBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders() });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabase = createClient(supabaseUrl!, serviceKey!);
    const { data: identity } = await supabase.auth.getUser((req.headers.get("Authorization") || "").replace(/^Bearer /i, ""));
    const {data: roleName} = identity?.user ? await createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:req.headers.get("Authorization")||""}}}).rpc("workspace_role") : {data:null};
    const access=roleName?{role:roleName}:null;
    if (!access || !["owner","events"].includes(access.role)) {
      return new Response(JSON.stringify({error:"No tienes permiso para esta acción."}),{status:403,headers:corsHeaders()});
    }

    const body = await req.json();
    const ticketToken: string = body.token || "";
    const parts = ticketToken.split("|");
    if (parts.length !== 4) {
      return new Response(JSON.stringify({ valid: false, reason: "Formato de boleto inválido (¿es un QR de Gestiona con Cristian?)." }), { headers: { ...corsHeaders(), "Content-Type": "application/json" } });
    }
    const [registrationId, eventId, code, signature] = parts;

    const signingSecret = Deno.env.get("TICKET_SIGNING_SECRET");
    if (!signingSecret) {
      return new Response(JSON.stringify({ error: "TICKET_SIGNING_SECRET no está configurado." }), { status: 500, headers: corsHeaders() });
    }

    const expectedSignature = await signPayload(`${registrationId}|${eventId}|${code}`, signingSecret);
    if (!safeEqual(signature, expectedSignature)) {
      return new Response(JSON.stringify({ valid: false, reason: "Firma inválida — el boleto pudo haber sido alterado." }), { headers: { ...corsHeaders(), "Content-Type": "application/json" } });
    }

    const { data: registration, error: regErr } = await supabase
      .from("event_registrations")
      .select("*, events(title, event_date, start_hour, location)")
      .eq("id", registrationId)
      .eq("event_id", eventId)
      .single();

    if (regErr || !registration || registration.code !== code) {
      return new Response(JSON.stringify({ valid: false, reason: "No se encontró la inscripción correspondiente." }), { headers: { ...corsHeaders(), "Content-Type": "application/json" } });
    }

    if(body.exit===true){
      const json=(payload:unknown)=>Response.json(payload,{headers:corsHeaders()});
      if(!registration.checked_in_at)return json({valid:false,reason:"No hay ingreso registrado."});
      const {data:out,error}=await supabase.from("event_registrations").update({checked_out_at:new Date().toISOString()}).eq("id",registrationId).is("checked_out_at",null).select("id").maybeSingle();
      if(error)throw error;
      return json({valid:true,exit:true,repeated:!out,registration:{name:registration.name,events:registration.events}});
    }
    if (registration.checked_in_at) {
      return new Response(
        JSON.stringify({ valid: true, alreadyCheckedIn: true, checkedInAt: registration.checked_in_at, registration }),
        { headers: { ...corsHeaders(), "Content-Type": "application/json" } }
      );
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updateErr } = await supabase
      .from("event_registrations")
      .update({ checked_in_at: nowIso })
      .eq("id", registrationId)
      .is("checked_in_at", null)
      .select("*, events(title, event_date, start_hour, location)")
      .maybeSingle();

    if (updateErr) throw updateErr;

    if (!updated) {
      return new Response(
        JSON.stringify({ valid: true, alreadyCheckedIn: true, checkedInAt: nowIso, registration }),
        { headers: { ...corsHeaders(), "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ valid: true, alreadyCheckedIn: false, checkedInAt: nowIso, registration: updated }), {
      headers: { ...corsHeaders(), "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders() });
  }
});
