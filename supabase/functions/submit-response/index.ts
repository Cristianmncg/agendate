// =========================================================
// Edge Function: submit-response
// Recibe la disponibilidad del formulario público, valida el
// captcha (Cloudflare Turnstile), inserta la respuesta con
// permisos de servidor y envía un correo de confirmación al
// respondiente.
//
// Despliegue: crear vía Dashboard > Edge Functions > Deploy a
// new function > Via Editor, nombre exacto: submit-response
//
// Variables de entorno necesarias (Edge Functions > Secrets):
//   TURNSTILE_SECRET_KEY  -> Secret Key de Cloudflare Turnstile
//   RESEND_API_KEY        -> ya la tienes de close-topic-email
//   NOTIFY_FROM           -> ya la tienes de close-topic-email
//
// Actualización: ahora valida también que, si el asunto está en
// modo "fecha específica", los bloques marcados correspondan al
// día de la semana de esa fecha (incluye Domingo, clave "D").
// =========================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Domingo=0 ... Sábado=6, igual que Date.prototype.getDay()
const DOW_KEY_BY_INDEX = ["D", "L", "M", "X", "J", "V", "S"];

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };
}

async function verifyTurnstile(token: string, remoteIp: string | null) {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) return true; // si no configuraste captcha, no lo exige (modo de prueba)
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token || "");
  if (remoteIp) form.append("remoteip", remoteIp);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: form,
  });
  const data = await res.json();
  return !!data.success;
}

// Dado un string de fecha 'YYYY-MM-DD', devuelve la clave de día ("D".."S")
function dayKeyForDate(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00`);
  return DOW_KEY_BY_INDEX[d.getDay()];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders() });

  try {
    const body = await req.json();
    const { topic_id, name, email, notes, slots, phone, country, age, acceptedTerms, turnstileToken } = body;

    if (!topic_id || !name || !email || !Array.isArray(slots) || slots.length === 0) {
      return new Response(JSON.stringify({ error: "Datos incompletos." }), { status: 400, headers: corsHeaders() });
    }
    if (!acceptedTerms) {
      return new Response(JSON.stringify({ error: "Debes aceptar los términos y condiciones." }), { status: 400, headers: corsHeaders() });
    }

    const remoteIp = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for");
    const captchaOk = await verifyTurnstile(turnstileToken, remoteIp);
    if (!captchaOk) {
      return new Response(JSON.stringify({ error: "No pudimos verificar que eres humano. Intenta de nuevo." }), { status: 400, headers: corsHeaders() });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabase = createClient(supabaseUrl!, serviceKey!);

    // Solo se permite responder a asuntos abiertos
    const { data: topic, error: topicErr } = await supabase
      .from("topics")
      .select("id, name, status, fields_config, mode, specific_date")
      .eq("id", topic_id)
      .single();
    if (topicErr || !topic) {
      return new Response(JSON.stringify({ error: "El asunto no existe." }), { status: 404, headers: corsHeaders() });
    }
    if (topic.status !== "open") {
      return new Response(JSON.stringify({ error: "Este asunto ya no acepta respuestas." }), { status: 400, headers: corsHeaders() });
    }

    // Revalidar del lado del servidor que los campos marcados como obligatorios vengan diligenciados
    const fc = topic.fields_config || {};
    if (fc.phone === "required" && !phone) {
      return new Response(JSON.stringify({ error: "El teléfono es obligatorio para este asunto." }), { status: 400, headers: corsHeaders() });
    }
    if (fc.age === "required" && !age) {
      return new Response(JSON.stringify({ error: "La edad es obligatoria para este asunto." }), { status: 400, headers: corsHeaders() });
    }
    if (fc.notes === "required" && !notes) {
      return new Response(JSON.stringify({ error: "La observación es obligatoria para este asunto." }), { status: 400, headers: corsHeaders() });
    }

    // Si el asunto es de fecha específica, todos los bloques deben caer en el
    // día de la semana que corresponde a esa fecha (anti-manipulación del formulario)
    if (topic.mode === "specific_date" && topic.specific_date) {
      const expectedDay = dayKeyForDate(topic.specific_date);
      const invalid = slots.some((s: string) => s.split("_")[0] !== expectedDay);
      if (invalid) {
        return new Response(JSON.stringify({ error: "Los bloques marcados no corresponden al día de este asunto." }), { status: 400, headers: corsHeaders() });
      }
    }

    const { data: inserted, error: insertErr } = await supabase
      .from("responses")
      .insert({
        topic_id,
        name: String(name).trim(),
        email: String(email).trim(),
        notes: notes ? String(notes).trim() : null,
        phone: phone ? String(phone).trim() : null,
        country: country || null,
        age: age ? Number(age) : null,
        accepted_terms: true,
        slots,
      })
      .select()
      .single();

    if (insertErr) throw insertErr;

    // Correo de confirmación al respondiente (best-effort: si falla, no bloquea la respuesta)
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromAddress = Deno.env.get("NOTIFY_FROM") || "Agendate <onboarding@resend.dev>";
    if (resendKey) {
      try {
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: fromAddress,
            to: [inserted.email],
            subject: `Recibimos tu disponibilidad — ${topic.name}`,
            html: `
              <div style="font-family:Arial,sans-serif;color:#1E2A44;max-width:520px;margin:0 auto;">
                <h2>¡Gracias, ${inserted.name}!</h2>
                <p>Registramos tu disponibilidad para <strong>${topic.name}</strong> (${(slots || []).length} bloques marcados).</p>
                <p>Te avisaremos por este medio si el horario cambia. No necesitas hacer nada más por ahora.</p>
                <p style="color:#7C8898;font-size:12px;margin-top:24px;">Enviado automáticamente por Agéndate.</p>
              </div>
            `,
          }),
        });
      } catch (e) {
        console.error("No se pudo enviar la confirmación:", e);
      }
    }

    return new Response(JSON.stringify({ ok: true, response: inserted }), {
      headers: { ...corsHeaders(), "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders() });
  }
});