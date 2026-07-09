// =========================================================
// Edge Function: close-topic-email
// Se llama cuando el admin cierra un asunto. Calcula los
// mejores horarios (mapa de calor) y envía un correo con el
// resumen + recomendación usando la API de Resend.
//
// Despliegue: supabase functions deploy close-topic-email
// Variables de entorno necesarias (supabase secrets set):
//   RESEND_API_KEY   -> tu API key de https://resend.com
//   SUPABASE_URL     -> (ya la inyecta Supabase automáticamente)
//   SUPABASE_SERVICE_ROLE_KEY -> service role key del proyecto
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

const HOURS = [
  "8h - 9h", "9h - 10h", "10h - 11h", "11h - 12h", "12h - 13h",
  "13h - 14h", "14h - 15h", "15h - 16h", "16h - 17h", "17h - 18h", "18h - 19h",
];

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };
}

const DOW_MAP: Record<string, number> = { L: 1, M: 2, X: 3, J: 4, V: 5, S: 6 };

function nextOccurrence(dayKey: string, hourIdx: number) {
  const targetDow = DOW_MAP[dayKey];
  const startHour = 8 + hourIdx;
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

function buildGoogleCalendarUrl(title: string, start: Date, end: Date) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmtICSDate(start)}/${fmtICSDate(end)}`,
    details: "Horario coordinado con Agéndate",
  });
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
    const { topic_id } = await req.json();
    if (!topic_id) {
      return new Response(JSON.stringify({ error: "topic_id es requerido" }), {
        status: 400,
        headers: corsHeaders(),
      });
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

    // 2. Traer respuestas del asunto
    const { data: responses, error: respErr } = await supabase
      .from("responses")
      .select("*")
      .eq("topic_id", topic_id);
    if (respErr) throw respErr;

    const total = responses?.length || 0;

    // 3. Calcular conteos por slot
    const counts: Record<string, number[]> = {};
    DAYS.forEach((d) => (counts[d.key] = HOURS.map(() => 0)));
    (responses || []).forEach((r: any) => {
      (r.slots || []).forEach((s: string) => {
        const [day, idx] = s.split("_");
        if (counts[day]) counts[day][Number(idx)]++;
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
    if (winner) {
      const dayLabel = DAYS.find((d) => d.key === winner.day)?.label;
      const title = `${topic.name} (${dayLabel} · ${HOURS[winner.hourIdx]})`;
      const { start, end } = nextOccurrence(winner.day, winner.hourIdx);
      const gcalUrl = buildGoogleCalendarUrl(title, start, end);
      const icsContent = buildICS(title, start, end);
      calendarLinkHtml = `<p><a href="${gcalUrl}" style="background:#2F7D64;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;">Agregar a Google Calendar</a></p>`;
      icsAttachment = {
        filename: "horario.ics",
        content: btoa(unescape(encodeURIComponent(icsContent))),
      };
    }

    // 5. Traer el correo de notificación configurado
    const { data: settings } = await supabase
      .from("admin_settings")
      .select("notify_email")
      .eq("id", 1)
      .single();
    const notifyEmail = settings?.notify_email;

    // 6. Construir el HTML del correo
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
        return `<li>${r.name} — ${r.email} (${(r.slots || []).length} bloques marcados)${notesPart}</li>`;
      })
      .join("");

    const html = `
      <div style="font-family:Arial,sans-serif;color:#1E2A44;max-width:600px;margin:0 auto;">
        <h2>Asunto cerrado: ${topic.name}</h2>
        <p>Se registraron <strong>${total}</strong> respuestas de disponibilidad.</p>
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
        <h3>Participantes (${total})</h3>
        <ul>${respondentsHtml || "<li>Sin respuestas</li>"}</ul>
        <p style="color:#7C8898;font-size:12px;margin-top:24px;">Enviado automáticamente por Agéndate al cerrar el asunto.</p>
      </div>
    `;

    // 7. Enviar el correo vía Resend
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
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(emailPayload),
      });
      if (!emailRes.ok) {
        const errText = await emailRes.text();
        console.error("Error enviando correo con Resend:", errText);
      }
    }

    return new Response(
      JSON.stringify({ ok: true, topic, total, recommendations: top5 }),
      { headers: { ...corsHeaders(), "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: corsHeaders(),
    });
  }
});
