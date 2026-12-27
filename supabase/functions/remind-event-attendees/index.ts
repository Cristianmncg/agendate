import { optionalMail, highlight } from "../_shared/mail.mjs";
// =========================================================
// Edge Function: remind-event-attendees
// Recordatorio automático 24h antes, para quienes YA se inscribieron a un
// evento (equivalente a "send-event-reminder" que ya existe para Asuntos,
// pero para el módulo de Eventos).
//
// La dispara sola un Cron Job de Supabase (cada hora) — no la llama el
// frontend. Por eso no valida sesión de usuario.
//
// Variables de entorno necesarias (ya deberías tenerlas):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, NOTIFY_FROM,
//   TICKET_SIGNING_SECRET (para volver a incluir el boleto/QR en el aviso)
// =========================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import QRCode from "https://esm.sh/qrcode@1.5.3";

const COUNTRY_OFFSETS: Record<string, number> = {
  CO: -5, MX: -6, MX_NO: -8, MX_SE: -5, GT: -6, BZ: -6, SV: -6, HN: -6, NI: -6,
  CR: -6, PA: -5, CU: -5, JM: -5, HT: -5, DO: -4, PR: -4, BS: -5, TT: -4,
  VE: -4, GY: -4, SR: -3, EC: -5, PE: -5, BO: -4, PY: -4, CL: -4, AR: -3,
  UY: -3, BR: -3, CA_E: -5, CA_P: -8, US_E: -5, US_C: -6, US_M: -7, US_P: -8,
  US_AK: -9, US_HI: -10,
  GB: 0, PT: 0, IE: 0, ES: 1, FR: 1, DE: 1, IT: 1, NL: 1, BE: 1, CH: 1, AT: 1,
  SE: 1, NO: 1, DK: 1, PL: 1, CZ: 1, GR: 2, RO: 2, FI: 2, UA: 2, RU: 3, TR: 3,
  MA: 1, EG: 2, ZA: 2, NG: 1, KE: 3, IL: 2, SA: 3, AE: 4,
  IN: 6, CN: 8, JP: 9, KR: 9, PH: 8, ID: 7, VN: 7, TH: 7, MY: 8, SG: 8,
  AU_E: 10, AU_W: 8, NZ: 12,
};
const countryOffset = (code?: string) => COUNTRY_OFFSETS[code || "CO"] ?? -5;

function eventStartUTC(event: any): Date {
  const offsetHours = countryOffset(event.base_country);
  const [y, m, d] = event.event_date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, Number(event.start_hour) - offsetHours, 0, 0));
}

function escapeHtml(s: string) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function signPayload(payload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sigBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return Array.from(new Uint8Array(sigBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const token = Deno.env.get("AGENDATE_CRON_SECRET");
  if (!token || req.method !== "POST" || req.headers.get("Authorization") !== "Bearer " + token) {
    return new Response("Unauthorized", {status: 401});
  }
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromAddress = Deno.env.get("NOTIFY_FROM") || "Agendate <onboarding@resend.dev>";
    const signingSecret = Deno.env.get("TICKET_SIGNING_SECRET");
    const supabase = createClient(supabaseUrl!, serviceKey!);

    const now = new Date();
    const nowStr = now.toISOString().slice(0, 10);
    const in2Days = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const { data: candidates, error } = await supabase
      .from("events")
      .select("*")
      .in("status", ["open", "closed"])
      .eq("attendee_reminder_sent", false)
      .gte("event_date", nowStr)
      .lte("event_date", in2Days);
    if (error) throw error;

    let remindersSent = 0;
    const results: any[] = [];

    for (const event of candidates || []) {
      const start = eventStartUTC(event);
      const hoursUntil = (start.getTime() - now.getTime()) / (1000 * 60 * 60);
      if (hoursUntil < 0 || hoursUntil > 25) continue;

      const { data: registrations } = await supabase.from("event_registrations").select("*").eq("event_id", event.id);
      if (!registrations || registrations.length === 0 || !resendKey) {
        await supabase.from("events").update({ attendee_reminder_sent: true }).eq("id", event.id);
        results.push({ event_id: event.id, sent: 0, reason: "sin inscritos o sin RESEND_API_KEY" });
        continue;
      }

      const dateLabel = new Date(`${event.event_date}T00:00:00`).toLocaleDateString("es-CO", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
      const hh = String(event.start_hour).padStart(2, "0");

      let sentForThisEvent = 0;
      for (const reg of registrations) {
      const renderOptional=await optionalMail(supabase,reg.email);
      if(!renderOptional)continue;
        let qrBase64: string | null = null;
        if (signingSecret) {
          try {
            const token = `${reg.id}|${event.id}|${reg.code}|${await signPayload(`${reg.id}|${event.id}|${reg.code}`, signingSecret)}`;
            const qrDataUrl = await QRCode.toDataURL(token, { type: "image/png", margin: 1, width: 280 });
            qrBase64 = qrDataUrl.split(",")[1];
          } catch (e) {
            console.error("No se pudo regenerar el QR para el recordatorio:", e);
          }
        }
        const qrHtml = qrBase64
          ? `<img src="cid:qr-code" alt="Código QR del boleto" width="130" height="130" style="display:block;margin:10px auto 0;" />`
          : "";

        const html = `
          <div style="font-family:Arial,sans-serif;color:#24221f;max-width:480px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #E4E8E6;">
            <div style="background:#1c1b19;border-top:5px solid #ff8721;padding:16px 20px;">
              <div style="color:#fff;font-size:13px;letter-spacing:1px;opacity:0.85;">RECORDATORIO</div>
              <div style="color:#fff;font-size:19px;font-weight:700;margin-top:2px;">${escapeHtml(event.title)}</div>
            </div>
            <div style="padding:18px 20px;">
              <p style="margin:0 0 4px;font-size:14px;">Tu evento es en menos de 24 horas:</p>
              <p style="${highlight}"><strong>${dateLabel} · ${hh}:00 (hora de ${escapeHtml(event.base_country)})</strong></p>
              ${event.location ? `<p style="margin:0 0 4px;font-size:14px;">📍 ${escapeHtml(event.location)}</p>` : ""}
              <div style="border-top:2px dashed #e5b98b;margin:16px 0;"></div>
              <div style="text-align:center;">
                <div style="font-size:13px;color:#5e574f;letter-spacing:1px;">CÓDIGO DE INSCRIPCIÓN</div>
                <div style="font-size:20px;font-weight:700;color:#913800;letter-spacing:2px;">${reg.code}</div>
                ${qrHtml}
              </div>
              <p style="color:#60574c;font-size:13px;margin-top:18px;text-align:center;">Presenta este boleto (impreso o en tu celular) en la entrada.</p>
            </div>
          </div>
        `;

        const emailPayload: any = { from: fromAddress, to: [reg.email], subject: `Mañana: ${event.title}`, html:renderOptional("Tu evento se acerca",html) };
        if (qrBase64) {
          emailPayload.attachments = [{ content: qrBase64, filename: "qr-boleto.png", content_id: "qr-code" }];
        }

        try {
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
            body: JSON.stringify(emailPayload),
          });
          if (res.ok) sentForThisEvent++;
        } catch (e) {
          console.error("No se pudo recordar a", reg.email, e);
        }
      }

      await supabase.from("events").update({ attendee_reminder_sent: true }).eq("id", event.id);
      remindersSent += sentForThisEvent;
      results.push({ event_id: event.id, sent: sentForThisEvent });
    }

    return new Response(JSON.stringify({ ok: true, eventsProcessed: (candidates || []).length, remindersSent, results }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});
