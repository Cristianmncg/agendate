import { mailFrame, mailText } from "../_shared/mail.mjs";
// =========================================================
// Edge Function: submit-response
// Recibe la disponibilidad del formulario público, valida el
// captcha (Cloudflare Turnstile), inserta/actualiza la respuesta
// con permisos de servidor y envía un correo de confirmación al
// respondiente.
//
// Despliegue: crear vía Dashboard > Edge Functions > Deploy a
// new function > Via Editor, nombre exacto: submit-response
//
// Variables de entorno necesarias (Edge Functions > Secrets):
//   TURNSTILE_SECRET_KEY  -> Secret Key de Cloudflare Turnstile
//   RESEND_API_KEY        -> ya la tienes de close-topic-email
//   NOTIFY_FROM           -> ya la tienes de close-topic-email
//   NOTIFY_WEBHOOK_URL    -> (opcional, Fase 5) URL de un Incoming
//                            Webhook de Slack o de un Webhook de Discord,
//                            para avisar en un canal cuando llega una
//                            respuesta nueva. Si no se configura, este
//                            aviso simplemente se omite (no es obligatorio).
//
// Actualizaciones de esta versión:
// - Modo "fecha específica": valida que los bloques marcados
//   correspondan al día de la semana de esa fecha.
// - ANTI-DUPLICADOS: si la misma persona (mismo correo) ya había
//   respondido este asunto, en vez de crear una respuesta nueva se
//   ACTUALIZA la que ya existía (upsert por topic_id + email). Así
//   alguien puede reenviar el formulario para corregir su disponibilidad
//   sin quedar contado dos veces.
// - MODO CUPOS / INSCRIPCIONES (eventos, cursos, talleres): si el asunto
//   tiene capacity_enabled=true, cada respuesta debe elegir un único
//   horario (no varios bloques). La verificación de cupo y el guardado
//   ahora pasan por la función de Postgres "register_response" (Fase 6),
//   que hace todo en una sola transacción atómica con un bloqueo por
//   horario — esto elimina la condición de carrera que existía antes al
//   contar y guardar en dos pasos separados desde este código.
// - Aviso opcional por webhook (Slack/Discord) cuando llega una respuesta.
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
  if (!secret) return false;
  const form = new FormData();
  form.append("secret", secret);
  form.append("response", token || "");
  if (remoteIp) form.append("remoteip", remoteIp);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: form,
  });
  const data = await res.json();
  return !!data.success && ["gestiona.cristianmncg.tech","agendate.cristianmncg.tech"].includes(data.hostname);
}

// Dado un string de fecha 'YYYY-MM-DD', devuelve la clave de día ("D".."S")
function dayKeyForDate(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00`);
  return DOW_KEY_BY_INDEX[d.getDay()];
}

// Clave canónica del horario elegido en modo cupos: día + hora de inicio
// del bloque (ej. "L_3"). Se usa para contar cuántas inscripciones ya
// existen para ese bloque exacto, sin importar la duración.
function slotKeyFor(slots: string[]) {
  if (!slots || slots.length === 0) return null;
  const sorted = [...slots].sort((a, b) => {
    const [, ai] = a.split("_");
    const [, bi] = b.split("_");
    return Number(ai) - Number(bi);
  });
  const [day, idx] = sorted[0].split("_");
  return `${day}_${idx}`;
}

// Aviso opcional a un webhook de Slack o Discord (Fase 5, #6). Si no está
// configurado NOTIFY_WEBHOOK_URL, esta función no hace nada. Es "best
// effort": si falla, no bloquea el registro de la respuesta.
async function notifyWebhook(topicName: string, personName: string, slotsCount: number) {
  const webhookUrl = Deno.env.get("NOTIFY_WEBHOOK_URL");
  if (!webhookUrl) return;
  const message = `📅 Nueva respuesta en Gestiona con Cristian: *${personName}* respondió a "${topicName}" (${slotsCount} bloque(s) marcados).`;
  try {
    // Se mandan ambos campos ("text" para Slack, "content" para Discord);
    // cada servicio simplemente ignora el campo que no reconoce.
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: message, content: message }),
    });
  } catch (e) {
    console.error("No se pudo notificar al webhook:", e);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders() });

  try {
    const body = await req.json();
    const { topic_id, name, email, notes, slots, phone, country, age, acceptedTerms, turnstileToken } = body;

    if (!topic_id || !name || !email || !Array.isArray(slots) || slots.length === 0) {
      return new Response(JSON.stringify({ error: "Datos incompletos." }), { status: 400, headers: corsHeaders() });
    }
    if (acceptedTerms!==true) {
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
      .select("id, name, status, fields_config, mode, specific_date, capacity_enabled, capacity_per_slot, duration_hours")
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

    const normalizedEmail = String(email).trim().toLowerCase();
    let slotKeyValue: string | null = null;

    // MODO CUPOS / INSCRIPCIONES (eventos, cursos, talleres): la persona
    // elige un único horario (un solo bloque de `duration_hours` horas).
    // Solo se valida aquí la FORMA de la selección (un único bloque); la
    // verificación real de cupo disponible pasa dentro de register_response
    // (Fase 6), de forma atómica, para evitar que dos personas se ganen el
    // mismo último cupo al mismo tiempo.
    if (topic.capacity_enabled) {
      const durationHours = Math.max(1, Number(topic.duration_hours) || 1);
      if (slots.length !== durationHours) {
        return new Response(
          JSON.stringify({ error: "Este asunto es de inscripción a un solo horario; elige un único bloque." }),
          { status: 400, headers: corsHeaders() }
        );
      }
      slotKeyValue = slotKeyFor(slots);
    }

    // ANTI-DUPLICADOS + MODO CUPOS (Fase 6, corregido): register_response
    // es una función de Postgres que hace, en una sola transacción atómica,
    // la verificación de cupo (si aplica) y el guardado/actualización de la
    // respuesta (upsert por topic_id+email). Esto elimina la condición de
    // carrera que existía al hacerlo en dos pasos separados desde aquí.
    const { data: rpcData, error: rpcErr } = await supabase.rpc("register_response", {
      p_topic_id: topic_id,
      p_name: String(name).trim(),
      p_email: normalizedEmail,
      p_notes: fc.notes!=="hidden" && notes ? String(notes).trim() : null,
      p_phone: fc.phone!=="hidden" && phone ? String(phone).trim() : null,
      p_country: country || null,
      p_age: fc.age!=="hidden" && age ? Number(age) : null,
      p_slots: slots,
      p_slot_key: slotKeyValue,
    });

    if (rpcErr) {
      const msg = rpcErr.message || "";
      if (msg.includes("SLOT_FULL")) {
        return new Response(
          JSON.stringify({ error: "Ese horario ya no tiene cupo disponible. Por favor elige otro." }),
          { status: 409, headers: corsHeaders() }
        );
      }
      if (msg.includes("TOPIC_CLOSED")) {
        return new Response(JSON.stringify({ error: "Este asunto ya no acepta respuestas." }), { status: 400, headers: corsHeaders() });
      }
      throw rpcErr;
    }

    // El RPC puede devolver el registro como objeto único o como arreglo de
    // un elemento según la versión de PostgREST; se normaliza aquí.
    const inserted = Array.isArray(rpcData) ? rpcData[0] : rpcData;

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
            html: mailFrame("Disponibilidad recibida",`
              <div style="font-family:Arial,sans-serif;color:#24221f;max-width:520px;margin:0 auto;">
                <h2 style="margin:0 0 14px;font:700 26px/1.18 Arial,sans-serif;letter-spacing:-0.7px;color:#1c1a18">¡Gracias, ${mailText(inserted.name)}!</h2>
                <p>Registramos tu disponibilidad para <strong>${mailText(topic.name)}</strong> (${(slots || []).length} bloques marcados).</p>
                <p>Si vuelves a enviar el formulario con el mismo correo, tu respuesta se actualiza — no queda duplicada.</p>
                <p>Te avisaremos por este medio si el horario cambia. No necesitas hacer nada más por ahora.</p>

              </div>
            `),
          }),
        });
      } catch (e) {
        console.error("No se pudo enviar la confirmación:", e);
      }
    }

    // Aviso opcional a Slack/Discord (Fase 5, #6)
    await notifyWebhook(topic.name, inserted.name, (slots || []).length);

    return new Response(JSON.stringify({ ok: true, response: inserted }), {
      headers: { ...corsHeaders(), "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error:"No se pudo completar la solicitud." }), { status: 500, headers: corsHeaders() });
  }
});
