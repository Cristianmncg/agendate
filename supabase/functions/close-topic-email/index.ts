import { mailFrame, primary, secondary, highlight } from "../_shared/mail.mjs";
// =========================================================
// Edge Function: close-topic-email
// Se llama cuando el admin cierra un asunto. Calcula los
// mejores horarios (ajustados por país/zona horaria y por la
// duración configurada del asunto) y envía un correo con el
// resumen al admin. Opcionalmente, si se pasa "notify_emails",
// también envía el horario final a esas personas.
//
// Body esperado:
// {
//   topic_id: string,
//   notify_emails?: string[],
//   selected_day?: string,        // "D","L","M","X","J","V","S"
//   selected_hour_start?: number  // índice de hora (0 = primer bloque, START_HOUR)
// }
//
// Si no se envían selected_day/selected_hour_start, se usa el
// horario mejor calculado automáticamente (comportamiento
// anterior), excluyendo ventanas que no le sirvan a algún
// invitado marcado como obligatorio.
//
// Actualización: si el asunto tiene una descripción (topics.description),
// se incluye tanto en el correo del admin como en el correo final que
// reciben los participantes notificados.
//
// Variables de entorno necesarias (supabase secrets set):
//   RESEND_API_KEY   -> tu API key de https://resend.com
//   NOTIFY_FROM       -> remitente, ej: "Gestiona con Cristian <onboarding@resend.dev>"
// =========================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const DAYS = [
  { key: "L", label: "Lunes" },
  { key: "M", label: "Martes" },
  { key: "X", label: "Miércoles" },
  { key: "J", label: "Jueves" },
  { key: "V", label: "Viernes" },
  { key: "S", label: "Sábado" },
  { key: "D", label: "Domingo" },
];

const START_HOUR = 6;
const END_HOUR = 23; // el último bloque es 22h-23h

const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => `${START_HOUR + i}h - ${START_HOUR + i + 1}h`);

// Desfases UTC aproximados (sin ajuste de horario de verano/DST).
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

// Domingo=0 ... Sábado=6, igual que Date.prototype.getDay()
const DOW_MAP: Record<string, number> = { D: 0, L: 1, M: 2, X: 3, J: 4, V: 5, S: 6 };

// IMPORTANTE (corrección de zona horaria): dayKey/hourIdx representan una
// hora local en la ZONA DEL PAÍS BASE del asunto (topic.base_country), no
// la hora del servidor donde corre esta Edge Function (que normalmente
// corre en UTC). Antes se armaba la fecha con `new Date(...).setHours(...)`,
// que usa la zona horaria del servidor — por eso el evento de calendario
// salía corrido (ej. si el país base es UTC-5, el evento aparecía 5 horas
// más tarde de lo debido). Ahora se construye el instante UTC explícitamente
// a partir del offset del país base, para que el resultado sea correcto sin
// importar en qué zona horaria corra el servidor.
function nextWeekdayOccurrenceUTC(dayKey: string, hourIdx: number, offsetHours: number) {
  const targetDow = DOW_MAP[dayKey];
  const localHour = START_HOUR + hourIdx;
  const nowUTCms = Date.now();
  // "Hoy" en el calendario del país base (no el del servidor)
  const localNow = new Date(nowUTCms + offsetHours * 60 * 60 * 1000);
  let y = localNow.getUTCFullYear();
  let m = localNow.getUTCMonth();
  let d = localNow.getUTCDate();
  let guard = 0;
  while (guard < 14) {
    const dow = new Date(Date.UTC(y, m, d)).getUTCDay();
    const candidateUTCms = Date.UTC(y, m, d, localHour - offsetHours, 0, 0);
    if (dow === targetDow && candidateUTCms >= nowUTCms) {
      return new Date(candidateUTCms);
    }
    const next = new Date(Date.UTC(y, m, d));
    next.setUTCDate(next.getUTCDate() + 1);
    y = next.getUTCFullYear();
    m = next.getUTCMonth();
    d = next.getUTCDate();
    guard++;
  }
  return new Date(Date.UTC(y, m, d, localHour - offsetHours, 0, 0));
}

function specificDateUTC(specificDate: string, hourIdx: number, offsetHours: number) {
  const [y, m, d] = specificDate.split("-").map(Number);
  const localHour = START_HOUR + hourIdx;
  return new Date(Date.UTC(y, m - 1, d, localHour - offsetHours, 0, 0));
}

// Calcula el inicio real de la reunión según el modo del asunto:
// - 'specific_date': la fecha calendario exacta guardada en el asunto
// - 'weekly' (default): la próxima ocurrencia futura de ese día de la semana
// En ambos casos, respetando la hora local del país base del asunto.
function meetingStart(topic: any, dayKey: string, hourIdx: number) {
  const offsetHours = countryOffset(topic.base_country);
  if (topic.mode === "specific_date" && topic.specific_date) {
    return specificDateUTC(topic.specific_date, hourIdx, offsetHours);
  }
  return nextWeekdayOccurrenceUTC(dayKey, hourIdx, offsetHours);
}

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

// Escapa HTML básico para insertar de forma segura texto libre (descripción) en el correo
function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders() });
  }

  try {
    let { topic_id, notify_emails, selected_day, selected_hour_start, booking, starts, expected, room } = await req.json();
    if (!topic_id && !booking) {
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

    const fail=(error:string)=>Response.json({error},{status:400,headers: corsHeaders()});
    room=String(room||"").trim()||null;
    if(room && (!/^https:\/\/[^\s<>"]+$/i.test(room)||room.length>2048||!URL.canParse(room)))return fail("Usa un enlace HTTPS válido.");
    const join=room?'<p><a style="'+primary+'" href="'+escapeHtml(room)+'">Entrar a la reunión</a></p>':"";
    const stamp=(date:Date,offset:number)=>new Date(date.getTime()+offset*3600000).toLocaleString("es-CO",{timeZone:"UTC",dateStyle:"full",timeStyle:"short"})+" (UTC"+(offset>=0?"+":"")+offset+")";
    const exact=starts?new Date(starts):null;
    if(exact&&!(exact.getTime()>Date.now()))return fail("Elige una fecha y hora futuras.");
    if(booking){
      if(!exact||!expected)return fail("Falta la hora de la reserva.");
      const {data:info,error}=await supabase.rpc("finalize_meeting",{t:null,b:booking,expected,at_time:starts,link:room,emails:[],weekday:null,hour_index:null});
      if(error)return fail(error.message);
      const sent=!!resendKey&&await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+resendKey,"Content-Type":"application/json"},body:JSON.stringify({
        from:fromAddress,to:[info.email],subject:"Reserva confirmada · "+info.title,
        html:mailFrame("Reserva confirmada",'<h2 style="margin:0 0 14px;font:700 26px/1.18 Arial,sans-serif;letter-spacing:-0.7px;color:#1c1a18">'+escapeHtml(info.title)+'</h2><p style="'+highlight+'">Tu reunión quedó confirmada para el '+stamp(exact,-5)+' · Colombia · '+info.minutes+' min</p>'+join+'<a href="https://gestiona.cristianmncg.tech/?view=member&tab=reservas">Ver mis reservas</a>')
      })}).then(r=>r.ok).catch(()=>false);
      return Response.json({ok:true,sent:Number(sent)},{headers:corsHeaders()});
    }
    // 1. Leer el asunto ANTES de tocar nada. Esto permite detectar si esta
    // llamada es un cierre por primera vez o una REPROGRAMACIÓN (el asunto
    // ya estaba cerrado antes, con un horario ganador guardado).
    const { data: existingTopic, error: fetchErr } = await supabase
      .from("topics")
      .select("*")
      .eq("id", topic_id)
      .single();
    if (fetchErr) throw fetchErr;

    const topic = existingTopic;

    const baseOffset = countryOffset(topic.base_country);
    if(exact){
      const local=new Date(exact.getTime()+baseOffset*3600000);
      selected_day="DLMXJVS"[local.getUTCDay()];
      selected_hour_start=local.getUTCHours()-START_HOUR;
    }
    const durationHours = Math.max(1, Number(topic.duration_hours) || 1);
    const maxStartIdx = HOURS.length - durationHours; // último índice de inicio válido para que la ventana quepa

    // 2. Traer respuestas del asunto
    const { data: responses, error: respErr } = await supabase.from("responses").select("*").eq("topic_id", topic_id);
    if (respErr) throw respErr;
    const total = responses?.length || 0;

    // 3. Traer invitados obligatorios
    const { data: invitees, error: inviteError } = await supabase.from("invitees").select("email, name, is_required").eq("topic_id", topic_id);
    if(inviteError)throw inviteError;
    const requiredInvitees = (invitees || []).filter((i: any) => i.is_required);

    // 4. Ajustar cada respuesta a la zona horaria base del asunto
    const respByEmail: Record<string, any> = {};
    (responses || []).forEach((r: any) => {
      const respOffset = countryOffset(r.country || topic.base_country);
      const diff = respOffset - baseOffset;
      const shifted = new Set<string>();
      (r.slots || []).forEach((s: string) => {
        const [day, idxStr] = s.split("_");
        const localHour = START_HOUR + Number(idxStr);
        const baseHour = localHour - diff;
        if (baseHour >= START_HOUR && baseHour <= END_HOUR - 1) {
          shifted.add(`${day}_${baseHour - START_HOUR}`);
        }
      });
      r._shifted = shifted;
      respByEmail[r.email.trim().toLowerCase()] = r;
    });

    // 5. Evaluar cada posible ventana de `durationHours` horas consecutivas
    function windowAvailableFor(shifted: Set<string>, day: string, startIdx: number) {
      for (let i = 0; i < durationHours; i++) {
        if (!shifted.has(`${day}_${startIdx + i}`)) return false;
      }
      return true;
    }

    type Ranked = { day: string; hourIdx: number; count: number; pct: number; blockedBy: string[]; missingRequired: string[] };
    const ranked: Ranked[] = [];
    DAYS.forEach((d) => {
      for (let startIdx = 0; startIdx <= maxStartIdx; startIdx++) {
        let count = 0;
        (responses || []).forEach((r: any) => {
          if (windowAvailableFor(r._shifted, d.key, startIdx)) count++;
        });
        const blockedBy: string[] = [];
        const missingRequired: string[] = [];
        requiredInvitees.forEach((inv: any) => {
          const key = String(inv.email).trim().toLowerCase();
          const r = respByEmail[key];
          if (!r) {
            missingRequired.push(inv.name || inv.email);
          } else if (!windowAvailableFor(r._shifted, d.key, startIdx)) {
            blockedBy.push(inv.name || inv.email);
          }
        });
        ranked.push({ day: d.key, hourIdx: startIdx, count, pct: total > 0 ? count / total : 0, blockedBy, missingRequired });
      }
    });

    const validRanked = ranked.filter((r) => r.blockedBy.length === 0);
    const sortedValid = [...validRanked].sort((a, b) => b.count - a.count);
    const top5 = sortedValid.slice(0, 5).filter((r) => r.count > 0);

    // 6. Determinar el horario ganador: selección manual (si se envió) o el mejor automático
    let winner: Ranked | null = null;
    let manualSelection = false;
    if (selected_day && Number.isInteger(selected_hour_start)) {
      manualSelection = true;
      winner =
        ranked.find((r) => r.day === selected_day && r.hourIdx === selected_hour_start) || {
          day: selected_day,
          hourIdx: selected_hour_start,
          count: 0,
          pct: 0,
          blockedBy: [],
          missingRequired: [],
        };
    } else if (top5.length > 0) {
      winner = top5[0];
    }

    let calendarLinkHtml = "";
    let icsAttachment: any = null;
    let winnerTitle = "";
    let winnerStart: Date | null = null;
    let winnerEnd: Date | null = null;
    const allEmails = Array.from(new Set((responses || []).map((r: any) => r.email)));

    if (winner) {
      const dayLabel = DAYS.find((d) => d.key === winner!.day)?.label;
      winnerTitle = `${topic.name} (${dayLabel} · ${HOURS[winner.hourIdx]}${durationHours > 1 ? ` · ${durationHours}h` : ""})`;
      const start = exact || meetingStart(topic, winner.day, winner.hourIdx);
      if(!(start.getTime()>Date.now()))return fail("Selecciona una fecha futura.");
      winnerTitle=topic.name;
      const end = new Date(start.getTime() + durationHours * 60 * 60 * 1000);
      winnerStart = start;
      winnerEnd = end;
      const gcalUrl = buildGoogleCalendarUrl(winnerTitle, start, end, allEmails);
      const icsContent = buildICS(winnerTitle, start, end);
      calendarLinkHtml = `<p><a href="${gcalUrl}" style="${secondary}">Agregar a Google Calendar</a></p>`;
      icsAttachment = { filename: "horario.ics", content: btoa(unescape(encodeURIComponent(icsContent))) };
    }

    // Es una REPROGRAMACIÓN si el asunto ya estaba cerrado antes y el
    // horario ganador de esta vez es distinto al que ya tenía guardado
    // (esto pasa cuando el admin reabre un asunto ya cerrado, llegan
    // respuestas nuevas o cambia la selección manual, y vuelve a cerrarlo).
    if(!winnerStart||!winnerEnd||!winner)return fail("Elige una hora.");
    const isReschedule=!!topic.meeting_start && Date.parse(topic.meeting_start)!==winnerStart.getTime();
    const previousWinnerLabel=topic.meeting_start?stamp(new Date(topic.meeting_start),baseOffset):null;
    const agreed=stamp(winnerStart,baseOffset)+" · "+durationHours+" h";
    const allowed=new Set([...(responses||[]),...(invitees||[])].map(r=>r.email.trim().toLowerCase()));
    notify_emails=[...new Set((notify_emails||[]).map((e:string)=>e.trim().toLowerCase()))];
    if(notify_emails.some((e:string)=>!allowed.has(e)))return fail("Revisa la lista de participantes.");
    const {data:updatedTopic,error:updateErr}=await supabase.rpc("finalize_meeting",{
      t:topic_id,b:null,expected:expected===undefined?topic.meeting_start:expected,at_time:winnerStart.toISOString(),link:room,emails:notify_emails,
      weekday:winner.day,hour_index:winner.hourIdx
    });
    if(updateErr)return fail(updateErr.message);
    let sent=0,reportSent=false;
    // 7. Traer el correo de notificación configurado
    const { data: settings } = await supabase.from("admin_settings").select("notify_email").eq("id", 1).single();
    const notifyEmail = settings?.notify_email;

    // 8. Construir el HTML del correo para el admin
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
        const notesPart = r.notes ? ` — <em>"${escapeHtml(r.notes)}"</em>` : "";
        const phonePart = r.phone ? ` · tel: ${escapeHtml(r.phone)}` : "";
        return `<li>${escapeHtml(r.name)} — ${escapeHtml(r.email)}${phonePart} (${(r.slots || []).length} bloques marcados)${notesPart}</li>`;
      })
      .join("");

    const outOfRangeNote = "";

    const winnerWarningHtml =
      winner && (winner.blockedBy.length > 0 || winner.missingRequired.length > 0)
        ? `<p style="color:#B0524F;font-size:13px;">
            ${winner.blockedBy.length > 0 ? `⚠️ Este horario NO le sirve a: ${winner.blockedBy.join(", ")} (invitado(s) obligatorio(s)).` : ""}
            ${winner.missingRequired.length > 0 ? `<br/>ℹ️ Todavía no responden estos invitados obligatorios: ${winner.missingRequired.join(", ")}.` : ""}
          </p>`
        : "";

    const selectionNoteHtml = manualSelection
      ? `<p style="color:#504940;font-size:13px;">El horario final fue elegido manualmente por el organizador (no necesariamente coincide con la mejor recomendación automática).</p>`
      : "";

    const rescheduleNoteHtml =
      isReschedule && previousWinnerLabel
        ? `<p style="background:#FBF1E4;border-radius:8px;padding:10px 14px;color:#863500;font-size:13.5px;">🔁 Este asunto fue <strong>reprogramado</strong>. Horario anterior: ${previousWinnerLabel}. Nuevo horario: ${agreed}.</p>`
        : "";

    // Descripción del asunto (opcional): se muestra tanto en el correo del
    // admin como, más abajo, en el correo final de los participantes.
    const descriptionHtml = topic.description
      ? `<p style="background:#f8f5ee;border-radius:8px;padding:10px 14px;color:#504940;font-size:13.5px;white-space:pre-wrap;">${escapeHtml(topic.description)}</p>`
      : "";

    const html = `
      <div style="font-family:Arial,sans-serif;color:#24221f;max-width:600px;margin:0 auto;">
        <h2 style="margin:0 0 14px;font:700 26px/1.18 Arial,sans-serif;letter-spacing:-0.7px;color:#1c1a18">${isReschedule ? "Asunto reprogramado" : "Asunto cerrado"}: ${escapeHtml(topic.name)}</h2>
        ${rescheduleNoteHtml}
        ${descriptionHtml}
        <p>Se registraron <strong>${total}</strong> respuestas de disponibilidad. Zona horaria base: ${topic.base_country} (UTC${baseOffset >= 0 ? "+" : ""}${baseOffset}).${durationHours > 1 ? ` Duración por bloque: ${durationHours} horas.` : ""}</p>
        ${selectionNoteHtml}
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
        <h3>Horario definitivo</h3><p>${agreed}</p>${join}
        ${winnerWarningHtml}
        ${calendarLinkHtml}
        ${outOfRangeNote}
        <h3>Participantes (${total})</h3>
        <ul>${respondentsHtml || "<li>Sin respuestas</li>"}</ul>

      </div>
    `;

    // 9. Enviar el correo al admin vía Resend
    if (resendKey && notifyEmail) {
      const emailPayload: any = {
        from: fromAddress,
        to: [notifyEmail],
        subject: `Gestiona con Cristian — ${isReschedule ? "Asunto reprogramado" : "Reporte de cierre"}: ${topic.name}`,
        html: mailFrame(isReschedule?"Cambio de horario":"Horario definitivo",html),
      };
      if (icsAttachment) emailPayload.attachments = [icsAttachment];

      const emailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(emailPayload),
      }).catch(()=>null);
      reportSent=!!emailRes?.ok;
      if (emailRes&&!emailRes.ok) {
        console.error("Error enviando correo con Resend:", await emailRes.text());
      }
    }

    // 10. Si el admin eligió notificar a participantes específicos, enviarles el horario final
    if (resendKey && Array.isArray(notify_emails) && notify_emails.length > 0 && winner && winnerStart && winnerEnd) {
      const dayLabel = DAYS.find((d) => d.key === winner!.day)?.label;
      const participantHtml = `
        <div style="font-family:Arial,sans-serif;color:#24221f;max-width:520px;margin:0 auto;">
          <h2 style="margin:0 0 14px;font:700 26px/1.18 Arial,sans-serif;letter-spacing:-0.7px;color:#1c1a18">${isReschedule ? "Horario reprogramado" : "Horario definitivo"}: ${escapeHtml(topic.name)}</h2>
          ${descriptionHtml}
          ${
            isReschedule && previousWinnerLabel
              ? `<p style="background:#FBF1E4;border-radius:8px;padding:10px 14px;color:#863500;font-size:13.5px;">🔁 El horario cambió. Antes era <strong>${previousWinnerLabel}</strong>, ahora es:</p>`
              : `<p>Después de recopilar la disponibilidad de todos, quedamos en:</p>`
          }
          <p style="${highlight}"><strong>${agreed}</strong></p>${join}<p><a href="https://gestiona.cristianmncg.tech/?result=${topic_id}">Ver cuenta regresiva</a></p>
          <p><a href="${buildGoogleCalendarUrl(winnerTitle, winnerStart, winnerEnd)}" style="${secondary}">Agregar a mi Google Calendar</a></p>

        </div>
      `;
      const icsContentParticipant = buildICS(winnerTitle, winnerStart, winnerEnd);
      const participantAttachment = { filename: "horario.ics", content: btoa(unescape(encodeURIComponent(icsContentParticipant))) };

      for (const to of notify_emails) {
        try {
          await new Promise(resolve=>setTimeout(resolve,550));
          const delivery=await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              from: fromAddress,
              to: [to],
              subject: isReschedule ? `Horario reprogramado — ${topic.name}` : `Horario definitivo — ${topic.name}`,
              html: mailFrame(isReschedule?"Cambio de horario":"Horario definitivo",participantHtml),
              attachments: [participantAttachment],
            }),
          });
          if(delivery.ok)sent++;
        } catch (e) {
          console.error("No se pudo notificar a", to, e);
        }
      }
    }

    return new Response(
      JSON.stringify({ ok: true, sent, reportSent, topic: updatedTopic, total, recommendations: top5, winner, manualSelection, isReschedule, previousWinnerLabel }),
      { headers: { ...corsHeaders(), "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders() });
  }
});
