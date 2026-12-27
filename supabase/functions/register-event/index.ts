import { mailFrame } from "../_shared/mail.mjs";
import {credits} from "../_shared/credit.mjs";
// =========================================================
// Edge Function: register-event
// Recibe la inscripción de una persona a un evento con fecha y hora fija.
// Valida captcha (opcional), valida los campos configurables del evento,
// llama a la función atómica "register_event" (verifica cupo sin
// condición de carrera, genera el código de inscripción) y ahora además:
//
// FASE A — Boleto digital:
//   1. Firma un "ticket token" con HMAC-SHA256 (usando el secreto
//      TICKET_SIGNING_SECRET) que identifica esta inscripción de forma
//      verificable y a prueba de manipulación — pensado para validarse
//      más adelante en el check-in de la entrada.
//   2. Genera un código QR (imagen PNG en base64) que codifica ese token
//      firmado (no el código en texto plano).
//   3. Envía un correo con diseño de BOLETO (no un aviso plano): imagen
//      del evento, nombre, fecha, hora, lugar, descripción, organizador,
//      el código y el QR.
//   4. Devuelve el token y la imagen del QR en la respuesta, para que el
//      frontend pueda mostrar el mismo boleto en pantalla y generar el
//      PDF descargable con el mismo QR exacto (no se regenera aparte).
//
// Despliegue: Dashboard > Edge Functions > Deploy a new function >
// Via Editor, nombre exacto: register-event
//
// Variables de entorno:
//   TURNSTILE_SECRET_KEY, RESEND_API_KEY, NOTIFY_FROM (ya las tenías)
//   TICKET_SIGNING_SECRET (nueva — ver instrucciones en schema.sql)
// =========================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import QRCode from "https://esm.sh/qrcode@1.5.3";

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
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const data = await res.json();
  return !!data.success && ["gestiona.cristianmncg.tech","agendate.cristianmncg.tech"].includes(data.hostname);
}

// Firma HMAC-SHA256 usando la Web Crypto API nativa de Deno (sin
// dependencias externas). Devuelve la firma en hexadecimal.
async function signPayload(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sigBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sigBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Arma el token firmado que va dentro del QR:
// "<registration_id>|<event_id>|<code>|<firma>"
async function buildTicketToken(registrationId: string, eventId: string, code: string, secret: string) {
  const payload = `${registrationId}|${eventId}|${code}`;
  const signature = await signPayload(payload, secret);
  return `${payload}|${signature}`;
}

function escapeHtml(s: string) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders() });

  try {
    const body = await req.json();
    const { event_id, name, email, phone, age, document_id, notes, turnstileToken } = body;

    if(body.accepted!==true)return Response.json({error:"Acepta el tratamiento de datos para continuar."},{headers:corsHeaders(),status:400});
    if(!event_id||typeof name!=="string"||!name.trim()||name.length>200||typeof email!=="string"||email.length>254||!/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(email.trim())) {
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

    const { data: event, error: eventErr } = await supabase
      .from("events")
      .select("title, description, location, organizer, roles, media_url, media_type, media_aspect_ratio, info_url, social_links, event_date, start_hour, duration_hours, base_country, fields_config")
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

    const { data: rpcData, error: rpcErr } = await supabase.rpc("register_authorized_event", {
      accepted:true,
      p_event_id: event_id,
      p_name: String(name).trim(),
      p_email: normalizedEmail,
      p_phone: fc.phone!=="hidden" && phone ? String(phone).trim() : null,
      p_age: fc.age!=="hidden" && age ? Number(age) : null,
      p_document_id: fc.document_id!=="hidden" && document_id ? String(document_id).trim() : null,
      p_notes: fc.notes!=="hidden" && notes ? String(notes).trim() : null,
    });

    if (rpcErr) {
      console.error("register_event RPC error:", rpcErr);
      const msg = rpcErr.message || "";
      if(msg.includes("PRIORITY_WAIT"))return Response.json({error:"Cupos reservados temporalmente para la lista de espera. Intenta más tarde."},{status:409,headers:corsHeaders()});
      if (msg.includes("EVENT_FULL")) {
        return new Response(JSON.stringify({ error: "Este evento ya no tiene cupo disponible." }), { status: 409, headers: corsHeaders() });
      }
      if (msg.includes("EVENT_CLOSED")) {
        return new Response(JSON.stringify({ error: "Las inscripciones para este evento están cerradas." }), { status: 400, headers: corsHeaders() });
      }
      if (msg.includes("EVENT_NOT_FOUND")) {
        return new Response(JSON.stringify({ error: "El evento no existe." }), { status: 404, headers: corsHeaders() });
      }
      return new Response(JSON.stringify({ error: msg || "No se pudo completar la inscripción (error interno)." }), { status: 500, headers: corsHeaders() });
    }

    const registration = Array.isArray(rpcData) ? rpcData[0] : rpcData;

    // --- Boleto digital: token firmado + QR ---
    const signingSecret = Deno.env.get("TICKET_SIGNING_SECRET");
    let ticketToken: string | null = null;
    let qrDataUrl: string | null = null;
    if (signingSecret) {
      ticketToken = await buildTicketToken(registration.id, event_id, registration.code, signingSecret);
      try {
        qrDataUrl = await QRCode.toDataURL(ticketToken, { type: "image/png", margin: 1, width: 320 });
      } catch (e) {
        console.error("No se pudo generar el QR:", e);
      }
    } else {
      console.error("TICKET_SIGNING_SECRET no está configurado: el boleto se enviará sin QR firmado.");
    }

    // --- Correo con diseño de boleto ---
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromAddress = Deno.env.get("NOTIFY_FROM") || "Agendate <onboarding@resend.dev>";
    let emailAccepted = false;
    if (resendKey) {
      try {
        const dateLabel = new Date(`${event.event_date}T00:00:00`).toLocaleDateString("es-CO", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
        const hh = String(event.start_hour).padStart(2, "0");
        const imageHtml =
          event.media_url && event.media_type === "image"
            ? `<img src="${event.media_url}" alt="" style="width:100%;display:block;border-radius:14px 14px 0 0;max-height:220px;object-fit:cover;" />`
            : "";
        // IMPORTANTE: Gmail y varios clientes de correo BLOQUEAN las
        // imágenes "data:" (base64) puestas directo en el <img src="...">
        // de un correo HTML, por seguridad/spam — por eso el QR no cargaba.
        // La forma correcta es mandar el QR como un ADJUNTO embebido
        // (Content-ID) y referenciarlo con src="cid:...", igual que se hace
        // con logos en newsletters.
        const qrBase64 = qrDataUrl ? qrDataUrl.split(",")[1] : null;
        const qrHtml = qrBase64
          ? `<img src="cid:qr-code" alt="Código QR del boleto" width="150" height="150" style="display:block;margin:10px auto 0;" />`
          : "";

        // Roles flexibles (Fase C): si el evento usa la lista de roles,
        // se muestra cada categoría con sus nombres; si no, se cae al
        // campo simple "organizer" de antes.
        const roles = Array.isArray(event.roles) && event.roles.length > 0 ? event.roles : event.organizer ? [{ category: "Dictado por", names: [event.organizer] }] : [];
        const rolesHtml = roles
          .map((r: any) => `<p style="margin:0 0 3px;font-size:12.5px;color:#5e574f;"><strong>${escapeHtml(r.category)}:</strong> ${escapeHtml((r.names || []).join(", "))}</p>`)
          .join("");

        // Redes sociales + "más información" (Fase B)
        const social = event.social_links || {};
        const socialLabels: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", x: "X", website: "Sitio web" };
        const socialLinksHtml = Object.keys(socialLabels)
          .filter((k) => social[k])
          .map((k) => `<a href="${social[k]}" style="color:#913800;text-decoration:none;font-size:12.5px;margin-right:12px;">${socialLabels[k]}</a>`)
          .join("");
        const infoUrlHtml = event.info_url
          ? `<p style="margin:10px 0 0;"><a href="${event.info_url}" style="color:#913800;font-size:13px;">Más información →</a></p>`
          : "";

        const emailPayload: any = {
          from: fromAddress,
          to: [registration.email],
          subject: `Tu boleto — ${event.title}`,
          html: mailFrame("Inscripción confirmada",`
              <div style="font-family:Arial,sans-serif;color:#24221f;max-width:480px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #E4E8E6;">
                ${imageHtml}
                <div style="border-top:6px solid ${/^#[a-f0-9]{6}$/i.test(fc.color)?fc.color:"#ff791b"};background:#181817;padding:16px 20px;">
                  <div style="color:#fff;font-size:13px;letter-spacing:1px;opacity:0.85;">BOLETO DIGITAL</div>
                  <div style="color:#fff;font-size:19px;font-weight:700;margin-top:2px;">${escapeHtml(event.title)}</div>
                  ${credits(fc).map(line=>"<p style='color:white'>"+escapeHtml(line)+"</p>").join("")}
                </div>
                <div style="padding:18px 20px;">
                  <p style="margin:0 0 4px;font-size:14px;"><strong>${dateLabel}</strong></p>
                  <p style="margin:0 0 4px;font-size:14px;">${hh}:00 (hora de ${escapeHtml(event.base_country)})</p>
                  ${event.location ? `<p style="margin:0 0 4px;font-size:14px;">📍 ${escapeHtml(event.location)}</p>` : ""}
                  ${rolesHtml}
                  ${event.description ? `<p style="margin:12px 0 0;font-size:13px;color:#504940;">${escapeHtml(event.description)}</p>` : ""}
                  ${infoUrlHtml}
                  ${socialLinksHtml ? `<p style="margin:10px 0 0;">${socialLinksHtml}</p>` : ""}

                  <div style="border-top:2px dashed #e5b98b;margin:18px 0;"></div>

                  <div style="text-align:center;">
                    <div style="font-size:15px;font-weight:600;">${escapeHtml(registration.name)}</div>
                    <div style="font-size:13px;color:#5e574f;letter-spacing:1px;margin-top:10px;">CÓDIGO DE INSCRIPCIÓN</div>
                    <div style="font-size:24px;font-weight:700;color:#913800;letter-spacing:3px;">${registration.code}</div>
                    ${qrHtml}
                    <div style="font-size:13px;color:#5e574f;margin-top:8px;">${escapeHtml(fc.instructions||"Presenta este boleto (impreso o en tu celular) en la entrada.")}</div>
                  </div>
                </div>
                <div style="background:#f8f5ee;padding:10px 20px;text-align:center;">
                  <span style="font-size:13px;color:#62574e;">Emitido por Gestiona con Cristian</span>
                </div>
              </div>
            `),
        };
        if (qrBase64) {
          emailPayload.attachments = [{ content: qrBase64, filename: "qr-boleto.png", content_id: "qr-code" }];
        }

        const delivery = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
          body: JSON.stringify(emailPayload),
        });
        emailAccepted = delivery.ok;
        if (!delivery.ok) console.error("Resend",delivery.status);
      } catch (e) {
        console.error("No se pudo enviar el boleto:", e);
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        registration,
        event: {
          title: event.title,
          description: event.description,
          location: event.location,
          organizer: event.organizer,
          roles: event.roles,
          media_url: event.media_url,
          media_type: event.media_type,
          media_aspect_ratio: event.media_aspect_ratio,
          info_url: event.info_url,
          social_links: event.social_links,
          fields_config: event.fields_config,
          event_date: event.event_date,
          start_hour: event.start_hour,
          duration_hours: event.duration_hours,
          base_country: event.base_country,
        },
        emailAccepted,
        ticketToken,
        qrDataUrl,
      }),
      { headers: { ...corsHeaders(), "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error:"No se pudo completar la solicitud." }), { status: 500, headers: corsHeaders() });
  }
});
