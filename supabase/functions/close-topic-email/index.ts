// =========================================================
// Edge Function: close-topic-email
// Se llama cuando el admin cierra un asunto. Calcula los
// mejores horarios (ajustados por país/zona horaria) y envía
// un correo con el resumen al admin. Opcionalmente, si se
// pasa "notify_emails", también envía el horario final a esas
// personas.
//
// Body esperado: { topic_id: string, notify_emails?: string[] }
//
// Variables de entorno necesarias (supabase secrets set):
//   RESEND_API_KEY   -> tu API key de https://resend.com
//   NOTIFY_FROM       -> remitente, ej: "Agendate <onboarding@resend.dev>"
// =========================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const DAYS = [
  { key: "L", label: "Lunes" },
  { key: "M", label: "Martes" },
  { key: "X", label: "Miércoles" },
  { key: "J", label: "Jueves" },
  { key: "V", label: "Viernes" },
  { key: "S", label: "Sábado" },
];

const START_HOUR = 6;
const END_HOUR = 23; // el último bloque es 22h-23h

const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => `${START_HOUR + i}h - ${START_HOUR + i + 1}h`);

// Desfases UTC aproximados (sin ajuste de horario de verano/DST).
// India, y otros países con desfase de media hora, se redondean a la hora completa
// más cercana para encajar con los bloques de 1 hora del mapa de calor.
const COUNTRY_OFFSETS: Record<string, number> = {
  // América
  CO: -5, MX: -6, MX_NO: -8, MX_SE: -5, GT: -6, BZ: -6, SV: -6, HN: -6, NI: -6,
  CR: -6, PA: -5, CU: -5, JM: -5, HT: -5, DO: -4, PR: -4, BS: -5, TT: -4,
  VE: -4, GY: -4, SR: -3, EC: -5, PE: -5, BO: -4, PY: -4, CL: -4, AR: -3,
  UY: -3, BR: -3, CA_E: -5, CA_P: -8, US_E: -5, US_C: -6, US_M: -7, US_P: -8,
  US_AK: -9, US_HI: -10,
  // Europa
  GB: 0, PT: 0, IE: 0, ES: 1, FR: 1, DE: 1, IT: 1, NL: 1, BE: 1, CH: 1, AT: 1,
  SE: 1, NO: 1, DK: 1, PL: 1, CZ: 1, GR: 2, RO: 2, FI: 2, UA: 2, RU: 3, TR: 3,
  // África y Medio Oriente
  MA: 1, EG: 2, ZA: 2, NG: 1, KE: 3, IL: 2, SA: 3, AE: 4,
  // Asia y Oceanía
  IN: 6, CN: 8, JP: 9, KR: 9, PH: 8, ID: 7, VN: 7, TH: 7, MY: 8, SG: 8,
  AU_E: 10, AU_W: 8, NZ: 12,
};
const countryOffset = (code?: string) => COUNTRY_OFFSETS[code || "CO"] ?? -5;

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };
}

const DOW_MAP: Record<string, number> = { L: 1, M: 2, X: 3, J: 4, V: 5, S: 6 };

function nextOccurrence(dayKey: string, hourIdx: number) {
  const targetDow = DOW_MAP[dayKey];
  const startHour = START_HOUR + hourIdx;
  const now = new Date();
  let d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), startHour, 0, 0, 0);
  let guard = 0;
  while ((d.getDay() !== targetDow || d < now) && guard < 14) {
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, startHour, 0, 0, 0);
    guard++;
  }
  const end = new Date(d.getTime() + 60 * 60 * 1000);
  return { start: d, end };
}

function fmtICSDate(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

function buildGoogleCalendarUrl(title: string, start: Date, end: Date, guests: string[] = []) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmtICSDate(start)}/${fmtICSDate(end)}`,
    details: "Horario coordinado con Agéndate",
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
    "DESCRIPTION:Horario coordinado con Agéndate",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }

  try {
    const { topic_id, notify_emails } = await req.json();
    if (!topic_id) {
      return new Response(JSON.stringify({ error: "topic_id es requerido" }), { status: 400, headers: corsHeaders() });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromAddress = Deno.env.get("NOTIFY_FROM") || "Agendate <onboarding@resend.dev>";

    const supabase = createClient(supabaseUrl!, serviceKey!);

    // 1. Marcar el asunto como cerrado
    const { data: topic, error: topicErr } = await supabase
      .from("topics")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .eq("id", topic_id)
      .select()
      .single();
    if (topicErr) throw topicErr;

    const baseOffset = countryOffset(topic.base_country);

    // 2. Traer respuestas del asunto
    const { data: responses, error: respErr } = await supabase.from("responses").select("*").eq("topic_id", topic_id);
    if (respErr) throw respErr;

    const total = responses?.length || 0;

    // 3. Calcular conteos por slot, ajustando cada respuesta a la zona horaria base del asunto
    const counts: Record<string, number[]> = {};
    DAYS.forEach((d) => (counts[d.key] = HOURS.map(() => 0)));
    let outOfRange = 0;
    (responses || []).forEach((r: any) => {
      const respOffset = countryOffset(r.country || topic.base_country);
      const diff = respOffset - baseOffset;
      (r.slots || []).forEach((s: string) => {
        const [day, idxStr] = s.split("_");
        const localHour = START_HOUR + Number(idxStr);
        const baseHour = localHour - diff;
        if (baseHour >= START_HOUR && baseHour <= END_HOUR - 1) {
          counts[day][baseHour - START_HOUR]++;
        } else {
          outOfRange++;
        }
      });
    });

    // 4. Ordenar todos los slots por disponibilidad y quedarnos con el top 5
    const ranked: { day: string; hourIdx: number; count: number; pct: number }[] = [];
    DAYS.forEach((d) => {
      HOURS.forEach((_, idx) => {
        const count = counts[d.key][idx];
        ranked.push({ day: d.key, hourIdx: idx, count, pct: total > 0 ? count / total : 0 });
      });
    });
    ranked.sort((a, b) => b.count - a.count);
    const top5 = ranked.slice(0, 5).filter((r) => r.count > 0);
    const winner = top5[0];

    let calendarLinkHtml = "";
    let icsAttachment: any = null;
    let winnerTitle = "";
    let winnerStart: Date | null = null;
    let winnerEnd: Date | null = null;
    const allEmails = Array.from(new Set((responses || []).map((r: any) => r.email)));

    if (winner) {
      const dayLabel = DAYS.find((d) => d.key === winner.day)?.label;
      winnerTitle = `${topic.name} (${dayLabel} · ${HOURS[winner.hourIdx]})`;
      const { start, end } = nextOccurrence(winner.day, winner.hourIdx);
      winnerStart = start;
      winnerEnd = end;
      const gcalUrl = buildGoogleCalendarUrl(winnerTitle, start, end, allEmails);
      const icsContent = buildICS(winnerTitle, start, end);
      calendarLinkHtml = `<p><a href="${gcalUrl}" style="background:#2F7D64;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;">Agregar a Google Calendar</a></p>`;
      icsAttachment = { filename: "horario.ics", content: btoa(unescape(encodeURIComponent(icsContent))) };
    }

    // 5. Traer el correo de notificación configurado
    const { data: settings } = await supabase.from("admin_settings").select("notify_email").eq("id", 1).single();
    const notifyEmail = settings?.notify_email;

    // 6. Construir el HTML del correo para el admin
    const rowsHtml = top5
      .map((r, i) => {
        const dayLabel = DAYS.find((d) => d.key === r.day)?.label;
        return `<tr>
          <td style="padding:6px 10px;border-bottom:1px solid #eee;">#${i + 1}</td>
          <td style="padding:6px 10px;border-bottom:1px solid #eee;">${dayLabel} · ${HOURS[r.hourIdx]}</td>
          <td style="padding:6px 10px;border-bottom:1px solid #eee;">${r.count}/${total} (${Math.round(r.pct * 100)}%)</td>
        </tr>`;
      })
      .join("");

    const respondentsHtml = (responses || [])
      .map((r: any) => {
        const notesPart = r.notes ? ` — <em>"${r.notes}"</em>` : "";
        const phonePart = r.phone ? ` · tel: ${r.phone}` : "";
        return `<li>${r.name} — ${r.email}${phonePart} (${(r.slots || []).length} bloques marcados)${notesPart}</li>`;
      })
      .join("");

    const outOfRangeNote = outOfRange > 0
      ? `<p style="color:#C9862B;font-size:13px;">Nota: ${outOfRange} bloque(s) marcados por personas en otro país cayeron fuera del horario visible (${START_HOUR}h-${END_HOUR}h en la zona base) y no se contaron.</p>`
      : "";

    const html = `
      <div style="font-family:Arial,sans-serif;color:#1E2A44;max-width:600px;margin:0 auto;">
        <h2>Asunto cerrado: ${topic.name}</h2>
        <p>Se registraron <strong>${total}</strong> respuestas de disponibilidad. Zona horaria base: ${topic.base_country} (UTC${baseOffset >= 0 ? "+" : ""}${baseOffset}).</p>
        <h3>Horarios recomendados</h3>
        ${
          top5.length > 0
            ? `<table style="border-collapse:collapse;width:100%;">
                <thead><tr>
                  <th style="text-align:left;padding:6px 10px;">#</th>
                  <th style="text-align:left;padding:6px 10px;">Franja</th>
                  <th style="text-align:left;padding:6px 10px;">Disponibilidad</th>
                </tr></thead>
                <tbody>${rowsHtml}</tbody>
              </table>`
            : `<p>No hay suficientes datos para recomendar un horario.</p>`
        }
        ${calendarLinkHtml}
        ${outOfRangeNote}
        <h3>Participantes (${total})</h3>
        <ul>${respondentsHtml || "<li>Sin respuestas</li>"}</ul>
        <p style="color:#7C8898;font-size:12px;margin-top:24px;">Enviado automáticamente por Agéndate al cerrar el asunto.</p>
      </div>
    `;

    // 7. Enviar el correo al admin vía Resend
    if (resendKey && notifyEmail) {
      const emailPayload: any = {
        from: fromAddress,
        to: [notifyEmail],
        subject: `Agéndate — Reporte de cierre: ${topic.name}`,
        html,
      };
      if (icsAttachment) emailPayload.attachments = [icsAttachment];

      const emailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(emailPayload),
      });
      if (!emailRes.ok) {
        console.error("Error enviando correo con Resend:", await emailRes.text());
      }
    }

    // 8. Si el admin eligió notificar a participantes específicos, enviarles el horario final
    if (resendKey && Array.isArray(notify_emails) && notify_emails.length > 0 && winner && winnerStart && winnerEnd) {
      const dayLabel = DAYS.find((d) => d.key === winner.day)?.label;
      const participantHtml = `
        <div style="font-family:Arial,sans-serif;color:#1E2A44;max-width:520px;margin:0 auto;">
          <h2>Horario definitivo: ${topic.name}</h2>
          <p>Después de recopilar la disponibilidad de todos, quedamos en:</p>
          <p style="font-size:16px;"><strong>${dayLabel} · ${HOURS[winner.hourIdx]}</strong></p>
          <p><a href="${buildGoogleCalendarUrl(winnerTitle, winnerStart, winnerEnd)}" style="background:#2F7D64;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;">Agregar a mi Google Calendar</a></p>
          <p style="color:#7C8898;font-size:12px;margin-top:24px;">Enviado automáticamente por Agéndate.</p>
        </div>
      `;
      const icsContentParticipant = buildICS(winnerTitle, winnerStart, winnerEnd);
      const participantAttachment = { filename: "horario.ics", content: btoa(unescape(encodeURIComponent(icsContentParticipant))) };

      for (const to of notify_emails) {
        try {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              from: fromAddress,
              to: [to],
              subject: `Horario definitivo — ${topic.name}`,
              html: participantHtml,
              attachments: [participantAttachment],
            }),
          });
        } catch (e) {
          console.error("No se pudo notificar a", to, e);
        }
      }
    }

    return new Response(
      JSON.stringify({ ok: true, topic, total, recommendations: top5, outOfRange }),
      { headers: { ...corsHeaders(), "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders() });
  }
});
