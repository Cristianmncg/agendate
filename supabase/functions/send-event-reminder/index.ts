import { optionalMail, primary, highlight, mailText } from "../_shared/mail.mjs";
// =========================================================
// Edge Function: send-event-reminder
// NUEVA (Fase 2) — recordatorio automático 24h antes de la reunión.
//
// Esta función la dispara SOLA un Cron Job de Supabase (por ejemplo,
// cada hora) — no la llama el frontend. Por eso no valida un JWT de
// sesión de usuario como las demás funciones.
//
// Qué hace en cada ejecución:
//   1. Busca asuntos cerrados (status='closed') que tengan un horario
//      guardado (meeting_start) dentro de las próximas ~25 horas, y que
//      todavía no se les haya mandado el recordatorio (reminder_sent=false).
//   2. Para cada uno, junta los correos de quienes respondieron + los
//      invitados, y les manda un correo recordatorio con el horario
//      (en la hora local del país base del asunto) y el enlace/adjunto
//      de calendario.
//   3. Marca reminder_sent=true para no volver a enviarlo la próxima vez
//      que corra el cron.
//
// Requiere las columnas: topics.meeting_start, topics.meeting_end,
// topics.winner_day, topics.reminder_sent (agregadas en schema.sql).
//
// Variables de entorno necesarias (ya deberían existir del resto del
// proyecto): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY,
// NOTIFY_FROM.
//
// Cómo se programa el Cron Job: ver las instrucciones al final de
// schema.sql (sección "Fase 2: recordatorio automático").
// =========================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const DAYS: Record<string, string> = {
  L: "Lunes", M: "Martes", X: "Miércoles", J: "Jueves", V: "Viernes", S: "Sábado", D: "Domingo",
};

// Mismos offsets UTC aproximados que en las otras Edge Functions, solo
// para poder MOSTRAR la hora local del país base en el texto del correo
// (el campo meeting_start ya está guardado como el instante UTC correcto,
// esto es solo para el formato de despliegue legible).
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

function fmtICSDate(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

function buildGoogleCalendarUrl(title: string, start: Date, end: Date, guests: string[] = []) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmtICSDate(start)}/${fmtICSDate(end)}`,
    details: "Horario coordinado con Gestiona con Cristian",
  });
  if (guests.length > 0) params.set("add", guests.join(","));
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function buildICS(title: string, start: Date, end: Date) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Agendate//ES",
    "BEGIN:VEVENT",
    `UID:${crypto.randomUUID()}@agendate`,
    `DTSTAMP:${fmtICSDate(new Date())}`,
    `DTSTART:${fmtICSDate(start)}`,
    `DTEND:${fmtICSDate(end)}`,
    `SUMMARY:${title}`,
    "DESCRIPTION:Horario coordinado con Gestiona con Cristian",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Formatea la hora local del país base (a partir del instante UTC guardado
// + el offset del país) sin depender de nombres de zona horaria IANA,
// igual que el resto del proyecto (que solo usa offsets fijos, sin DST).
function formatLocalHour(utcInstant: Date, offsetHours: number) {
  const shifted = new Date(utcInstant.getTime() + offsetHours * 60 * 60 * 1000);
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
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
    const supabase = createClient(supabaseUrl!, serviceKey!);

    const now = new Date();
    // Ventana de ~25h para no perder reuniones si el cron corre cada hora
    // en punto y la reunión cae unos minutos después de la última pasada.
    const windowEnd = new Date(now.getTime() + 25 * 60 * 60 * 1000);

    const { data: dueTopics, error } = await supabase
      .from("topics")
      .select("*")
      .eq("status", "closed")
      .eq("reminder_sent", false)
      .not("meeting_start", "is", null)
      .gte("meeting_start", now.toISOString())
      .lte("meeting_start", windowEnd.toISOString());

    if (error) throw error;

    let remindersSent = 0;
    const results: any[] = [];

    for (const topic of dueTopics || []) {
      const { data: responses } = await supabase.from("responses").select("email").eq("topic_id", topic.id);
      const { data: invitees } = await supabase.from("invitees").select("email").eq("topic_id", topic.id);
      const emails = Array.from(
        new Set([...(responses || []).map((r: any) => r.email), ...(invitees || []).map((i: any) => i.email)])
      );

      if (!resendKey || emails.length === 0) {
        // No hay a quién avisar o no está configurado Resend: igual se
        // marca como enviado para no reintentar indefinidamente cada hora.
        await supabase.from("topics").update({ reminder_sent: true }).eq("id", topic.id);
        results.push({ topic_id: topic.id, sent: 0, reason: "sin destinatarios o sin RESEND_API_KEY" });
        continue;
      }

      const offsetHours = countryOffset(topic.base_country);
      const start = new Date(topic.meeting_start);
      const end = topic.meeting_end
        ? new Date(topic.meeting_end)
        : new Date(start.getTime() + (Number(topic.duration_hours) || 1) * 60 * 60 * 1000);

      const dayLabel = topic.winner_day ? DAYS[topic.winner_day] : "";
      const localTime = formatLocalHour(start, offsetHours);
      const title = `${topic.name}${dayLabel ? ` (${dayLabel})` : ""}`;

      const descriptionHtml = topic.description
        ? `<p style="background:#f8f5ee;border-radius:8px;padding:10px 14px;color:#504940;font-size:13.5px;white-space:pre-wrap;">${escapeHtml(topic.description)}</p>`
        : "";

      const icsContent = buildICS(title, start, end);
      const icsAttachment = { filename: "horario.ics", content: btoa(unescape(encodeURIComponent(icsContent))) };
      const gcalUrl = buildGoogleCalendarUrl(title, start, end, emails);

      const html = `
        <div style="font-family:Arial,sans-serif;color:#24221f;max-width:520px;margin:0 auto;">
          <h2 style="margin:0 0 14px;font:700 26px/1.18 Arial,sans-serif;letter-spacing:-0.7px;color:#1c1a18">${mailText(topic.name)}</h2><p>Faltan menos de 24 horas.</p>
          ${descriptionHtml}
          <p style="${highlight}"><strong>${dayLabel ? `${dayLabel} · ` : ""}${localTime} (hora de ${mailText(topic.base_country)})</strong></p>
          <p><a href="${gcalUrl}" style="${primary}">Agregar a Google Calendar</a></p>

        </div>
      `;

      let sentForThisTopic = 0;
      for (const to of emails) {
      const renderOptional=await optionalMail(supabase,to);
      if(!renderOptional)continue;
        try {
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              from: fromAddress,
              to: [to],
              subject: `Recordatorio: ${topic.name} — mañana`,
              html: renderOptional("Agenda · Recordatorio",html),
              attachments: [icsAttachment],
            }),
          });
          if (res.ok) sentForThisTopic++;
        } catch (e) {
          console.error("No se pudo enviar recordatorio a", to, e);
        }
      }

      await supabase.from("topics").update({ reminder_sent: true }).eq("id", topic.id);
      remindersSent += sentForThisTopic;
      results.push({ topic_id: topic.id, sent: sentForThisTopic });
    }

    return new Response(
      JSON.stringify({ ok: true, topicsProcessed: (dueTopics || []).length, remindersSent, results }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});
