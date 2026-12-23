import {credits} from "../_shared/credit.mjs";
// =========================================================
// Edge Function: send-event-invites
// NUEVA — le manda un correo a los invitados de un evento que TODAVÍA NO
// se han inscrito, con un enlace directo a ese evento (ya seleccionado).
// Equivalente a "send-reminders" pero para el módulo de Eventos.
//
// Requiere autenticación de admin (se llama solo desde el panel).
//
// Body esperado: { event_id: string, event_url: string }
//   event_url ya debe incluir "?view=events&event=<id>" (lo arma el frontend)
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
    const {event_id}=await req.json();
    const event_url="https://gestiona.cristianmncg.tech/?event="+encodeURIComponent(event_id);
    const clean=(v:string)=>String(v||"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
    if (!event_id) {
      return new Response(JSON.stringify({ error: "event_id es requerido" }), { status: 400, headers: corsHeaders() });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromAddress = Deno.env.get("NOTIFY_FROM") || "Agendate <onboarding@resend.dev>";
    const supabase = createClient(supabaseUrl!, serviceKey!);
    const { data: identity } = await supabase.auth.getUser((req.headers.get("Authorization") || "").replace(/^Bearer /i, ""));
    const {data: roleName} = identity?.user ? await createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:req.headers.get("Authorization")||""}}}).rpc("workspace_role") : {data:null};
    const access=roleName?{role:roleName}:null;
    if (!access || !["owner","events"].includes(access.role)) {
      return new Response(JSON.stringify({error:"No tienes permiso para esta acción."}),{status:403,headers:corsHeaders()});
    }

    const { data: event } = await supabase.from("events").select("title, event_date, start_hour, base_country, fields_config").eq("id", event_id).single();
    const { data: invitees } = await supabase.from("event_invitees").select("name, email").eq("event_id", event_id);
    const { data: registrations } = await supabase.from("event_registrations").select("email").eq("event_id", event_id);

    const registeredEmails = new Set((registrations || []).map((r: any) => r.email.trim().toLowerCase()));
    const pending = (invitees || []).filter((i: any) => !registeredEmails.has(i.email.trim().toLowerCase()));

    if (!resendKey) {
      return new Response(JSON.stringify({ error: "RESEND_API_KEY no está configurada." }), { status: 500, headers: corsHeaders() });
    }

    const dateLabel = event
      ? new Date(`${event.event_date}T00:00:00`).toLocaleDateString("es-CO", { weekday: "long", year: "numeric", month: "long", day: "numeric" })
      : "";
    const hh = event ? String(event.start_hour).padStart(2, "0") : "";

    let sent = 0;
    for (const person of pending) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: fromAddress,
          to: [person.email],
          subject: `Recordatorio: inscríbete a "${event?.title || ""}"`,
          html: `
            <div style="font-family:Arial,sans-serif;color:#1E2A44;max-width:520px;margin:0 auto;">
              <h2>Todavía no te has inscrito</h2>
              <p>Hola ${clean(person.name)}, tienes pendiente inscribirte a <strong>"${clean(event?.title)}"</strong>${dateLabel ? ` (${dateLabel} · ${hh}:00)` : ""}.</p>
              ${credits(event?.fields_config).map(line=>"<p>"+clean(line)+"</p>").join("")}
              <p>${clean(event?.fields_config?.invitation)}</p>
              ${event_url ? `<p><a href="${event_url}" style="background:#181817;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;">Inscribirme ahora</a></p>` : ""}
              <p style="color:#7C8898;font-size:12px;margin-top:24px;">Enviado automáticamente por Gestiona con Cristian.</p>
            </div>
          `,
        }),
      });
      if (res.ok) sent++;
    }

    return new Response(JSON.stringify({ ok: true, pending: pending.length, sent }), {
      headers: { ...corsHeaders(), "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders() });
  }
});
