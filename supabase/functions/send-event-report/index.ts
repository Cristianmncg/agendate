import { mailFrame, mailText } from "../_shared/mail.mjs";
// =========================================================
// Edge Function: send-event-report
// NUEVA — te envía por correo (al notify_email configurado) un resumen
// de inscritos de un evento: total, cupo, lista completa con teléfono,
// documento y código de inscripción de cada quien.
//
// Requiere autenticación de admin (se llama solo desde el panel).
//
// Body esperado: { event_id: string }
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
    const { event_id } = await req.json();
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

    const { data: event, error: eventErr } = await supabase.from("events").select("*").eq("id", event_id).single();
    if (eventErr || !event) {
      return new Response(JSON.stringify({ error: "El evento no existe." }), { status: 404, headers: corsHeaders() });
    }

    const { data: registrations } = await supabase
      .from("event_registrations")
      .select("*")
      .eq("event_id", event_id)
      .order("created_at", { ascending: true });

    const { data: settings } = await supabase.from("admin_settings").select("notify_email").eq("id", 1).single();
    const notifyEmail = settings?.notify_email;

    if (!resendKey || !notifyEmail) {
      return new Response(JSON.stringify({ error: "Falta configurar RESEND_API_KEY o el correo de notificaciones." }), { status: 500, headers: corsHeaders() });
    }

    const total = registrations?.length || 0;
    const dateLabel = new Date(`${event.event_date}T00:00:00`).toLocaleDateString("es-CO", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    const hh = String(event.start_hour).padStart(2, "0");

    const rowsHtml = (registrations || [])
      .map(
        (r: any) => `<p style="padding:14px;background:#f7f5ef;border-radius:12px"><strong>${mailText(r.name)}</strong><br>${mailText(r.email)} · ${mailText(r.phone||"—")}<br>Documento · ${mailText(r.document_id||"—")}<br>Código · <strong>${mailText(r.code||"—")}</strong></p>`
      )
      .join("");

    const html = `
      <div style="font-family:Arial,sans-serif;color:#24221f;max-width:640px;margin:0 auto;">
        <h2 style="margin:0 0 14px;font:700 26px/1.18 Arial,sans-serif;letter-spacing:-0.7px;color:#1c1a18">Reporte de inscritos: ${mailText(event.title)}</h2>
        <p>${dateLabel} · ${hh}:00 (hora de ${mailText(event.base_country)})${event.location ? ` · ${mailText(event.location)}` : ""}</p>
        <p><strong>${total}</strong> inscrito(s)${event.capacity != null ? ` de ${event.capacity} cupos` : " (cupo ilimitado)"}.</p>
        ${rowsHtml||"<p>Sin inscritos todavía.</p>"}

      </div>
    `;

    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: fromAddress,
        to: [notifyEmail],
        subject: `Gestiona con Cristian — Reporte de inscritos: ${event.title}`,
        html: mailFrame("Gestión · Inscripciones",html),
      }),
    });

    if (!emailRes.ok) {
      console.error("Error enviando reporte con Resend:", await emailRes.text());
      return new Response(JSON.stringify({ error: "No se pudo enviar el correo." }), { status: 502, headers: corsHeaders() });
    }

    return new Response(JSON.stringify({ ok: true, total }), {
      headers: { ...corsHeaders(), "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders() });
  }
});
