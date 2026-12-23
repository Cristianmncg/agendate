// =========================================================
// Edge Function: send-reminders
// Envía un correo recordatorio a los invitados de un asunto
// que todavía no han enviado su disponibilidad.
//
// Despliegue: Dashboard > Edge Functions > Deploy a new
// function > Via Editor, nombre exacto: send-reminders
// Requiere autenticación de admin (se llama solo desde el panel).
//
// Sin cambios funcionales en esta actualización; se incluye
// para mantener sincronizadas las 3 Edge Functions del proyecto.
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
    const { topic_id } = await req.json();
    if (!topic_id) {
      return new Response(JSON.stringify({ error: "topic_id es requerido" }), { status: 400, headers: corsHeaders() });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromAddress = Deno.env.get("NOTIFY_FROM") || "Agendate <onboarding@resend.dev>";
    const supabase = createClient(supabaseUrl!, serviceKey!);
    const { data: identity } = await supabase.auth.getUser((req.headers.get("Authorization") || "").replace(/^Bearer /i, ""));
    const {data: roleName} = identity?.user ? await createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:req.headers.get("Authorization")||""}}}).rpc("workspace_role") : {data:null};
    const access=roleName?{role:roleName}:null;
    if (!access || !["owner","agenda"].includes(access.role)) {
      return new Response(JSON.stringify({error:"No tienes permiso para esta acción."}),{status:403,headers:corsHeaders()});
    }

    const { data: topic } = await supabase.from("topics").select("name,status,archived_at").eq("id", topic_id).single();
    if (!topic || topic.status !== "open" || topic.archived_at) return new Response(JSON.stringify({error:"Asunto no disponible"}),{status:409,headers:corsHeaders()});
    const escapeHtml = (value:string) => (value || "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
    const { data: invitees } = await supabase.from("invitees").select("name, email").eq("topic_id", topic_id);
    const { data: responses } = await supabase.from("responses").select("email").eq("topic_id", topic_id);

    const respondedEmails = new Set((responses || []).map((r: any) => r.email.trim().toLowerCase()));
    const pending = (invitees || []).filter((i: any) => !respondedEmails.has(i.email.trim().toLowerCase()));

    if (!resendKey) {
      return new Response(JSON.stringify({ error: "RESEND_API_KEY no está configurada." }), { status: 500, headers: corsHeaders() });
    }

    let sent = 0;
    for (const person of pending) {
      const link = "https://gestiona.cristianmncg.tech/?view=form&topic="+encodeURIComponent(topic_id);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: fromAddress,
          to: [person.email],
          subject: `Recordatorio: falta tu disponibilidad — ${topic?.name || ""}`,
          html: `
            <div style="font-family:Arial,sans-serif;color:#1E2A44;max-width:520px;margin:0 auto;">
              <h2>Todavía nos falta tu disponibilidad</h2>
              <p>Hola ${escapeHtml(person.name)}, para el asunto <strong>"${escapeHtml(topic.name)}"</strong> aún no hemos recibido tu respuesta.</p>
              <p>Al entrar al siguiente enlace, ese asunto ya va a estar seleccionado automáticamente — solo marca tu disponibilidad y envía.</p>
              ${link ? `<p><a href="${link}" style="background:#2F7D64;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;">Responder a "${escapeHtml(topic.name)}"</a></p>` : ""}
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