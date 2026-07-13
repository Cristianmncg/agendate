// =========================================================
// Edge Function: register-event
// Recibe la inscripción de una persona a un evento con fecha y hora fija.
// Valida captcha (opcional), valida los campos configurables del evento
// (fields_config: phone/age/document_id/notes), llama a la función
// atómica "register_event" (que verifica cupo sin condición de carrera,
// y genera un código corto de inscripción) y envía un correo de
// confirmación con ese código incluido.
//
// Despliegue: Dashboard > Edge Functions > Deploy a new function >
// Via Editor, nombre exacto: register-event
//
// Variables de entorno (las mismas que ya usas en submit-response):
//   TURNSTILE_SECRET_KEY, RESEND_API_KEY, NOTIFY_FROM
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
    const body = await req.json();
    const { event_id, name, email, phone, age, document_id, notes, turnstileToken } = body;

    if (!event_id || !name || !email) {
      return new Response(JSON.stringify({ error: "Datos incompletos." }), { status: 400, headers: corsHeaders() });
    }

    const remoteIp = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for");
    const captchaOk = await verifyTurnstile(turnstileToken, remoteIp);
    if (!captchaOk) {
      return new Response(JSON.stringify({ error: "No pudimos verificar que eres humano. Intenta de nuevo." }), { status: 400, headers: corsHeaders() });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabase = createClient(supabaseUrl!, serviceKey!);

    // Traer el evento primero para revalidar del lado del servidor cuáles
    // campos son obligatorios según su fields_config (igual que submit-response
    // hace con los asuntos).
    const { data: event, error: eventErr } = await supabase
      .from("events")
      .select("title, description, location, organizer, event_date, start_hour, duration_hours, base_country, fields_config")
      .eq("id", event_id)
      .single();
    if (eventErr || !event) {
      return new Response(JSON.stringify({ error: "El evento no existe." }), { status: 404, headers: corsHeaders() });
    }

    const fc = event.fields_config || {};
    if (fc.phone === "required" && !phone) {
      return new Response(JSON.stringify({ error: "El teléfono es obligatorio para este evento." }), { status: 400, headers: corsHeaders() });
    }
    if (fc.age === "required" && !age) {
      return new Response(JSON.stringify({ error: "La edad es obligatoria para este evento." }), { status: 400, headers: corsHeaders() });
    }
    if (fc.document_id === "required" && !document_id) {
      return new Response(JSON.stringify({ error: "El documento de identificación es obligatorio para este evento." }), { status: 400, headers: corsHeaders() });
    }
    if (fc.notes === "required" && !notes) {
      return new Response(JSON.stringify({ error: "La observación es obligatoria para este evento." }), { status: 400, headers: corsHeaders() });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const { data: rpcData, error: rpcErr } = await supabase.rpc("register_event", {
      p_event_id: event_id,
      p_name: String(name).trim(),
      p_email: normalizedEmail,
      p_phone: phone ? String(phone).trim() : null,
      p_age: age ? Number(age) : null,
      p_document_id: document_id ? String(document_id).trim() : null,
      p_notes: notes ? String(notes).trim() : null,
    });

    if (rpcErr) {
      console.error("register_event RPC error:", rpcErr);
      const msg = rpcErr.message || "";
      if (msg.includes("EVENT_FULL")) {
        return new Response(JSON.stringify({ error: "Este evento ya no tiene cupo disponible." }), { status: 409, headers: corsHeaders() });
      }
      if (msg.includes("EVENT_CLOSED")) {
        return new Response(JSON.stringify({ error: "Las inscripciones para este evento están cerradas." }), { status: 400, headers: corsHeaders() });
      }
      if (msg.includes("EVENT_NOT_FOUND")) {
        return new Response(JSON.stringify({ error: "El evento no existe." }), { status: 404, headers: corsHeaders() });
      }
      // Cualquier otro error (ej. la función register_event todavía no
      // existe porque falta correr el schema.sql más reciente) se muestra
      // tal cual, para poder diagnosticarlo desde el navegador.
      return new Response(JSON.stringify({ error: msg || "No se pudo completar la inscripción (error interno)." }), { status: 500, headers: corsHeaders() });
    }

    const registration = Array.isArray(rpcData) ? rpcData[0] : rpcData;

    // Correo de confirmación con el código de inscripción incluido
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromAddress = Deno.env.get("NOTIFY_FROM") || "Agendate <onboarding@resend.dev>";
    if (resendKey) {
      try {
        const dateLabel = new Date(`${event.event_date}T00:00:00`).toLocaleDateString("es-CO", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
        const hh = String(event.start_hour).padStart(2, "0");
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: fromAddress,
            to: [registration.email],
            subject: `Confirmación de inscripción — ${event.title}`,
            html: `
              <div style="font-family:Arial,sans-serif;color:#1E2A44;max-width:520px;margin:0 auto;">
                <h2>¡Listo, ${registration.name}!</h2>
                <p>Quedaste inscrito(a) en <strong>${event.title}</strong>.</p>
                <p style="font-size:15px;"><strong>${dateLabel} · ${hh}:00 (hora de ${event.base_country})</strong></p>
                ${event.location ? `<p>📍 ${event.location}</p>` : ""}
                ${event.organizer ? `<p>Dictado por: ${event.organizer}</p>` : ""}
                <div style="background:#F4F6F5;border:1px dashed #2F7D64;border-radius:10px;padding:14px;margin:18px 0;text-align:center;">
                  <div style="font-size:12px;color:#6B7690;letter-spacing:1px;">TU CÓDIGO DE INSCRIPCIÓN</div>
                  <div style="font-size:24px;font-weight:700;color:#2F7D64;letter-spacing:3px;margin-top:4px;">${registration.code}</div>
                  <div style="font-size:11.5px;color:#6B7690;margin-top:4px;">Preséntalo el día del evento si te lo solicitan.</div>
                </div>
                <p style="color:#7C8898;font-size:12px;margin-top:24px;">Enviado automáticamente por Agéndate.</p>
              </div>
            `,
          }),
        });
      } catch (e) {
        console.error("No se pudo enviar la confirmación:", e);
      }
    }

    return new Response(JSON.stringify({ ok: true, registration }), {
      headers: { ...corsHeaders(), "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders() });
  }
});
