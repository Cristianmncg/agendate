import {EventStamp} from "./Editorial";
import {analytics} from "./Privacy";
import {Toast} from "./Alerts";
import {createPortal} from "react-dom";
import {Signature,Timing,ParticipationFields} from "./EventIdentity";
import {credits,phase} from "../supabase/functions/_shared/credit.mjs";
import {Receipt} from "./Office";
import {Missing} from "./Explore";
import {Countdown,MeetingFields,Room,useRoom,wall,instant,pretty} from "./Meeting";
import {Share,TopicList,DayPicker,Summary} from "./Sharing";
import {PageIntro} from "./PageIntro";
import StartingPoint from "./StartingPoint";
import {Platform,platformAdmin,platformPublic,Footer,Waiting,Security,useBrand} from "./Platform";
import {Account} from "./Studio";
import {RSVP,ReminderPanel} from "./Attendance";
import {BrandHome,Library,Studio,publicPages,studioPages} from "./Studio";
import {Metrics} from "./Metrics";
import {Navigation,resolvePanel,teamRoles,useNavigation} from "./Navigation";
import { useState, useEffect, useCallback, useMemo, useRef, Fragment } from "react";
import {
  PenLine,
  BarChart3,
  Plus,
  Trash2,
  Search,
  X,
  Check,
  ChevronDown,
  Calendar,
  Users,
  Sparkles,
  AlertCircle,
  Lock,
  LogOut,
  Download,
  Mail,
  Send,
  MessageSquare,
  Radio,
  UserPlus,
  BellRing,
  CalendarPlus,
  Copy,
  RotateCcw,
  Eraser,
  FileSpreadsheet,
  ClipboardList,
  ShieldCheck,
  ArrowLeft,
  Star,
  Wand2,
  Facebook,
  Home,
  QrCode,
  TrendingUp,
  Instagram,
  Youtube,
  Twitter,
  Music2,
  Globe,
  Link2,
} from "lucide-react";



import { supabase, FUNCTIONS_URL, SUPABASE_ANON_KEY } from "./lib/supabaseClient";

/* ---------------------------------------------------------------
   Gestiona con Cristian — coordinador de disponibilidad para reuniones
----------------------------------------------------------------*/

const COLORS = {
  ink: "#201f1d",
  inkSoft: "#494844",
  slate: "#66635e",
  moss: "#2F7D64",
  mossLight: "#4EA085",
  ochre: "#ac510e",
  alert: "#B0524F",
  glassBg: "#ffffff",
  glassBgStrong: "rgba(255,255,255,0.85)",
  glassBorder: "#e4dfd7",
  glassInput: "#fffefa",
};

// Domingo agregado al final (misma clave "D" usada en el backend)
const DAYS = [
  { key: "L", label: "Lunes", short: "Lun" },
  { key: "M", label: "Martes", short: "Mar" },
  { key: "X", label: "Miércoles", short: "Mié" },
  { key: "J", label: "Jueves", short: "Jue" },
  { key: "V", label: "Viernes", short: "Vie" },
  { key: "S", label: "Sábado", short: "Sáb" },
  { key: "D", label: "Domingo", short: "Dom" },
];

// Domingo=0 ... Sábado=6, igual que Date.prototype.getDay()
const DOW_KEY_BY_INDEX = ["D", "L", "M", "X", "J", "V", "S"];

const START_HOUR = 6;
const END_HOUR = 23; // el último bloque es 22h-23h

const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => `${START_HOUR + i}h - ${START_HOUR + i + 1}h`);

const slotKey = (day, hourIdx) => `${day}_${hourIdx}`;

// Día de la semana (clave "D".."S") que corresponde a una fecha 'YYYY-MM-DD'
function dayKeyForDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T00:00:00`);
  return DOW_KEY_BY_INDEX[d.getDay()];
}

// Días efectivos a mostrar en la grilla según el modo del asunto:
// en modo "fecha específica" solo se habilita/ilumina el día que
// corresponde a esa fecha; en modo semanal se muestran todos.
function effectiveDays(topic) {
  if (topic?.mode === "specific_date" && topic?.specific_date) {
    const key = dayKeyForDate(topic.specific_date);
    return DAYS.filter((d) => d.key === key);
  }
  return DAYS;
}

const COUNTRIES = [
  //--- América ---
  { code: "CO", label: "Colombia", offset: -5, dial: "+57" },
  { code: "MX", label: "México (Centro)", offset: -6, dial: "+52" },
  { code: "MX_NO", label: "México (Noroeste: Tijuana, Mexicali)", offset: -8, dial: "+52" },
  { code: "MX_SE", label: "México (Sureste: Cancún, Quintana Roo)", offset: -5, dial: "+52" },
  { code: "GT", label: "Guatemala", offset: -6, dial: "+502" },
  { code: "BZ", label: "Belice", offset: -6, dial: "+501" },
  { code: "SV", label: "El Salvador", offset: -6, dial: "+503" },
  { code: "HN", label: "Honduras", offset: -6, dial: "+504" },
  { code: "NI", label: "Nicaragua", offset: -6, dial: "+505" },
  { code: "CR", label: "Costa Rica", offset: -6, dial: "+506" },
  { code: "PA", label: "Panamá", offset: -5, dial: "+507" },
  { code: "CU", label: "Cuba", offset: -5, dial: "+53" },
  { code: "JM", label: "Jamaica", offset: -5, dial: "+1876" },
  { code: "HT", label: "Haití", offset: -5, dial: "+509" },
  { code: "DO", label: "República Dominicana", offset: -4, dial: "+1809" },
  { code: "PR", label: "Puerto Rico", offset: -4, dial: "+1787" },
  { code: "BS", label: "Bahamas", offset: -5, dial: "+1242" },
  { code: "TT", label: "Trinidad y Tobago", offset: -4, dial: "+1868" },
  { code: "VE", label: "Venezuela", offset: -4, dial: "+58" },
  { code: "GY", label: "Guyana", offset: -4, dial: "+592" },
  { code: "SR", label: "Surinam", offset: -3, dial: "+597" },
  { code: "EC", label: "Ecuador", offset: -5, dial: "+593" },
  { code: "PE", label: "Perú", offset: -5, dial: "+51" },
  { code: "BO", label: "Bolivia", offset: -4, dial: "+591" },
  { code: "PY", label: "Paraguay", offset: -4, dial: "+595" },
  { code: "CL", label: "Chile", offset: -4, dial: "+56" },
  { code: "AR", label: "Argentina", offset: -3, dial: "+54" },
  { code: "UY", label: "Uruguay", offset: -3, dial: "+598" },
  { code: "BR", label: "Brasil (Brasília)", offset: -3, dial: "+55" },
  { code: "CA_E", label: "Canadá (Este: Toronto)", offset: -5, dial: "+1" },
  { code: "CA_P", label: "Canadá (Pacífico: Vancouver)", offset: -8, dial: "+1" },
  { code: "US_E", label: "Estados Unidos (Este)", offset: -5, dial: "+1" },
  { code: "US_C", label: "Estados Unidos (Centro)", offset: -6, dial: "+1" },
  { code: "US_M", label: "Estados Unidos (Montaña)", offset: -7, dial: "+1" },
  { code: "US_P", label: "Estados Unidos (Pacífico)", offset: -8, dial: "+1" },
  { code: "US_AK", label: "Estados Unidos (Alaska)", offset: -9, dial: "+1" },
  { code: "US_HI", label: "Estados Unidos (Hawái)", offset: -10, dial: "+1" },
  // --- Europa ---
  { code: "GB", label: "Reino Unido", offset: 0, dial: "+44" },
  { code: "PT", label: "Portugal", offset: 0, dial: "+351" },
  { code: "IE", label: "Irlanda", offset: 0, dial: "+353" },
  { code: "ES", label: "España (peninsular)", offset: 1, dial: "+34" },
  { code: "FR", label: "Francia", offset: 1, dial: "+33" },
  { code: "DE", label: "Alemania", offset: 1, dial: "+49" },
  { code: "IT", label: "Italia", offset: 1, dial: "+39" },
  { code: "NL", label: "Países Bajos", offset: 1, dial: "+31" },
  { code: "BE", label: "Bélgica", offset: 1, dial: "+32" },
  { code: "CH", label: "Suiza", offset: 1, dial: "+41" },
  { code: "AT", label: "Austria", offset: 1, dial: "+43" },
  { code: "SE", label: "Suecia", offset: 1, dial: "+46" },
  { code: "NO", label: "Noruega", offset: 1, dial: "+47" },
  { code: "DK", label: "Dinamarca", offset: 1, dial: "+45" },
  { code: "PL", label: "Polonia", offset: 1, dial: "+48" },
  { code: "CZ", label: "República Checa", offset: 1, dial: "+420" },
  { code: "GR", label: "Grecia", offset: 2, dial: "+30" },
  { code: "RO", label: "Rumania", offset: 2, dial: "+40" },
  { code: "FI", label: "Finlandia", offset: 2, dial: "+358" },
  { code: "UA", label: "Ucrania", offset: 2, dial: "+380" },
  { code: "RU", label: "Rusia (Moscú)", offset: 3, dial: "+7" },
  { code: "TR", label: "Turquía", offset: 3, dial: "+90" },
  // --- África y Medio Oriente ---
  { code: "MA", label: "Marruecos", offset: 1, dial: "+212" },
  { code: "EG", label: "Egipto", offset: 2, dial: "+20" },
  { code: "ZA", label: "Sudáfrica", offset: 2, dial: "+27" },
  { code: "NG", label: "Nigeria", offset: 1, dial: "+234" },
  { code: "KE", label: "Kenia", offset: 3, dial: "+254" },
  { code: "IL", label: "Israel", offset: 2, dial: "+972" },
  { code: "SA", label: "Arabia Saudita", offset: 3, dial: "+966" },
  { code: "AE", label: "Emiratos Árabes Unidos", offset: 4, dial: "+971" },
  // --- Asia y Oceanía ---
  { code: "IN", label: "India", offset: 6, dial: "+91" },
  { code: "CN", label: "China", offset: 8, dial: "+86" },
  { code: "JP", label: "Japón", offset: 9, dial: "+81" },
  { code: "KR", label: "Corea del Sur", offset: 9, dial: "+82" },
  { code: "PH", label: "Filipinas", offset: 8, dial: "+63" },
  { code: "ID", label: "Indonesia (Yakarta)", offset: 7, dial: "+62" },
  { code: "VN", label: "Vietnam", offset: 7, dial: "+84" },
  { code: "TH", label: "Tailandia", offset: 7, dial: "+66" },
  { code: "MY", label: "Malasia", offset: 8, dial: "+60" },
  { code: "SG", label: "Singapur", offset: 8, dial: "+65" },
  { code: "AU_E", label: "Australia (Sídney)", offset: 10, dial: "+61" },
  { code: "AU_W", label: "Australia (Perth)", offset: 8, dial: "+61" },
  { code: "NZ", label: "Nueva Zelanda", offset: 12, dial: "+64" },
];
const countryOffset = (code) => COUNTRIES.find((c) => c.code === code)?.offset ?? -5;
const countryLabel = (code) => COUNTRIES.find((c) => c.code === code)?.label ?? code ?? "Colombia";
const countryDial = (code) => COUNTRIES.find((c) => c.code === code)?.dial ?? "+57";
// Lista de prefijos únicos (algunos países comparten el mismo, ej. +1) para el selector del teléfono
const DIAL_OPTIONS = Array.from(
  new Map(COUNTRIES.map((c) => [c.dial, { value: c.dial, label: `${c.dial} · ${c.label}` }])).values()
);

// Mapeo de zonas horarias IANA (las que reporta el navegador) a los códigos
// de país de COUNTRIES. Solo se usa para SUGERIR el país inicial de quien
// diligencia el formulario; la persona siempre puede cambiarlo a mano.
// No es exhaustivo (cubre las zonas más comunes), y si no encuentra
// coincidencia simplemente no sugiere nada y se queda con el valor por
// defecto (el país base del asunto).
const TZ_TO_COUNTRY = {
  "America/Bogota": "CO",
  "America/Mexico_City": "MX",
  "America/Tijuana": "MX_NO",
  "America/Hermosillo": "MX_NO",
  "America/Cancun": "MX_SE",
  "America/Guatemala": "GT",
  "America/Belize": "BZ",
  "America/El_Salvador": "SV",
  "America/Tegucigalpa": "HN",
  "America/Managua": "NI",
  "America/Costa_Rica": "CR",
  "America/Panama": "PA",
  "America/Havana": "CU",
  "America/Jamaica": "JM",
  "America/Port-au-Prince": "HT",
  "America/Santo_Domingo": "DO",
  "America/Puerto_Rico": "PR",
  "America/Nassau": "BS",
  "America/Port_of_Spain": "TT",
  "America/Caracas": "VE",
  "America/Guyana": "GY",
  "America/Paramaribo": "SR",
  "America/Guayaquil": "EC",
  "America/Lima": "PE",
  "America/La_Paz": "BO",
  "America/Asuncion": "PY",
  "America/Santiago": "CL",
  "America/Argentina/Buenos_Aires": "AR",
  "America/Montevideo": "UY",
  "America/Sao_Paulo": "BR",
  "America/Toronto": "CA_E",
  "America/Vancouver": "CA_P",
  "America/New_York": "US_E",
  "America/Chicago": "US_C",
  "America/Denver": "US_M",
  "America/Los_Angeles": "US_P",
  "America/Anchorage": "US_AK",
  "Pacific/Honolulu": "US_HI",
  "Europe/London": "GB",
  "Europe/Lisbon": "PT",
  "Europe/Dublin": "IE",
  "Europe/Madrid": "ES",
  "Europe/Paris": "FR",
  "Europe/Berlin": "DE",
  "Europe/Rome": "IT",
  "Europe/Amsterdam": "NL",
  "Europe/Brussels": "BE",
  "Europe/Zurich": "CH",
  "Europe/Vienna": "AT",
  "Europe/Stockholm": "SE",
  "Europe/Oslo": "NO",
  "Europe/Copenhagen": "DK",
  "Europe/Warsaw": "PL",
  "Europe/Prague": "CZ",
  "Europe/Athens": "GR",
  "Europe/Bucharest": "RO",
  "Europe/Helsinki": "FI",
  "Europe/Kyiv": "UA",
  "Europe/Moscow": "RU",
  "Europe/Istanbul": "TR",
  "Africa/Casablanca": "MA",
  "Africa/Cairo": "EG",
  "Africa/Johannesburg": "ZA",
  "Africa/Lagos": "NG",
  "Africa/Nairobi": "KE",
  "Asia/Jerusalem": "IL",
  "Asia/Riyadh": "SA",
  "Asia/Dubai": "AE",
  "Asia/Kolkata": "IN",
  "Asia/Shanghai": "CN",
  "Asia/Tokyo": "JP",
  "Asia/Seoul": "KR",
  "Asia/Manila": "PH",
  "Asia/Jakarta": "ID",
  "Asia/Ho_Chi_Minh": "VN",
  "Asia/Bangkok": "TH",
  "Asia/Kuala_Lumpur": "MY",
  "Asia/Singapore": "SG",
  "Australia/Sydney": "AU_E",
  "Australia/Perth": "AU_W",
  "Pacific/Auckland": "NZ",
};

function guessCountryFromBrowser() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return TZ_TO_COUNTRY[tz] || null;
  } catch {
    return null;
  }
}

const FONT_IMPORT = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
`;

const TERMS_TEXT = `Última actualización: 2026.

Esta plantilla es una guía general y no constituye asesoría legal certificada. Quien organiza cada asunto en Gestiona con Cristian es responsable de adaptarla a su caso concreto y, si va a recolectar datos de muchas personas, se recomienda que la revise un abogado.

1. Responsable del tratamiento: consulta la identidad y los canales del responsable de Gestiona con Cristian en la política completa. Si participa un organizador externo, revisa su identificación y los fines informados en la convocatoria.

2. Datos que se recogen: nombre, correo electrónico y disponibilidad horaria o inscripción, asistencia y código de boleto. Si el evento lo requiere, también documento de identificación. Según el asunto, también pueden pedirse (de forma opcional u obligatoria): teléfono, país, edad y una observación libre.

3. Finalidad: estos datos se usan únicamente para coordinar el horario de la reunión o actividad indicada en el asunto, incluyendo el envío de confirmaciones, recordatorios y el reporte final con el horario escogido.

4. Almacenamiento: los datos se guardan en una base de datos (Supabase) y se procesan mediante servicios de correo (Resend) y de hosting (Vercel), que pueden estar ubicados fuera de Colombia. Consulta los proveedores y canales para ejercer tus derechos en la política de privacidad del sitio.

5. Conservación: los datos se conservan mientras sean necesarios para coordinar la actividad y cumplir las obligaciones aplicables. El organizador puede borrar un asunto o sus respuestas en cualquier momento.

6. Tus derechos (Habeas Data — Ley 1581 de 2012 y Decreto 1377 de 2013 de Colombia): como titular de los datos, tienes derecho a conocer, actualizar, rectificar y solicitar la supresión de tus datos, así como a revocar esta autorización, salvo que exista un deber legal o contractual que impida su eliminación inmediata. Para ejercer estos derechos, contacta directamente al organizador de este asunto (usualmente la persona que te compartió el enlace o el correo de contacto que te haya indicado).

7. No se venden ni se comparten estos datos con terceros distintos de los proveedores técnicos mencionados en el punto 4, y solo para la finalidad descrita.

8. Seguridad: se aplican medidas razonables de seguridad (acceso por roles para el personal autorizado), aunque ningún sistema es 100% infalible.

9. Al marcar la casilla de aceptación, confirmas que leíste esta información y autorizas el tratamiento de tus datos para la finalidad aquí descrita.`;

const DOW_MAP = { L: 1, M: 2, X: 3, J: 4, V: 5, S: 6, D: 0 };

// IMPORTANTE (corrección de zona horaria): el día/hora de un asunto (dayKey,
// hourIdx) siempre representa una hora local en la ZONA DEL PAÍS BASE del
// asunto (topic.base_country), no la hora local de quien esté usando el
// navegador. Antes se armaba la fecha con `new Date(...).setHours(...)`, lo
// cual usa el reloj/zona horaria de la máquina que ejecuta el código (el
// navegador de quien mira el reporte) — por eso el evento de calendario
// podía salir corrido si esa persona está en otra zona horaria distinta a
// la del país base. Ahora se construye el instante UTC explícitamente a
// partir del offset del país base, así el resultado es el mismo sin
// importar en qué zona horaria esté el navegador de quien lo genera.
function nextOccurrenceUTC(dayKey, hourIdx, offsetHours) {
  const targetDow = DOW_MAP[dayKey];
  const localHour = START_HOUR + hourIdx;
  const nowUTCms = Date.now();
  // "Hoy" en el calendario del país base (no el del navegador)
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

function specificDateUTC(specificDate, hourIdx, offsetHours) {
  const [y, m, d] = specificDate.split("-").map(Number);
  const localHour = START_HOUR + hourIdx;
  return new Date(Date.UTC(y, m - 1, d, localHour - offsetHours, 0, 0));
}

// Igual que antes, pero respeta el modo del asunto (fecha específica o
// semanal) y siempre usa el offset del país base del asunto para que la
// hora del evento sea correcta sin importar la zona horaria del navegador.
function meetingOccurrence(topic, dayKey, hourIdx, durationHours = 1) {
  const offsetHours = countryOffset(topic?.base_country || "CO");
  let start;
  if (topic?.mode === "specific_date" && topic?.specific_date) {
    start = specificDateUTC(topic.specific_date, hourIdx, offsetHours);
  } else {
    start = nextOccurrenceUTC(dayKey, hourIdx, offsetHours);
  }
  const end = new Date(start.getTime() + durationHours * 60 * 60 * 1000);
  return { start, end };
}

function fmtICSDate(d) {
  return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

function buildGoogleCalendarUrl(title, start, end, guests = []) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmtICSDate(start)}/${fmtICSDate(end)}`,
    details: "Horario coordinado con Gestiona con Cristian",
  });
  if (guests.length > 0) params.set("add", guests.join(","));
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function downloadICS(title, start, end) {
  const content = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Agendate//ES", "BEGIN:VEVENT",
    `UID:${Date.now()}@agendate`, `DTSTAMP:${fmtICSDate(new Date())}`,
    `DTSTART:${fmtICSDate(start)}`, `DTEND:${fmtICSDate(end)}`, `SUMMARY:${title}`,
    "DESCRIPTION:Horario coordinado con Gestiona con Cristian", "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "horario.ics";
  a.click();
  URL.revokeObjectURL(url);
}

function parseInviteeLines(text, topicId) {
  const lines = text.split(/[\n,;]+/).map((l) => l.trim()).filter(Boolean);
  return lines
    .map((line) => {
      const match = line.match(/^(.*)<(.+@.+)>$/) || line.match(/^(.*?)[\s,]+(\S+@\S+)$/);
      let name = "";
      let email = line;
      if (match) {
        name = match[1].trim();
        email = match[2].trim();
      }
      return { topic_id: topicId, name: name || null, email: email.toLowerCase() };
    })
    .filter((r) => /\S+@\S+\.\S+/.test(r.email));
}

function downloadCSVFile(filename, header, rows) {
  const csv = [header, ...rows].map((row) => row.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Dibuja una tabla sencilla con estilo (encabezado en color, filas
// alternadas) en un documento jsPDF, manejando su propia paginación.
// Devuelve la posición Y final, para que quien la llame siga dibujando
// justo debajo. Usada por el reporte en PDF rediseñado (Fase 5).
function drawSimpleTable(doc, { x, y, width, header, colWidths, rows, mossRGB, stripeRGB, inkRGB }) {
  const rowHeight = 7;
  const headerHeight = 8;
  const pageBottom = 275;

  const drawHeader = (yy) => {
    doc.setFillColor(...mossRGB);
    doc.rect(x, yy - 5, width, headerHeight, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9.5);
    doc.setFont(undefined, "bold");
    let cx = x + 3;
    header.forEach((h, i) => {
      doc.text(String(h), cx, yy);
      cx += colWidths[i];
    });
    doc.setFont(undefined, "normal");
    return yy + headerHeight;
  };

  if (y + headerHeight + rowHeight > pageBottom) {
    doc.addPage();
    y = 20;
  }
  y = drawHeader(y);

  rows.forEach((row, rIdx) => {
    if (y + rowHeight > pageBottom) {
      doc.addPage();
      y = 20;
      y = drawHeader(y);
    }
    if (rIdx % 2 === 1) {
      doc.setFillColor(...stripeRGB);
      doc.rect(x, y - 5, width, rowHeight, "F");
    }
    doc.setTextColor(...inkRGB);
    doc.setFontSize(9);
    let cx = x + 3;
    row.forEach((cell, cIdx) => {
      const cellWidth = colWidths[cIdx] - 4;
      const truncated = doc.splitTextToSize(String(cell ?? ""), cellWidth)[0] || "";
      doc.text(truncated, cx, y);
      cx += colWidths[cIdx];
    });
    y += rowHeight;
  });

  doc.setDrawColor(220, 220, 220);
  doc.line(x, y - 5, x + width, y - 5);

  return y;
}

/* ---------------------------------- toast ---------------------------------- */


/* ---------------------------------- modal ---------------------------------- */

function ModalOverlay({ children, onClose }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(20,26,40,0.4)", backdropFilter: "blur(3px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: 540, width: "100%", maxHeight: "85vh", overflowY: "auto", background: COLORS.glassBgStrong, backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)", borderRadius: 20, border: `1px solid ${COLORS.glassBorder}`, padding: "24px 26px", boxShadow: "0 20px 60px rgba(20,26,40,0.35)" }}>
        {children}
      </div>
    </div>
  );
}

/* =========================================================================
   APP
========================================================================= */

export default function App() {
  // Enlace público de solo lectura (Fase 4, #8): si la URL trae ?result=ID,
  // se muestra únicamente ese resultado, sin login y sin cargar nada más.
  const [resultId] = useState(() => new URLSearchParams(window.location.search).get("result"));

  // Enlace directo a un evento específico: si la URL trae
  // ?view=events&event=ID, se abre directo en la pestaña Eventos (agenda
  // completa) con ese evento ya resaltado. Si no, la app abre en el Home.
  const brand=useBrand();
  const [route, navigate] = useNavigation();
  const {view, focusEventId} = route;

  const [session, setSession] = useState(undefined);
  const [topics, setTopics] = useState([]);
  const [loadingTopics, setLoadingTopics] = useState(true);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const isAdmin = !!session;

  const [access, setAccess] = useState(null);
  const uid = session?.user.id;
  useEffect(() => {
    setAccess(null);
    if (!uid) return;
    let active = true;
    supabase.rpc("workspace_role").then(({data,error}) => {
      if (active) setAccess({uid, role:error ? "error" : data});
    });
    return () => {active=false};
  }, [uid, session?.access_token]);
  const adminRole = access?.uid === uid ? access?.role : null;
  const isViewer = adminRole?.endsWith("viewer");
  const panel = resolvePanel(view,adminRole);
  const adminProps = {adminRole,session, isViewer, showToast};

  const loadTopics = useCallback(async () => {
    setLoadingTopics(true);
    const { data, error } = await supabase.from("topics").select("*").order("created_at", { ascending: true });
    if (!error && data) setTopics(data);
    setLoadingTopics(false);
  }, []);

  useEffect(() => {
    loadTopics();
  }, [loadTopics, isAdmin]);

  const createTopic = useCallback(
    async ({ name, description, base_country, fields_config, mode, specific_date, duration_hours }) => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const { data, error } = await supabase
        .from("topics")
        .insert({
          name: trimmed,
          description: description && description.trim() ? description.trim() : null,
          status: "open",
          base_country,
          fields_config,
          mode: mode || "weekly",
          specific_date: mode === "specific_date" ? specific_date : null,
          duration_hours: duration_hours || 1,
        })
        .select()
        .single();
      if (error) {
        showToast("No se pudo crear el asunto. Intenta de nuevo.", "error");
        return null;
      }
      setTopics((prev) => [...prev, data]);
      return data;
    },
    [showToast]
  );

  const deleteTopic = useCallback(
    async (topic) => {
      const confirmed = window.confirm(`¿Eliminar el asunto "${topic.name}"? Esto borrará también todas las respuestas registradas. Esta acción no se puede deshacer.`);
      if (!confirmed) return;
      const { error } = await supabase.from("topics").delete().eq("id", topic.id);
      if (error) {
        showToast("No se pudo eliminar el asunto.", "error");
        return;
      }
      setTopics((prev) => prev.filter((t) => t.id !== topic.id));
      showToast(`Asunto "${topic.name}" eliminado.`);
    },
    [showToast]
  );

  // Archivar en vez de borrar (Fase 5, #7): oculta el asunto del selector
  // principal y del formulario público, pero conserva todos sus datos —
  // se puede desarchivar cuando quieras.
  const archiveTopic = useCallback(
    async (topic) => {
      const { error } = await supabase.from("topics").update({ archived_at: new Date().toISOString() }).eq("id", topic.id);
      if (error) {
        showToast("No se pudo archivar el asunto.", "error");
        return;
      }
      setTopics((prev) => prev.map((t) => (t.id === topic.id ? { ...t, archived_at: new Date().toISOString() } : t)));
      showToast(`Asunto "${topic.name}" archivado.`);
    },
    [showToast]
  );

  const unarchiveTopic = useCallback(
    async (topic) => {
      const { error } = await supabase.from("topics").update({ archived_at: null }).eq("id", topic.id);
      if (error) {
        showToast("No se pudo desarchivar el asunto.", "error");
        return;
      }
      setTopics((prev) => prev.map((t) => (t.id === topic.id ? { ...t, archived_at: null } : t)));
      showToast(`Asunto "${topic.name}" desarchivado.`);
    },
    [showToast]
  );

  // Duplicar un asunto existente (Fase 5, #4): copia toda su configuración
  // (país, campos, duración, descripción, modo) y también sus invitados,
  // como un asunto nuevo, abierto y sin respuestas.
  const duplicateTopic = useCallback(
    async (topic) => {
      const { data: newTopic, error } = await supabase
        .from("topics")
        .insert({
          name: `${topic.name} (copia)`,
          description: topic.description || null,
          status: "open",
          base_country: topic.base_country,
          fields_config: topic.fields_config,
          mode: topic.mode || "weekly",
          specific_date: topic.mode === "specific_date" ? topic.specific_date : null,
          duration_hours: topic.duration_hours || 1,
          capacity_enabled: !!topic.capacity_enabled,
          capacity_per_slot: topic.capacity_per_slot || null,
        })
        .select()
        .single();
      if (error || !newTopic) {
        showToast("No se pudo duplicar el asunto.", "error");
        return null;
      }
      const { data: sourceInvitees } = await supabase.from("invitees").select("name, email, is_required").eq("topic_id", topic.id);
      if (sourceInvitees && sourceInvitees.length > 0) {
        await supabase.from("invitees").insert(sourceInvitees.map((i) => ({ topic_id: newTopic.id, name: i.name, email: i.email, is_required: i.is_required })));
      }
      setTopics((prev) => [...prev, newTopic]);
      showToast(`Asunto duplicado como "${newTopic.name}"${sourceInvitees?.length ? ` con ${sourceInvitees.length} invitado(s)` : ""}.`);
      return newTopic;
    },
    [showToast]
  );

  const reopenTopic = useCallback(
    async (topic) => {
      const confirmed = window.confirm(`¿Reabrir "${topic.name}"? Volverá a aparecer en el formulario público y aceptará respuestas de nuevo.`);
      if (!confirmed) return;
      const { error } = await supabase.from("topics").update({ status: "open", closed_at: null }).eq("id", topic.id);
      if (error) {
        showToast("No se pudo reabrir el asunto.", "error");
        return;
      }
      setTopics((prev) => prev.map((t) => (t.id === topic.id ? { ...t, status: "open", closed_at: null } : t)));
      showToast(`Asunto "${topic.name}" reabierto.`);
    },
    [showToast]
  );

  const closeTopic = useCallback(
    async (topic, notifyEmails = [], manualPick = null) => {
      showToast("Guardando el horario y preparando avisos…");
      try {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        const res = await fetch(`${FUNCTIONS_URL}/close-topic-email`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${currentSession?.access_token}` },
          body: JSON.stringify({
            topic_id: topic.id,
            notify_emails: notifyEmails,
            starts:manualPick.starts, room:manualPick.room, expected:topic.meeting_start||null,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Error desconocido");
        setTopics((prev) => prev.map((t) => (t.id === topic.id ? json.topic : t)));
        const partial=json.sent!==notifyEmails.length||!json.reportSent;
        showToast("Horario confirmado. Correos aceptados: "+json.sent+" de "+notifyEmails.length+(json.reportSent?". Reporte enviado.":". Reporte no enviado."),partial?"error":"success");
        return true;
      } catch (e) {
        showToast(e.message||"No se pudo verificar la confirmación.","error");
        return false;
      }
    },
    [showToast]
  );

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("home");
  };

  if(view==='rsvp')return <RSVP/>;
  if (resultId) {
    return (
      <div style={{ fontFamily: "Inter, sans-serif", minHeight: "100%", color: COLORS.ink, position: "relative" }}>
        <style>{FONT_IMPORT}</style>
        
        <div style={{ maxWidth: 560, margin: "0 auto", padding: "60px 20px", position: "relative", zIndex: 1 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 20, justifyContent: "center" }}>
            <h1 style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 28, margin: 0, color: COLORS.ink }}>Gestiona con Cristian</h1>
          </div>
          <PublicResultView topicId={resultId} />
        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "Inter, sans-serif", minHeight: "100%", color: COLORS.ink, position: "relative" }}>
      <style>{FONT_IMPORT}</style>
      

      <div className={panel?"hkShell":view==="home"?"publicShell edition":"publicShell"}>
        <Navigation {...{view,navigate,adminRole,isAdmin,handleSignOut,panel}} />

        <PageIntro view={view} panel={panel} role={adminRole}/>
        <main data-view={view} className={view==="start"||platformPublic.includes(view)||platformAdmin.includes(panel)||studioPages.includes(panel)||publicPages.includes(view)||view==="home"?"":"legacy"}>
        {view==="missing"?<Missing/>:adminRole==="enroll"?<div className="studio"><h2>Protege tu acceso de equipo</h2><p>Configura el segundo factor en tu dispositivo para continuar. No compartas el código QR.</p><Security showToast={showToast}/></div>:adminRole==="challenge"? <div className="studio"><Security challenge showToast={showToast}/></div> : view==="start"?<StartingPoint Captcha={TurnstileWidget}/>: platformPublic.includes(view)? <Platform key={view} panel={view} {...adminProps} brand={brand} Account={Account} TicketCard={TicketCard}/> : view === "home" ? (
          <BrandHome brand={brand}><EventsHomeView
            showToast={showToast}
            onSelectEvent={(id) => navigate("events",id)}
            onSeeAll={() => navigate("events")}

          /></BrandHome>
        ) : publicPages.includes(view) ? (
          <Library key={view+(route.item||"")} {...{view,session,showToast,adminRole}}/>
        ) : view === "form" ? (
          <FormView key={route.topic||"list"} topics={topics.filter((t) => t.status === "open" && !t.archived_at)} loadingTopics={loadingTopics} showToast={showToast} />
        ) : ["events","archive"].includes(view) ? (
          <>
          <EventsPublicView key={view+(focusEventId||"")} archive={view==="archive"} showToast={showToast} focusEventId={focusEventId} /></>
        ) : session === undefined || (session && !adminRole) ? <Card>Comprobando acceso…</Card>
        : !session ? <AdminLogin showToast={showToast} />
        : !panel ? <Card>{adminRole==="error" ? "No pudimos comprobar tus permisos. Recarga la página." : "Tu cuenta no tiene acceso a esta sección. Solicita acceso al responsable del equipo."}</Card>
        : platformAdmin.includes(panel)? <Platform key={panel} panel={panel} {...adminProps} brand={brand}/> : studioPages.includes(panel) ? <Studio key={panel} panel={panel} {...adminProps}/>
        : panel==="analytics" ? <Metrics/>
        : panel==="history" ? <HistoryView onBack={()=>navigate("agenda")} />
        : panel==="admins" ? <AdminsPanel {...adminProps} onBack={()=>navigate("dashboard")} />
        : panel==="checkin" ? <CheckInView {...adminProps} onBack={()=>navigate("manage-events")} />
        : panel!=="agenda" ? <EventsAdminPanel {...adminProps} panel={panel} />
        : (
          <DashboardView
            topics={topics}
            loadingTopics={loadingTopics}
            createTopic={createTopic}
            deleteTopic={deleteTopic}
            closeTopic={closeTopic}
            reopenTopic={reopenTopic}
            archiveTopic={archiveTopic}
            unarchiveTopic={unarchiveTopic}
            duplicateTopic={duplicateTopic}
            isViewer={isViewer}
            session={session}
            showToast={showToast}
          />

        )}</main>{!panel&&<Footer brand={brand}/>}
      </div>

      <Toast key={toast?"open":"closed"} toast={toast} close={setToast} />
    </div>
  );
}

/* ---------------------------- fondo glassmorphism ---------------------------- */

function GlassBackground() {
  return (
    <div aria-hidden style={{ position: "fixed", inset: 0, zIndex: 0, overflow: "hidden", background: "linear-gradient(160deg, #F1EFEA 0%, #EAF0EF 45%, #EDEAF3 100%)" }}>
      <div style={{ position: "absolute", top: "-10%", left: "-8%", width: 480, height: 480, borderRadius: "50%", background: "radial-gradient(circle, rgba(122,169,255,0.45), transparent 70%)", filter: "blur(10px)" }} />
      <div style={{ position: "absolute", top: "5%", right: "-10%", width: 520, height: 520, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,181,122,0.4), transparent 70%)", filter: "blur(10px)" }} />
      <div style={{ position: "absolute", bottom: "-15%", left: "20%", width: 560, height: 560, borderRadius: "50%", background: "radial-gradient(circle, rgba(122,214,178,0.4), transparent 70%)", filter: "blur(10px)" }} />
      <div style={{ position: "absolute", bottom: "10%", right: "10%", width: 360, height: 360, borderRadius: "50%", background: "radial-gradient(circle, rgba(200,150,255,0.3), transparent 70%)", filter: "blur(10px)" }} />
    </div>
  );
}

function glassPanelStyle(padding) {
  return { display: "flex", background: COLORS.glassBg, backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", borderRadius: 14, padding, border: `1px solid ${COLORS.glassBorder}`, boxShadow: "0 8px 30px rgba(30,42,68,0.08)" };
}

function TabButton({ active, onClick, icon, label }) {
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 7, padding: "8px 16px", borderRadius: 10, border: "none", cursor: "pointer", fontFamily: "Inter, sans-serif", fontWeight: 600, fontSize: 13.5, background: active ? "#21211f" : "transparent", color: active ? "#fff" : COLORS.inkSoft, transition: "all 0.2s ease", boxShadow: active ? "0 4px 14px rgba(47,125,100,0.35)" : "none" }}>
      {icon}
      {label}
    </button>
  );
}

/* =========================================================================
   ADMIN LOGIN
========================================================================= */

/* =========================================================================
   PUBLIC RESULT VIEW (Fase 4, #8) — enlace de solo lectura, sin login
========================================================================= */

function PublicResultView({ topicId }) {
  const [topic, setTopic] = useState(undefined); // undefined = cargando, null = no encontrado

  useEffect(() => {
    let active=true;
    const refresh=()=>supabase
      .from("public_topic_results")
      .select("*")
      .eq("id", topicId)
      .single()
      .then(({ data, error }) => {if(active)setTopic(error ? null : data)});
    refresh();
    window.addEventListener("focus",refresh);
    return ()=>{active=false;window.removeEventListener("focus",refresh)};
  }, [topicId]);

  if (topic === undefined) {
    return (
      <Card>
        <p style={{ color: COLORS.slate, fontSize: 14, textAlign: "center" }}>Cargando resultado…</p>
      </Card>
    );
  }

  if (!topic) {
    return (
      <Card>
        <EmptyState
          icon={<Calendar size={28} color={COLORS.slate} />}
          title="Resultado no disponible"
          text="Este enlace no es válido, o el asunto todavía no tiene un horario definitivo."
        />
      </Card>
    );
  }

  const offset = countryOffset(topic.base_country);
  const start = topic.meeting_start ? new Date(topic.meeting_start) : null;
  const end = topic.meeting_end ? new Date(topic.meeting_end) : null;
  const dayLabel = topic.winner_day ? DAYS.find((d) => d.key === topic.winner_day)?.label : null;
  let timeLabel = null;
  if (start) {
    const shifted = new Date(start.getTime() + offset * 60 * 60 * 1000);
    timeLabel = `${String(shifted.getUTCHours()).padStart(2, "0")}:${String(shifted.getUTCMinutes()).padStart(2, "0")}`;
  }

  return (
    <Card>
      <FieldLabel>{topic.name}</FieldLabel>{start&&start>new Date()&&<Receipt target={topic.id} kind="topic" change/>}
      {topic.description && (
        <p style={{ margin: "10px 0 0", fontSize: 13.5, color: COLORS.inkSoft, background: "rgba(255,255,255,0.4)", padding: "10px 12px", borderRadius: 10, whiteSpace: "pre-wrap" }}>{topic.description}</p>
      )}

      {dayLabel && timeLabel ? (
        <>
          <div style={{ marginTop: 18, textAlign: "center" }}>
            <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 12, color: COLORS.slate, marginBottom: 4 }}>Horario acordado</div>
            <div style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 24, color: COLORS.moss }}>
              {pretty(start,offset)}<Countdown start={topic.meeting_start} end={topic.meeting_end}/>
            </div>
            <div style={{ fontSize: 12.5, color: COLORS.slate, marginTop: 4 }}>Hora de {countryLabel(topic.base_country)}{topic.duration_hours > 1 ? ` · dura ${topic.duration_hours} horas` : ""}</div>
          </div>
          {start && end && (
            <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 18, flexWrap: "wrap" }}>
              <button onClick={() => window.open(buildGoogleCalendarUrl(topic.name, start, end), "_blank")} style={primaryButtonStyle}>
                <CalendarPlus size={15} /> Agregar a Google Calendar
              </button>
              <button onClick={() => downloadICS(topic.name, start, end)} style={ghostButtonStyle}>
                <Download size={15} /> Descargar .ics
              </button>
            </div>
          )}
        </>
      ) : (
        <p style={{ marginTop: 16, color: COLORS.slate, textAlign: "center" }}>Este asunto todavía no tiene un horario definitivo.</p>
      )}
    </Card>
  );
}

function AdminLogin({ showToast }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) return;
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) showToast("Credenciales inválidas.", "error");
    else showToast("Sesión iniciada.");
  };

  return (
    <Card>
      <div style={{ maxWidth: 340, margin: "20px auto", textAlign: "center" }}>
        <div style={{ width: 52, height: 52, borderRadius: 16, margin: "0 auto 14px", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, rgba(47,125,100,0.18), rgba(30,42,68,0.12))", border: `1px solid ${COLORS.glassBorder}` }}>
          <Lock size={22} color={COLORS.moss} />
        </div>
        <div style={{ fontFamily: "Fraunces, serif", fontWeight: 600, fontSize: 19, marginBottom: 4 }}>Acceso de administrador</div>
        <p style={{ fontSize: 13.5, color: COLORS.inkSoft, marginBottom: 16 }}>Ingresa para acceder a los equipos que administras.</p>
        <div style={{ display: "grid", gap: 10 }}>
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo" type="email" style={inputStyle} onKeyDown={(e) => e.key === "Enter" && handleLogin()} />
          <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Contraseña" type="password" style={inputStyle} onKeyDown={(e) => e.key === "Enter" && handleLogin()} />
          <button onClick={handleLogin} disabled={loading} style={{ ...primaryButtonStyle, justifyContent: "center", opacity: loading ? 0.6 : 1 }}>
            {loading ? "Entrando…" : "Entrar"}
          </button>
        </div>
      </div>
    </Card>
  );
}

/* ---------------------------- captcha (Cloudflare Turnstile) ---------------------------- */

function TurnstileWidget({ onToken, resetSignal, purpose }) {
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

  useEffect(() => {
    if (!siteKey) return;
    let interval;
    const tryRender = () => {
      if (window.turnstile && containerRef.current && widgetIdRef.current === null) {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          ...(purpose?{action:purpose,size:"flexible"}:{}),
          callback: (token) => onToken(token),
          "expired-callback": () => onToken(""),
          "error-callback": () => onToken(""),
        });
        clearInterval(interval);
      }
    };
    interval = setInterval(tryRender, 300);
    tryRender();
    return () => {clearInterval(interval);if(widgetIdRef.current!==null){window.turnstile?.remove(widgetIdRef.current);widgetIdRef.current=null}};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteKey]);

  useEffect(() => {
    if (resetSignal && window.turnstile && widgetIdRef.current !== null) {
      window.turnstile.reset(widgetIdRef.current);
    }
  }, [resetSignal]);

  if (!siteKey) return null;
  return <div ref={containerRef} style={{ margin: "4px 0 12px" }} />;
}

/* ---------------------------- modal de términos y condiciones ---------------------------- */

function TermsModal({ onClose }) {
  return (
    <ModalOverlay onClose={onClose}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <FieldLabel noMargin>Términos y tratamiento de datos</FieldLabel>
        <button onClick={onClose} style={iconButtonStyle}><X size={16} /></button>
      </div>
      <pre style={{ whiteSpace: "pre-wrap", fontFamily: "Inter, sans-serif", fontSize: 12.8, lineHeight: 1.6, color: COLORS.inkSoft, margin: 0 }}>{TERMS_TEXT}</pre><a href="/?view=privacy" target="_blank" rel="noreferrer">Responsable, derechos y política completa de privacidad ↗</a>
      <div style={{ textAlign: "right", marginTop: 14 }}>
        <button onClick={onClose} style={primaryButtonStyle}>Cerrar</button>
      </div>
    </ModalOverlay>
  );
}

/* =========================================================================
   EVENTOS — vista pública (Fase 7)
========================================================================= */

// Relaciones de aspecto disponibles para la imagen/video de un evento
// (Fase B). 'auto' respeta las proporciones originales del archivo; las
// demás fuerzan un marco fijo con la imagen completa visible adentro
// (sin recortar ni deformar), para que pósters/diseños de redes se vean
// bien sin importar en qué proporción se hayan diseñado.
const ASPECT_RATIOS = [
  { value: "auto", label: "Automático (según el archivo)", css: null },
  { value: "16:9", label: "Horizontal (16:9)", css: "16/9" },
  { value: "1:1", label: "Cuadrado (1:1)", css: "1/1" },
  { value: "4:5", label: "Vertical / póster (4:5)", css: "4/5" },
  { value: "9:16", label: "Historia / vertical (9:16)", css: "9/16" },
];
const aspectRatioCss = (value) => ASPECT_RATIOS.find((a) => a.value === value)?.css || null;

// Redes sociales configurables por evento (Fase B). Solo se muestra el
// botón de las que el organizador haya diligenciado. lucide-react no trae
// un ícono de marca para TikTok, por eso se usa un ícono genérico de nota
// musical con la etiqueta "TikTok" al lado.
const SOCIAL_PLATFORMS = [
  { key: "facebook", label: "Facebook", icon: Facebook },
  { key: "instagram", label: "Instagram", icon: Instagram },
  { key: "tiktok", label: "TikTok", icon: Music2 },
  { key: "youtube", label: "YouTube", icon: Youtube },
  { key: "x", label: "X", icon: Twitter },
  { key: "website", label: "Sitio web", icon: Globe },
];

// Categorías de rol sugeridas (Fase C) — el admin también puede escribir
// cualquier otra categoría personalizada, esto es solo para autocompletar.
const ROLE_SUGGESTIONS = [
  "Conferencista", "Ponente", "Moderador", "Panelista",
  "Artista", "Grupo musical", "Banda invitada", "DJ", "Recitante",
  "Organiza", "Coorganiza", "Patrocina", "Apoya", "Produce",
];

// Instante UTC correcto de inicio/fin de un evento, a partir de su fecha,
// hora y país base (mismo mecanismo ya corregido para "Asuntos": evita el
// bug de que el horario salga corrido según la zona del navegador/servidor).
function eventDateTimeUTC(event) {
  const offsetHours = countryOffset(event.base_country);
  const [y, m, d] = event.event_date.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d, Number(event.start_hour) - offsetHours, 0, 0));
  const end = new Date(start.getTime() + (Number(event.duration_hours) || 1) * 60 * 60 * 1000);
  return { start, end };
}

function formatEventDateLabel(dateStr) {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString("es-CO", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}

function youtubeEmbedUrl(url) {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([\w-]+)/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

function vimeoEmbedUrl(url) {
  const m = url.match(/vimeo\.com\/(\d+)/);
  return m ? `https://player.vimeo.com/video/${m[1]}` : null;
}

function EventMedia({ url, type, aspectRatio }) {
  const [loaded,allow]=useState("");
  if (!url) return null;
  if (type === "video") {
    const yt = youtubeEmbedUrl(url);
    const vimeo = vimeoEmbedUrl(url);
    const embed = yt || vimeo;
    if (embed) {
      if(loaded!==embed)return <button className="gcVideoGate" onClick={()=>allow(embed)}>Cargar video de {yt?"YouTube":"Vimeo"} · Se compartirán datos de conexión con el proveedor</button>;
      return (
        <div style={{ position: "relative", paddingTop: "56.25%", borderRadius: 14, overflow: "hidden" }}>
          <iframe src={embed} title="video del evento" allow="autoplay; fullscreen; picture-in-picture" style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", border: "none" }} />
        </div>
      );
    }
    return <video src={url} controls style={{ width: "100%", borderRadius: 14, display: "block" }} />;
  }
  // Imágenes: si hay una relación de aspecto configurada (distinta de
  // 'auto'), se fija el marco y la imagen se ajusta completa adentro sin
  // recortarse ni deformarse (object-fit: contain) — ideal para pósters o
  // piezas gráficas diseñadas en una proporción específica. En 'auto' se
  // muestra tal cual, con su proporción original.
  const ratioCss = aspectRatioCss(aspectRatio);
  if (!ratioCss) {
    return <img src={url} alt="" style={{ width: "100%", borderRadius: 14, display: "block" }} />;
  }
  return (
    <div style={{ width: "100%", aspectRatio: ratioCss, borderRadius: 14, overflow: "hidden", background: "rgba(30,42,68,0.05)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
    </div>
  );
}

function EventRegistrationForm({ event, onDone, showToast }) {
  const fc = event.fields_config || { phone: "optional", age: "hidden", document_id: "hidden", notes: "hidden" };
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [age, setAge] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetCounter, setResetCounter] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const requiresCaptcha = !!import.meta.env.VITE_TURNSTILE_SITE_KEY;

  const phoneOk = fc.phone !== "required" || !!phone.trim();
  const ageOk = fc.age !== "required" || !!age;
  const documentOk = fc.document_id !== "required" || !!documentId.trim();
  const notesOk = fc.notes !== "required" || !!notes.trim();

  const canSubmit =
    name.trim() && /\S+@\S+\.\S+/.test(email) && accepted && phoneOk && ageOk && documentOk && notesOk && (!requiresCaptcha || turnstileToken);

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${FUNCTIONS_URL}/register-event`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
        body: JSON.stringify({
          event_id: event.id,
          accepted,
          name: name.trim(),
          email: email.trim(),
          phone: fc.phone !== "hidden" ? phone.trim() || null : null,
          age: fc.age !== "hidden" && age ? Number(age) : null,
          document_id: fc.document_id !== "hidden" ? documentId.trim() || null : null,
          notes: fc.notes !== "hidden" ? notes.trim() || null : null,
          turnstileToken,
        }),
      });
      let json = {};
      try {
        json = await res.json();
      } catch {
        // La respuesta no era JSON válido (ej. la función no está desplegada
        // todavía y Supabase devolvió una página de error genérica).
        throw new Error(`No se pudo completar la inscripción (código ${res.status}). Verifica que la función "register-event" esté desplegada.`);
      }
      if (!res.ok) throw new Error(json.error || json.message || `No se pudo completar la inscripción (código ${res.status}).`);
      showToast(json.emailAccepted ? "Inscripción confirmada. Revisa tu correo." : "Inscripción confirmada. Descarga tu boleto aquí.", json.emailAccepted ? "success" : "error");
      onDone(json);
    } catch (e) {
      showToast(e.message || "No se pudo completar la inscripción.", "error");
    } finally {
      setSubmitting(false);
      setResetCounter((c) => c + 1);
    }
  };

  return (
    <div style={{ marginTop: 14, padding: 14, borderRadius: 12, background: "rgba(255,255,255,0.4)", border: `1px solid ${COLORS.glassBorder}` }}>
      {termsOpen && <TermsModal onClose={() => setTermsOpen(false)} />}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre completo" style={{ ...inputStyle, flex: "1 1 200px" }} />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo electrónico" type="email" style={{ ...inputStyle, flex: "1 1 200px" }} />
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
        {fc.phone !== "hidden" && (
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={`Teléfono${fc.phone === "required" ? " *" : " (opcional)"}`} type="tel" style={{ ...inputStyle, flex: "1 1 160px" }} />
        )}
        {fc.age !== "hidden" && (
          <input value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, ""))} placeholder={`Edad${fc.age === "required" ? " *" : " (opcional)"}`} type="number" min="0" max="120" style={{ ...inputStyle, maxWidth: 120 }} />
        )}
        {fc.document_id !== "hidden" && (
          <input value={documentId} onChange={(e) => setDocumentId(e.target.value)} placeholder={`Documento de identificación${fc.document_id === "required" ? " *" : " (opcional)"}`} style={{ ...inputStyle, flex: "1 1 200px" }} />
        )}
      </div>
      {fc.notes !== "hidden" && (
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={`${fc.question||"Observación"}${fc.notes === "required" ? " (obligatoria)" : " (opcional)"}`} rows={2} style={{ ...inputStyle, width: "100%", marginTop: 10, resize: "vertical", fontFamily: "Inter, sans-serif" }} />
      )}
      <label style={{ display: "flex", alignItems: "flex-start", gap: 8, marginTop: 12, fontSize: 12.3, color: COLORS.inkSoft }}>
        <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} style={{ marginTop: 2 }} />
        <span>
          Acepto el <button type="button" onClick={() => setTermsOpen(true)} style={{ background: "none", border: "none", padding: 0, color: COLORS.moss, textDecoration: "underline", cursor: "pointer", fontSize: "inherit" }}>tratamiento de mis datos personales</button> para esta inscripción.
        </span>
      </label>
      <TurnstileWidget onToken={setTurnstileToken} resetSignal={resetCounter} />
      <button onClick={handleSubmit} disabled={!canSubmit || submitting} style={{ ...primaryButtonStyle, marginTop: 10, opacity: !canSubmit || submitting ? 0.5 : 1, cursor: !canSubmit || submitting ? "not-allowed" : "pointer" }}>
        {submitting ? "Enviando…" : "Confirmar inscripción"}
      </button>
    </div>
  );
}

/* ---------------------------- boleto digital (Fase A) ---------------------------- */

// Intenta descargar la imagen del evento como data URL para incrustarla en
// el PDF. Puede fallar por CORS si el sitio donde está alojada la imagen
// no lo permite — en ese caso se usa una banda de color como respaldo (el
// correo SÍ siempre muestra la imagen real, porque ahí la carga el propio
// cliente de correo, no el navegador de quien genera el PDF).
async function fetchImageAsDataUrl(url) {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    const formatMap = { "image/png": "PNG", "image/jpeg": "JPEG", "image/webp": "WEBP" };
    const format = formatMap[blob.type];
    if (!format) return null;
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    // Se necesitan las dimensiones reales de la imagen para poder
    // dibujarla en el PDF respetando su proporción original (si no, jsPDF
    // la estira para llenar exactamente el ancho/alto que se le pida, y
    // sale deformada si esa proporción no coincide con la del archivo).
    const dims = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
    if (!dims || !dims.width || !dims.height) return null;
    return { dataUrl, format, width: dims.width, height: dims.height };
  } catch {
    return null;
  }
}

function drawDashedLine(doc, x1, y, x2, dash = 4, gap = 3) {
  let x = x1;
  while (x < x2) {
    const xEnd = Math.min(x + dash, x2);
    doc.line(x, y, xEnd, y);
    x += dash + gap;
  }
}

// Genera el boleto en PDF con el mismo diseño y el mismo QR que el correo
// (el QR no se regenera: se reusa exactamente el que ya vino firmado desde
// el servidor en el momento de la inscripción).
async function downloadTicketPDF(ticketData) {
  const { registration, event, qrDataUrl } = ticketData;
  const pageWidth = 380;
  const {default:jsPDF}=await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: [pageWidth, 640] });
  const mossRGB = /^#[0-9a-f]{6}$/i.test(event.fields_config?.color||"")?event.fields_config.color.slice(1).match(/../g).map(x=>Math.min(165,parseInt(x,16))):[47,125,100];
  const inkRGB = [30, 42, 68];
  const inkSoftRGB = [74, 84, 112];
  const slateRGB = [107, 118, 144];
  const bandHeight = 130;

  let imageInfo = null;
  if (event.media_url && event.media_type === "image") {
    imageInfo = await fetchImageAsDataUrl(event.media_url);
  }

  if (imageInfo) {
    try {
      // Fondo de la banda primero (por si la imagen no la llena por
      // completo tras ajustarse sin deformarse).
      doc.setFillColor(...mossRGB);
      doc.rect(0, 0, pageWidth, bandHeight, "F");
      // "Contain": se escala la imagen entera dentro de la banda sin
      // recortarla ni estirarla, y se centra (igual que en la tarjeta y
      // el correo, que ya usaban object-fit: contain).
      const scale = Math.min(pageWidth / imageInfo.width, bandHeight / imageInfo.height);
      const drawW = imageInfo.width * scale;
      const drawH = imageInfo.height * scale;
      const dx = (pageWidth - drawW) / 2;
      const dy = (bandHeight - drawH) / 2;
      doc.addImage(imageInfo.dataUrl, imageInfo.format, dx, dy, drawW, drawH);
    } catch {
      imageInfo = null;
    }
  }

  let y;
  if (imageInfo) {
    doc.setFillColor(...mossRGB);
    doc.rect(0, bandHeight, pageWidth, 34, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.setFont(undefined, "bold");
    const titleLines = doc.splitTextToSize(event.title, pageWidth - 40);
    doc.text(titleLines[0], 20, bandHeight + 22);
    doc.setFont(undefined, "normal");
    y = bandHeight + 34 + 26;
  } else {
    doc.setFillColor(...mossRGB);
    doc.rect(0, 0, pageWidth, bandHeight, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9.5);
    doc.text("BOLETO DIGITAL", 20, 26);
    doc.setFontSize(16);
    doc.setFont(undefined, "bold");
    const titleLines = doc.splitTextToSize(event.title, pageWidth - 40);
    doc.text(titleLines, 20, 50);
    doc.setFont(undefined, "normal");
    y = bandHeight + 26;
  }

  doc.setTextColor(...inkRGB);
  doc.setFontSize(11.5);
  doc.text(formatEventDateLabel(event.event_date), 20, y);
  y += 16;
  doc.text(`${String(event.start_hour).padStart(2, "0")}:00 (${countryLabel(event.base_country)})`, 20, y);
  y += 16;
  if (event.location) {
    doc.text(`Lugar: ${event.location}`, 20, y);
    y += 16;
  }
  const pdfRoles = Array.isArray(event.roles) && event.roles.length > 0 ? event.roles : event.organizer ? [{ category: "Dictado por", names: [event.organizer] }] : [];
  for(const line of credits(event.fields_config)){doc.setFontSize(10);const lines=doc.splitTextToSize(line,pageWidth-40);doc.text(lines,20,y);y+=12*lines.length}
  if (pdfRoles.length > 0) {
    doc.setFontSize(10);
    doc.setTextColor(...slateRGB);
    pdfRoles.forEach((r) => {
      const line = `${r.category}: ${(r.names || []).join(", ")}`;
      const lines = doc.splitTextToSize(line, pageWidth - 40);
      doc.text(lines, 20, y);
      y += lines.length * 12;
    });
    doc.setTextColor(...inkRGB);
    doc.setFontSize(11.5);
    y += 4;
  }
  if (event.description) {
    doc.setFontSize(9.5);
    doc.setTextColor(...inkSoftRGB);
    const lines = doc.splitTextToSize(event.description, pageWidth - 40);
    doc.text(lines, 20, y);
    y += lines.length * 12 + 4;
    doc.setTextColor(...inkRGB);
  }
  if (event.info_url) {
    doc.setFontSize(10);
    doc.setTextColor(...mossRGB);
    doc.textWithLink("Más información →", 20, y, { url: event.info_url });
    doc.setTextColor(...inkRGB);
    y += 16;
  }

  y += 14;
  doc.setDrawColor(200, 200, 200);
  drawDashedLine(doc, 20, y, pageWidth - 20);
  y += 26;

  doc.setFontSize(13);
  doc.setFont(undefined, "bold");
  doc.text(registration.name, pageWidth / 2, y, { align: "center" });
  doc.setFont(undefined, "normal");
  y += 18;

  doc.setFontSize(9);
  doc.setTextColor(...slateRGB);
  doc.text("CÓDIGO DE INSCRIPCIÓN", pageWidth / 2, y, { align: "center" });
  y += 20;

  doc.setFontSize(20);
  doc.setTextColor(...mossRGB);
  doc.setFont(undefined, "bold");
  doc.text(registration.code, pageWidth / 2, y, { align: "center" });
  doc.setFont(undefined, "normal");
  y += 16;

  if (qrDataUrl) {
    const qrSize = 140;
    try {
      doc.addImage(qrDataUrl, "PNG", (pageWidth - qrSize) / 2, y, qrSize, qrSize);
      y += qrSize + 16;
    } catch {
      // si por alguna razón la imagen del QR no se pudo incrustar, se
      // omite sin romper el resto del boleto
    }
  }

  doc.setFontSize(8.5);
  doc.setTextColor(...slateRGB);
  doc.text("Presenta este boleto (impreso o en tu celular) en la entrada.", pageWidth / 2, y, { align: "center" });

  doc.save(`${event.title.replace(/\s+/g, "_")}_boleto.pdf`);
}

function TicketCard({ ticketData }) {
  const { registration, event, qrDataUrl } = ticketData;
  const [downloading, setDownloading] = useState(false);
  const { start, end } = eventDateTimeUTC(event);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadTicketPDF(ticketData);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div style={{ marginTop: 12, borderRadius: 16, overflow: "hidden", border: `1px solid ${COLORS.glassBorder}`, background: "#fff" }}>
      <div style={{height:7,background:event.fields_config?.color||"#ff791b"}}/>
      {event.fields_config?.instructions&&<p style={{padding:14}}>{event.fields_config.instructions}</p>}
      {ticketData.emailAccepted === false && <p role="status" style={{padding:12}}>Tu cupo está reservado. No se pudo enviar el correo. Guarda el boleto en PDF.</p>}
      {event.media_url && event.media_type === "image" && <EventMedia url={event.media_url} type="image" aspectRatio={event.media_aspect_ratio} />}
      <div style={{ background: "#21211f", padding: "14px 18px" }}>
        <div style={{ color: "#fff", fontSize: 10.5, letterSpacing: "1px", opacity: 0.85 }}>BOLETO DIGITAL</div>
        <div style={{ color: "#fff", fontSize: 17, fontWeight: 700, marginTop: 2 }}>{event.title}</div>
      </div>
      <div style={{ padding: "16px 18px" }}>
        <p style={{ margin: "0 0 4px", fontSize: 13.5, fontWeight: 600, color: COLORS.ink }}>{formatEventDateLabel(event.event_date)}</p>
        <p style={{ margin: "0 0 4px", fontSize: 13, color: COLORS.inkSoft }}>{String(event.start_hour).padStart(2, "0")}:00 ({countryLabel(event.base_country)})</p>
        <Signature event={event}/>{event.location && <p style={{ margin: "0 0 4px", fontSize: 13, color: COLORS.inkSoft }}>📍 {event.location}</p>}
        <RolesDisplay event={event} />
        {event.description && <p style={{ margin: "8px 0 0", fontSize: 12.5, color: COLORS.inkSoft }}>{event.description}</p>}
        <SocialLinksRow event={event} />

        <div style={{ borderTop: `2px dashed ${COLORS.glassBorder}`, margin: "16px 0" }} />

        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{registration.name}</div>
          <div style={{ fontSize: 10.5, color: COLORS.slate, letterSpacing: "1px", marginTop: 8 }}>CÓDIGO DE INSCRIPCIÓN</div>
          <div style={{ fontSize: 22, fontWeight: 700, color: COLORS.moss, letterSpacing: "2px", fontFamily: "IBM Plex Mono, monospace" }}>{registration.code}</div>
          {qrDataUrl && <img src={qrDataUrl} alt="Código QR del boleto" width={140} height={140} style={{ display: "block", margin: "10px auto 0" }} />}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", marginTop: 16 }}>
          <button onClick={handleDownload} disabled={downloading} style={{ ...primaryButtonStyle, opacity: downloading ? 0.6 : 1 }}>
            <Download size={14} /> {downloading ? "Generando…" : "Descargar boleto (PDF)"}
          </button>
          <button onClick={() => window.open(buildGoogleCalendarUrl(event.title, start, end), "_blank")} style={{ ...ghostButtonStyle, padding: "8px 12px", fontSize: 12.5 }}>
            <CalendarPlus size={14} /> Google Calendar
          </button>
          <button onClick={() => downloadICS(event.title, start, end)} style={{ ...ghostButtonStyle, padding: "8px 12px", fontSize: 12.5 }}>
            <Download size={14} /> .ics (Outlook / Apple Calendar)
          </button>
        </div>
      </div>
    </div>
  );
}

// Devuelve la lista de roles a mostrar: si el evento ya usa el sistema
// flexible de roles (Fase C), se muestran esos; si no, y todavía tiene el
// campo simple "organizer" de antes, se muestra como respaldo.
function effectiveRoles(event) {
  if (Array.isArray(event.roles) && event.roles.length > 0) return event.roles;
  if (event.organizer) return [{ category: "Dictado por", names: [event.organizer] }];
  return [];
}

function RolesDisplay({ event }) {
  const roles = effectiveRoles(event);
  if (roles.length === 0) return null;
  return (
    <div style={{ marginTop: 3 }}>
      {roles.map((r, i) => (
        <div key={i} style={{ fontSize: 12.5, color: COLORS.slate }}>
          <strong style={{ color: COLORS.inkSoft }}>{r.category}:</strong> {(r.names || []).join(", ")}
        </div>
      ))}
    </div>
  );
}

function SocialLinksRow({ event }) {
  const links = event.social_links || {};
  const infoUrl = event.info_url;
  const active = SOCIAL_PLATFORMS.filter((p) => links[p.key]);
  if (active.length === 0 && !infoUrl) return null;
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
      {infoUrl && (
        <a href={infoUrl} target="_blank" rel="noopener noreferrer" style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5, textDecoration: "none" }}>
          <Link2 size={13} /> Más información
        </a>
      )}
      {active.map((p) => {
        const Icon = p.icon;
        return (
          <a key={p.key} href={links[p.key]} target="_blank" rel="noopener noreferrer" title={p.label} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, borderRadius: "50%", background: "rgba(255,255,255,0.4)", border: `1px solid ${COLORS.glassBorder}`, color: COLORS.inkSoft }}>
            <Icon size={15} />
          </a>
        );
      })}
    </div>
  );
}

function EventExtras({event}){
 return <div><Signature event={event}/><Timing event={event} time={Date.now()} period={eventDateTimeUTC(event)}/>
 {!!event.fields_config?.gallery?.length&&<details><summary>Galería del evento</summary><div className="gcGallery">{event.fields_config.gallery.map((url,i)=><a href={url} target="_blank" rel="noreferrer" key={i}><img src={url} loading="lazy" alt={"Foto "+(i+1)} referrerPolicy="no-referrer"/></a>)}</div></details>}</div>
}
function EventCard({ event, occupancy, showToast, isFocused, onRecheckCapacity, onRegistered }) {
  const [open, setOpen] = useState(!!isFocused);
  const [justRegistered, setJustRegistered] = useState(false);
  const [ticketData, setTicketData] = useState(null);
  const [checkingCapacity, setCheckingCapacity] = useState(false);
  const [justFilledUp, setJustFilledUp] = useState(false);
  const cardRef = useRef(null);
  const taken = occupancy[event.id] || 0;
  const isFull = event.capacity != null && taken >= event.capacity;
  const finished = eventDateTimeUTC(event).end <= new Date();
  const isOpen = !finished && event.status === "open" && !isFull;

  useEffect(() => {
    if (isFocused && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFocused]);

  // Analítica simple: cuenta esta como una "vista" del evento, una sola
  // vez por sesión de navegador (para no inflar el contador si la persona
  // solo se queda mirando la página).
  useEffect(() => {
    if(!analytics())return;
    const key = `agendate_viewed_event_${event.id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    supabase.rpc("increment_event_view", { p_event_id: event.id }).then(() => {}, () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id]);

  // Antes de mostrar el formulario, se vuelve a consultar el cupo real de
  // ESTE evento (no el que se cargó cuando entraste a la página) — así, si
  // alguien más lo llenó mientras tanto, te avisa de una vez en vez de
  // dejarte llenar todo el formulario para nada.
  const handleOpenForm = async () => {
    setCheckingCapacity(true);
    const stillOpen = await onRecheckCapacity(event.id);
    setCheckingCapacity(false);
    if (!stillOpen) {
      setJustFilledUp(true);
      return;
    }
    setOpen(true);
  };

  return (
    <div className="gcTicket" ref={cardRef} style={isFocused ? { borderRadius: 22, boxShadow: `0 0 0 3px ${COLORS.ochre}` } : undefined}>
      <Card>
        <EventStamp value={event.event_date}/><EventExtras event={event}/>
        {event.media_url && <EventMedia url={event.media_url} type={event.media_type} aspectRatio={event.media_aspect_ratio} />}
        <div style={{ marginTop: event.media_url ? 14 : 0, display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
          <div>
            <FieldLabel noMargin>{event.title}</FieldLabel>{event.location&&!/^https?:/i.test(event.location)&&!/(virtual|online|zoom|meet)/i.test(event.location)&&<a target="_blank" rel="noreferrer" href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(event.location)}>Cómo llegar ↗</a>}
            <RolesDisplay event={event} />
            {!finished&&eventDateTimeUTC(event).start>new Date()&&<a className="eventSave" href={buildGoogleCalendarUrl(event.title,eventDateTimeUTC(event).start,eventDateTimeUTC(event).end)} target="_blank" rel="noreferrer"><CalendarPlus size={16}/> Guardar en mi calendario</a>}{isFocused&&!finished&&<Receipt target={event.id} kind="event"/>}{!finished&&<Share title={event.title} view="events" id={event.id}/>}
          </div>
          <span
            style={{
              fontSize: 11.5,
              fontFamily: "IBM Plex Mono, monospace",
              padding: "4px 10px",
              borderRadius: 20,
              background: isOpen ? "rgba(220,240,230,0.6)" : "rgba(240,220,220,0.5)",
              color: isOpen ? COLORS.moss : COLORS.alert,
              border: `1px solid ${isOpen ? "rgba(47,125,100,0.25)" : "rgba(176,82,79,0.25)"}`,
            }}
          >
            {finished ? "Finalizado" : event.status === "closed" ? "Inscripciones cerradas" : isFull ? "Cupo lleno" : "Inscripciones abiertas"}
          </span>
        </div>

        {event.description && <p style={{ margin: "8px 0 0", fontSize: 13.5, color: COLORS.inkSoft, whiteSpace: "pre-wrap" }}>{event.description}</p>}

        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 10, fontSize: 12.5, color: COLORS.slate, fontFamily: "IBM Plex Mono, monospace" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <Calendar size={13} /> {formatEventDateLabel(event.event_date)} · {String(event.start_hour).padStart(2, "0")}:00 ({countryLabel(event.base_country)})
          </span>
          {event.location && (
            <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
              📍 {event.location}
            </span>
          )}
          {event.capacity != null && <span>{taken}/{event.capacity} inscritos</span>}
        </div>

        <SocialLinksRow event={event} />

        {justFilledUp && (
          <p style={{ marginTop: 10, fontSize: 12.5, color: COLORS.alert, display: "flex", alignItems: "center", gap: 6 }}>
            <AlertCircle size={13} /> Justo se acaba de llenar el cupo. Prueba con otro horario o evento.
          </p>
        )}

        {!finished && event.status==="open" && isFull && !justRegistered && <Waiting event={event} showToast={showToast}/>}
        {isOpen && !justRegistered && (
          <div style={{ marginTop: 12 }}>
            {!open ? (
              <button onClick={handleOpenForm} disabled={checkingCapacity} style={{ ...primaryButtonStyle, opacity: checkingCapacity ? 0.6 : 1 }}>
                <UserPlus size={15} /> {checkingCapacity ? "Verificando cupo…" : "Inscribirme"}
              </button>
            ) : (
              <EventRegistrationForm
                event={event}
                showToast={showToast}
                onDone={(ticketResponse) => {
                  setTicketData(ticketResponse);
                  setJustRegistered(true);
                  onRegistered(event.id);
                }}
              />
            )}
          </div>
        )}

        {justRegistered && ticketData && <TicketCard ticketData={ticketData} />}
      </Card>
    </div>
  );
}

// Insignia de urgencia (Fase D, recomendación #1): calcula si el evento es
// "hoy", está a pocos días, o le quedan pocos cupos, para incentivar la
// inscripción sin tener que revisar la fecha mentalmente.
function urgencyBadge(event, taken) {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const daysUntil = Math.round((new Date(`${event.event_date}T00:00:00`) - new Date(`${todayStr}T00:00:00`)) / (1000 * 60 * 60 * 24));

  if (event.capacity != null) {
    const remaining = event.capacity - taken;
    if (remaining > 0 && remaining <= Math.max(3, Math.ceil(event.capacity * 0.1))) {
      return { text: `Últimos ${remaining} cupos`, color: COLORS.alert };
    }
  }
  if (daysUntil === 0) return { text: "¡Hoy!", color: COLORS.alert };
  if (daysUntil === 1) return { text: "¡Mañana!", color: COLORS.ochre };
  if (daysUntil > 1 && daysUntil <= 3) return { text: `Faltan ${daysUntil} días`, color: COLORS.ochre };
  return null;
}

function UrgencyBadge({ event, taken }) {
  const badge = urgencyBadge(event, taken);
  if (!badge) return null;
  return (
    <span style={{ fontSize: 11, fontFamily: "IBM Plex Mono, monospace", fontWeight: 700, padding: "3px 9px", borderRadius: 20, background: `${badge.color}22`, color: badge.color, border: `1px solid ${badge.color}55` }}>
      {badge.text}
    </span>
  );
}

/* ---------------------------- Home de Eventos (Fase D) ---------------------------- */

function EventHomeCard({ event, occupancy, onSelectEvent, categoryName }) {
  const taken = occupancy[event.id] || 0;
  const ratio = event.media_aspect_ratio && event.media_aspect_ratio !== "auto" ? event.media_aspect_ratio : "16:9";
  return (
    <div
      role="link" tabIndex={0} onKeyDown={e=>{if(e.key==="Enter")onSelectEvent(event.id)}} onClick={() => onSelectEvent(event.id)}
      style={{ cursor: "pointer", borderRadius: 18, overflow: "hidden", background: COLORS.glassBg, backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", border: `1px solid ${COLORS.glassBorder}`, boxShadow: "0 8px 24px rgba(30,42,68,0.08)" }}
    >
      {event.media_url ? (
        <EventMedia url={event.media_url} type={event.media_type} aspectRatio={ratio} />
      ) : (
        <div style={{ aspectRatio: "16/9", background: "linear-gradient(135deg, rgba(47,125,100,0.15), rgba(30,42,68,0.1))" }} />
      )}
      <div style={{ padding: 14 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
          <UrgencyBadge event={event} taken={taken} />
          {categoryName && (
            <span style={{ fontSize: 10.5, fontFamily: "IBM Plex Mono, monospace", color: COLORS.slate, padding: "3px 8px", borderRadius: 20, background: "rgba(255,255,255,0.5)", border: `1px solid ${COLORS.glassBorder}` }}>
              {categoryName}
            </span>
          )}
        </div>
        <div style={{ fontFamily: "Fraunces, serif", fontWeight: 600, fontSize: 15.5, color: COLORS.ink, lineHeight: 1.25 }}>{event.title}</div><Signature event={event}/><Timing compact event={event} time={Date.now()} period={eventDateTimeUTC(event)}/>
        <div style={{ fontSize: 12, color: COLORS.slate, fontFamily: "IBM Plex Mono, monospace", marginTop: 6 }}>
          {formatEventDateLabel(event.event_date)} · {String(event.start_hour).padStart(2, "0")}:00
        </div>
        {event.location && <div style={{ fontSize: 12, color: COLORS.slate, marginTop: 2 }}>📍 {event.location}</div>}
      </div>
    </div>
  );
}

function EventBanner({ event, onSelectEvent }) {
  return (
    <div
      onClick={() => onSelectEvent(event.id)}
      style={{ position: "relative", borderRadius: 22, overflow: "hidden", cursor: "pointer", minHeight: 280, display: "flex", alignItems: "flex-end" }}
    >
      {event.media_url ? (
        <img src={event.media_url} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      ) : (
        <div style={{ position: "absolute", inset: 0, background: "#21211f" }} />
      )}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(0deg, rgba(10,14,20,0.75), rgba(10,14,20,0.05) 65%)" }} />
      <div style={{ position: "relative", padding: 28, color: "#fff", width: "100%" }}>
        <div style={{ fontSize: 11, letterSpacing: "1px", opacity: 0.9, fontFamily: "IBM Plex Mono, monospace" }}>EVENTO DESTACADO</div>
        <div style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 30, marginTop: 4 }}>{event.title}</div><Signature event={event}/><Timing compact event={event} time={Date.now()} period={eventDateTimeUTC(event)}/>
        <div style={{ fontSize: 14, marginTop: 6, opacity: 0.92 }}>
          {formatEventDateLabel(event.event_date)} · {String(event.start_hour).padStart(2, "0")}:00{event.location ? ` · 📍 ${event.location}` : ""}
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onSelectEvent(event.id); }}
          style={{ ...primaryButtonStyle, marginTop: 16 }}
        >
          Ver evento / Inscribirme
        </button>
      </div>
    </div>
  );
}

function InstitutionalSection({ settings }) {
  if (!settings || (!settings.institutional_title && !settings.institutional_description)) return null;
  return (
    <Card>
      <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center" }}>
        {settings.institutional_image_url && (
          <img src={settings.institutional_image_url} alt="" style={{ width: 160, height: 160, borderRadius: 16, objectFit: "cover", flexShrink: 0 }} />
        )}
        <div style={{ flex: "1 1 260px" }}>
          {settings.institutional_title && <FieldLabel>{settings.institutional_title}</FieldLabel>}
          {settings.institutional_description && (
            <p style={{ fontSize: 13.5, color: COLORS.inkSoft, whiteSpace: "pre-wrap", marginTop: 6 }}>{settings.institutional_description}</p>
          )}
        </div>
      </div>
    </Card>
  );
}

function NewsletterSignup({ showToast }) {
  const [consent,accept]=useState(false);
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetCounter, setResetCounter] = useState(0);
  const requiresCaptcha = !!import.meta.env.VITE_TURNSTILE_SITE_KEY;

  const canSubmit = consent && /\S+@\S+\.\S+/.test(email) && (!requiresCaptcha || turnstileToken);

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${FUNCTIONS_URL}/subscribe-newsletter`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
        body: JSON.stringify({ email: email.trim(), turnstileToken,consent }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo suscribir.");
      setDone(true);
      showToast("¡Listo! Te avisaremos de nuevos eventos.");
    } catch (e) {
      showToast(e.message || "No se pudo suscribir.", "error");
    } finally {
      setSubmitting(false);
      setResetCounter((c) => c + 1);
    }
  };

  if (done) {
    return (
      <p style={{ color: COLORS.moss, fontSize: 14, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
        <Check size={15} /> Si tu correo aún no está confirmado, revisa tu bandeja. El enlace dura 24 horas.
      </p>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
        <label style={{width:"100%",fontSize:14}}><input type="checkbox" checked={consent} onChange={e=>accept(e.target.checked)}/> Autorizo recibir novedades de eventos por correo. Puedo cancelar en cada mensaje. <a href="/?view=privacy" target="_blank" rel="noreferrer">Privacidad</a></label>
        <input value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Correo para avisos de eventos" placeholder="tu-correo@ejemplo.com" type="email" style={{ ...inputStyle, flex: "1 1 240px" }} />
        <button onClick={handleSubmit} disabled={!canSubmit || submitting} style={{ ...primaryButtonStyle, opacity: !canSubmit || submitting ? 0.5 : 1 }}>
          {submitting ? "Enviando…" : "Avísame"}
        </button>
      </div>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <TurnstileWidget onToken={setTurnstileToken} resetSignal={resetCounter} />
      </div>
    </div>
  );
}

function EventsHomeView({ showToast, onSelectEvent, onSeeAll }) {
  const [events, setEvents] = useState([]);
  const [occupancy, setOccupancy] = useState({});
  const [categories, setCategories] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [signup,showSignup]=useState(false);
  const [failed,fail]=useState(false);
  const [search, setSearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);

  useEffect(() => {
    let active=true;
    async function refresh(){
      const [eventsRes, occRes, catRes, settingsRes] = await Promise.all([
        supabase.from("events").select("*").in("status",["open","closed"]).order("event_date", { ascending: true }),
        supabase.from("public_event_occupancy").select("*"),
        supabase.from("event_categories").select("*").order("name", { ascending: true }),
        supabase.from("public_site_settings").select("*").maybeSingle(),
      ]);
      if(!active)return;
      const occMap = {};
      (occRes.data || []).forEach((row) => (occMap[row.event_id] = row.taken));
      fail(!!eventsRes.error);if(eventsRes.data)setEvents(eventsRes.data);
      setOccupancy(occMap);
      setCategories(catRes.data || []);
      setSettings(settingsRes.data || null);
      setLoading(false);
    }
    refresh();const timer=setInterval(()=>{if(!document.hidden)refresh()},60000);window.addEventListener("focus",refresh);return()=>{active=false;clearInterval(timer);window.removeEventListener("focus",refresh)};
  }, []);

  const categoryName = (id) => categories.find((c) => c.id === id)?.name;

  const [now,tick]=useState(Date.now);
  useEffect(()=>{const id=setInterval(()=>tick(Date.now()),15000);return()=>clearInterval(id)},[]);
  const state=e=>{const {start,end}=eventDateTimeUTC(e);return phase(start,end,now)};
  const running=events.filter(e=>state(e)==="now");
  const upcoming=events.filter(e=>state(e)==="future").sort((a,b)=>eventDateTimeUTC(a).start-eventDateTimeUTC(b).start);
  const past=events.filter(e=>e.in_history&&state(e)==="past").sort((a,b)=>eventDateTimeUTC(b).end-eventDateTimeUTC(a).end).slice(0,4);
  const bannerEvent = useMemo(() => upcoming.find((e) => e.is_banner) || null, [upcoming]);
  const featuredEvents = useMemo(
    () => upcoming.filter((e) => e.is_featured&&e.id!==bannerEvent?.id).sort((a, b) => (a.featured_order ?? 999) - (b.featured_order ?? 999)),
    [upcoming]
  );

  const isFiltering = search.trim() !== "" || selectedCategoryId !== null;
  const filteredUpcoming = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...running,...upcoming].filter((e) => {
      const matchesSearch = !q || e.title.toLowerCase().includes(q) || credits(e.fields_config).join(" ").toLowerCase().includes(q) || (e.description || "").toLowerCase().includes(q);
      const matchesCategory = !selectedCategoryId || e.category_id === selectedCategoryId;
      return matchesSearch && matchesCategory;
    });
  }, [upcoming,running, search, selectedCategoryId]);

  const shownIds = useMemo(() => new Set([bannerEvent?.id, ...featuredEvents.map((e) => e.id)].filter(Boolean)), [bannerEvent, featuredEvents]);
  const nextEvents = useMemo(() => upcoming.filter((e) => !shownIds.has(e.id)).slice(0, 6), [upcoming, shownIds]);

  if (loading) {
    return (
      <Card>
        <p style={{ color: COLORS.slate, fontSize: 14 }}>Cargando…</p>
      </Card>
    );
  }

  return (
    <div style={{ display: "grid", gap: 24 }}>
      {running.length>0&&document.getElementById("liveSpot")&&createPortal(<a className="liveSpot" href={running.length===1?"/eventos?event="+running[0].id:"/eventos"}><span/> {running.length>1?running.length+" eventos en curso":"En curso · "+running[0].title} ↗</a>,document.getElementById("liveSpot"))}
      {failed&&<p role="alert">No se pudo actualizar la agenda. <a href="/eventos">Consultar eventos</a></p>}
      {(running.length+upcoming.length>3||isFiltering) && <Card>
        <div style={{ position: "relative" }}>
          <Search size={15} style={{ position: "absolute", left: 11, top: 11, color: COLORS.slate }} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar eventos…" style={{ ...inputStyle, paddingLeft: 34, width: "100%" }} />
        </div>
        {categories.length > 0 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            <button
              onClick={() => setSelectedCategoryId(null)}
              style={{ ...ghostButtonStyle, padding: "6px 14px", fontSize: 12.5, ...(selectedCategoryId === null ? { background: "linear-gradient(135deg,#2F7D64,#1E2A44)", color: "#fff" } : {}) }}
            >
              Todas
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedCategoryId(c.id)}
                style={{ ...ghostButtonStyle, padding: "6px 14px", fontSize: 12.5, ...(selectedCategoryId === c.id ? { background: "linear-gradient(135deg,#2F7D64,#1E2A44)", color: "#fff" } : {}) }}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </Card>}

      {isFiltering ? (
        <div>
          <FieldLabel>Resultados ({filteredUpcoming.length})</FieldLabel>
          {filteredUpcoming.length === 0 ? (
            <p style={{ color: COLORS.slate, fontSize: 13.5, marginTop: 10 }}>No encontramos eventos que coincidan.</p>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16, marginTop: 12 }}>
              {filteredUpcoming.map((e) => (
                <EventHomeCard key={e.id} event={e} occupancy={occupancy} onSelectEvent={onSelectEvent} categoryName={categoryName(e.category_id)} />
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {running.length>0&&<section className="nowStage"><h3>En curso ahora</h3>{running.map(e=><article key={e.id}><div><a href={"/eventos?event="+e.id}>{e.title} ↗</a><Signature event={e}/></div><Timing event={e} period={eventDateTimeUTC(e)} time={now}/></article>)}</section>}
          {!!upcoming.length&&<div className="comingHead"><h3>Próximos eventos · {upcoming.length}</h3><a href="/eventos">Ver la agenda ↗</a></div>}
          {bannerEvent && <EventBanner event={bannerEvent} onSelectEvent={onSelectEvent} />}

          {featuredEvents.length > 0 && (
            <div>
              <FieldLabel>Eventos destacados</FieldLabel>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16, marginTop: 12 }}>
                {featuredEvents.map((e) => (
                  <EventHomeCard key={e.id} event={e} occupancy={occupancy} onSelectEvent={onSelectEvent} categoryName={categoryName(e.category_id)} />
                ))}
              </div>
            </div>
          )}

          {nextEvents.length > 0 && (
            <div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16, marginTop: 12 }}>
                {nextEvents.map((e) => (
                  <EventHomeCard key={e.id} event={e} occupancy={occupancy} onSelectEvent={onSelectEvent} categoryName={categoryName(e.category_id)} />
                ))}
              </div>
            </div>
          )}

          {!failed&&!upcoming.length&&!running.length&&<aside className="quietEvent"><Calendar size={26}/><div><strong>Próximas fechas por anunciar</strong><p>Recibe un aviso cuando se abran nuevas inscripciones.</p></div></aside>}
          {past.length > 0 && (
            <div>
              <FieldLabel>Así fue</FieldLabel>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 14, marginTop: 12 }}>
                {past.map((e) => (
                  <div key={e.id} onClick={() => location.assign("?view=archive#"+e.id)} style={{ cursor: "pointer", borderRadius: 16, overflow: "hidden", opacity: 0.92 }}>
                    {e.media_url ? (
                      <EventMedia url={e.media_url} type={e.media_type} aspectRatio="4:5" />
                    ) : (
                      <div style={{ aspectRatio: "4/5", background: "rgba(30,42,68,0.06)", borderRadius: 14 }} />
                    )}
                    <div style={{ padding: "8px 2px", fontSize: 12.5, color: COLORS.inkSoft, fontWeight: 600 }}>{e.title}</div><Signature event={e}/>
                  </div>
                ))}
              </div>
            </div>
          )}

          <InstitutionalSection settings={settings} />

          <div className="eventSubscribe"><button aria-expanded={signup} onClick={()=>showSignup(!signup)}>{signup?"Cerrar suscripción":"Avisarme de nuevos eventos"} {signup?"−":"↗"}</button>{signup&&<NewsletterSignup showToast={showToast}/>}</div>
        </>
      )}
    </div>
  );
}

function EventsPublicView({ showToast, focusEventId, archive }) {
  const [queryEvent,filterEvent]=useState("");
  const [events, setEvents] = useState([]);
  const [occupancy, setOccupancy] = useState({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {

    const { data: eventsData } = await supabase
      .from("events")
      .select("*").in("status",["open","closed"])
      .order("event_date", { ascending: true })
      .order("start_hour", { ascending: true });
    const { data: occData } = await supabase.from("public_event_occupancy").select("*");
    const map = {};
    (occData || []).forEach((row) => (map[row.event_id] = row.taken));
    if(eventsData)setEvents((eventsData || []).filter(e=>archive ? e.in_history && eventDateTimeUTC(e).end <= new Date() : (focusEventId && e.in_history) || eventDateTimeUTC(e).end > new Date()).sort((a,b)=>(archive?-1:1)*(eventDateTimeUTC(a).start-eventDateTimeUTC(b).start)));
    if(occData)setOccupancy(map);
    setLoading(false);
  }, []);

  // Solo refresca los cupos (sin recargar toda la lista de eventos ni
  // mostrar el spinner de carga), para mantener los números razonablemente
  // al día entre varias personas mirando la página al mismo tiempo.
  const refreshOccupancy = useCallback(async () => {
    const { data: occData } = await supabase.from("public_event_occupancy").select("*");
    const map = {};
    (occData || []).forEach((row) => (map[row.event_id] = row.taken));
    setOccupancy(map);
    return map;
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Refresco automático cada 20 segundos mientras la persona esté viendo
  // la sección de Eventos.
  useEffect(() => {
    const interval = setInterval(()=>{if(!document.hidden)load()}, 20000);
    window.addEventListener("focus",load);return () => {clearInterval(interval);window.removeEventListener("focus",load)};
  }, [load]);

  // Se llama justo antes de abrir el formulario de inscripción de un
  // evento: vuelve a consultar el cupo real en ese instante y dice si
  // todavía hay lugar, para no dejar a alguien llenando un formulario que
  // ya no tiene caso enviar.
  const recheckCapacity = useCallback(
    async (eventId) => {
      const freshMap = await refreshOccupancy();
      const event = events.find((e) => e.id === eventId);
      if (!event) return false;
      if (event.capacity == null) return true;
      const taken = freshMap[eventId] || 0;
      return taken < event.capacity;
    },
    [events, refreshOccupancy]
  );

  // Actualización optimista: en cuanto alguien se inscribe con éxito, se
  // incrementa su propio contador al instante, sin esperar el refresco
  // automático de 20 segundos.
  const handleRegistered = useCallback((eventId) => {
    setOccupancy((prev) => ({ ...prev, [eventId]: (prev[eventId] || 0) + 1 }));
  }, []);

  if (loading) {
    return (
      <Card>
        <p style={{ color: COLORS.slate, fontSize: 14 }}>Cargando eventos…</p>
      </Card>
    );
  }

  if(focusEventId&&!archive){
    const single=events.find(e=>e.id===focusEventId||e.fields_config?.slug===focusEventId);
    return <div style={{maxWidth:800,margin:"auto"}}><a href="?view=events">← Todos los eventos</a>{single?<EventCard key={single.id} event={single} occupancy={occupancy} showToast={showToast} isFocused onRecheckCapacity={recheckCapacity} onRegistered={handleRegistered}/>:<p>Este evento ya no está disponible. <a href="?view=archive">Consultar histórico</a></p>}</div>
  }
  if (events.length === 0) {
    return (
      <Card>
        <EmptyState icon={<Calendar size={28} color={COLORS.slate} />} title={archive?"Aún no hay eventos publicados en el histórico":"No hay eventos por ahora"} text="Vuelve a revisar más adelante." /><div className="gcEmptyEvents"><a href={archive?"/eventos":"/historico"}>{archive?"Ver próximos eventos":"Explorar el histórico"} →</a>{!archive&&<NewsletterSignup showToast={showToast}/>}</div>
      </Card>
    );
  }

  const matching=events.filter(e=>[e.title,e.location,e.description].join(" ").toLowerCase().includes(queryEvent.trim().toLowerCase()));
  const active=matching.filter(e=>eventDateTimeUTC(e).start<=new Date());
  const groups=archive?[["Histórico",matching]]:[["En curso ahora",active],["Próximos eventos",matching.filter(e=>!active.includes(e))]];
  return <><div className="gcFind"><input type="search" aria-label="Buscar evento" value={queryEvent} placeholder="Buscar por nombre o lugar" onChange={e=>filterEvent(e.target.value)}/><span>{matching.length} de {events.length}</span></div>{!matching.length&&<p>No hay coincidencias. Prueba otro lugar o título.</p>}{groups.map(([label,rows])=>rows.length?<section key={label}>
    {!archive&&<h2>{label}</h2>}
    <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(320px,100%),1fr))",gap:20,alignItems:"start" }}>
      {rows.map(event=><EventCard key={event.id} event={event} occupancy={occupancy} showToast={showToast} isFocused={archive&&event.id===location.hash.slice(1)} onRecheckCapacity={recheckCapacity} onRegistered={handleRegistered}/>)}
    </div></section>:null)}</>;
}

/* =========================================================================
   FORM VIEW (público)
========================================================================= */

function FormView({ topics, loadingTopics, showToast }) {
  const topicId=new URLSearchParams(window.location.search).get("topic");
  const [step,go]=useState(0),[grid,table]=useState(false);
  const advance=n=>{go(n);setTurnstileToken("");window.scrollTo(0,0)};
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [phone, setPhone] = useState("");
  const [phonePrefix, setPhonePrefix] = useState("+57");
  const [country, setCountry] = useState("");
  const [age, setAge] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [slots, setSlots] = useState(() => new Set());
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetCounter, setResetCounter] = useState(0);
  const requiresCaptcha = !!import.meta.env.VITE_TURNSTILE_SITE_KEY;

  // Modo cupos / inscripciones (Fase 5, #8): cuántos cupos ya están
  // ocupados por horario (slot_key -> cantidad), leído de la vista pública
  // agregada (sin datos personales de nadie más).
  const [occupancy, setOccupancy] = useState({});
  const [loadingOccupancy, setLoadingOccupancy] = useState(false);

  // Editar mi propia respuesta (Fase 5, #1): buscar una respuesta ya
  // enviada por correo, para precargarla y poder modificarla.
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupEmail, setLookupEmail] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [editingExisting, setEditingExisting] = useState(false);



  const selectedTopic = topics.find((t) => t.id === topicId);
  const fc = selectedTopic?.fields_config || { phone: "optional", age: "hidden", notes: "optional" };
  const effectiveCountry = country || selectedTopic?.base_country || "CO";
  const daysForGrid = useMemo(() => effectiveDays(selectedTopic), [selectedTopic]);
  const durationHours = Math.max(1, Number(selectedTopic?.duration_hours) || 1);
  const maxStartIdx = HOURS.length - durationHours;

  // El prefijo telefónico sigue al país elegido, pero el usuario puede
  // cambiarlo aparte (por ejemplo, vive en un país y tiene número de otro).
  const prefixTouchedRef = useRef(false);
  useEffect(() => {
    if (!prefixTouchedRef.current) setPhonePrefix(countryDial(effectiveCountry));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveCountry]);

  // Zona horaria automática (Fase 3): al cargar el asunto, si la persona
  // todavía no ha tocado el selector de país, se intenta adivinar su país
  // a partir de la zona horaria que reporta su navegador. Si no se puede
  // adivinar, o si la persona ya cambió el país manualmente, no se toca.
  const countryTouchedRef = useRef(false);
  useEffect(() => {
    if (countryTouchedRef.current || country) return;
    const guessed = guessCountryFromBrowser();
    if (guessed) setCountry(guessed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTopic]);

  const loadOccupancy = useCallback(async () => {
    if (!selectedTopic?.capacity_enabled) {
      setOccupancy({});
      return;
    }
    setLoadingOccupancy(true);
    const { data } = await supabase.from("public_slot_occupancy").select("slot_key, taken").eq("topic_id", selectedTopic.id);
    const map = {};
    (data || []).forEach((row) => (map[row.slot_key] = row.taken));
    setOccupancy(map);
    setLoadingOccupancy(false);
  }, [selectedTopic]);

  useEffect(() => {
    loadOccupancy();
  }, [loadOccupancy]);

  // Selección por bloques: si el asunto dura más de 1 hora, marcar una celda
  // marca/desmarca el bloque completo de `durationHours` horas consecutivas
  // que empieza en esa celda (recortado para no salirse de la grilla), en vez
  // de una sola hora suelta. Así la duración configurada sí se respeta al
  // diligenciar, no solo al calcular el reporte.
  //
  // En modo cupos (capacity_enabled), la selección es de UN SOLO horario:
  // clic en una celda reemplaza toda la selección anterior (no se acumula),
  // y si ese horario ya está lleno, el clic no hace nada.
  const toggleSlot = (day, hourIdx) => {
    const startIdx = Math.min(hourIdx, Math.max(0, maxStartIdx));
    const keys = Array.from({ length: durationHours }, (_, i) => slotKey(day, startIdx + i)).filter((k) => {
      const idx = Number(k.split("_")[1]);
      return idx >= 0 && idx < HOURS.length;
    });

    if (selectedTopic?.capacity_enabled) {
      const startKey = slotKey(day, startIdx);
      const taken = occupancy[startKey] || 0;
      const capacity = Number(selectedTopic.capacity_per_slot) || 0;
      const isFull = capacity > 0 && taken >= capacity;
      const alreadySelected = keys.every((k) => slots.has(k));
      if (isFull && !alreadySelected) return; // no dejar elegir un horario lleno
      setSlots(alreadySelected ? new Set() : new Set(keys));
      return;
    }

    setSlots((prev) => {
      const allOn = keys.every((k) => prev.has(k));
      const next = new Set(prev);
      keys.forEach((k) => (allOn ? next.delete(k) : next.add(k)));
      return next;
    });
  };

  const toggleColumn = (day) => {
    setSlots((prev) => {
      const keys = HOURS.map((_, i) => slotKey(day, i));
      const allOn = keys.every((k) => prev.has(k));
      const next = new Set(prev);
      keys.forEach((k) => (allOn ? next.delete(k) : next.add(k)));
      return next;
    });
  };

  const toggleRow = (hourIdx) => {
    setSlots((prev) => {
      const keys = daysForGrid.map((d) => slotKey(d.key, hourIdx));
      const allOn = keys.every((k) => prev.has(k));
      const next = new Set(prev);
      keys.forEach((k) => (allOn ? next.delete(k) : next.add(k)));
      return next;
    });
  };

  // Para el modo cupos: qué celdas ya están llenas (para deshabilitarlas
  // visualmente) y qué texto de ocupación mostrar en cada una ("3/10").
  const capacityFullKeys = useMemo(() => {
    if (!selectedTopic?.capacity_enabled) return new Set();
    const capacity = Number(selectedTopic.capacity_per_slot) || 0;
    if (capacity <= 0) return new Set();
    const full = new Set();
    Object.entries(occupancy).forEach(([key, taken]) => {
      if (taken >= capacity) full.add(key);
    });
    return full;
  }, [selectedTopic, occupancy]);

  const capacityLabels = useMemo(() => {
    if (!selectedTopic?.capacity_enabled) return {};
    const capacity = Number(selectedTopic.capacity_per_slot) || 0;
    const labels = {};
    daysForGrid.forEach((d) => {
      for (let i = 0; i <= maxStartIdx; i++) {
        const key = slotKey(d.key, i);
        const taken = occupancy[key] || 0;
        labels[key] = capacity > 0 ? `${taken}/${capacity}` : `${taken}`;
      }
    });
    return labels;
  }, [selectedTopic, occupancy, daysForGrid, maxStartIdx]);

  const phoneOk = fc.phone !== "required" || !!phone.trim();
  const ageOk = fc.age !== "required" || !!age;
  const notesOk = fc.notes !== "required" || !!notes.trim();

  const canSubmit =
    selectedTopic && name.trim() && /\S+@\S+\.\S+/.test(email) && slots.size > 0 &&
    acceptedTerms && phoneOk && ageOk && notesOk && (!requiresCaptcha || turnstileToken);

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    try {
      const fullPhone = fc.phone !== "hidden" && phone.trim() ? `${phonePrefix} ${phone.trim()}` : null;
      const res = await fetch(`${FUNCTIONS_URL}/submit-response`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
        body: JSON.stringify({
          topic_id: topicId,
          name: name.trim(),
          email: email.trim(),
          notes: fc.notes !== "hidden" ? notes.trim() || null : null,
          phone: fullPhone,
          country: effectiveCountry,
          age: fc.age !== "hidden" && age ? Number(age) : null,
          acceptedTerms,
          slots: Array.from(slots),
          turnstileToken,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          // Cupo lleno justo cuando iba a enviar: refresca la ocupación y
          // pide que elija otro horario, en vez de un error genérico.
          loadOccupancy();
          advance(1);
          setSlots(new Set());
        }
        throw new Error(json.error || "No se pudo enviar.");
      }
      advance(3);
      showToast(editingExisting ? "¡Listo! Actualizamos tu respuesta anterior." : "¡Gracias! Tu disponibilidad quedó registrada.");
      setName("");
      setEmail("");
      setNotes("");
      setPhone("");
      setAge("");
      setAcceptedTerms(false);
      setSlots(new Set());
      setTurnstileToken("");
      setResetCounter((c) => c + 1);
      setEditingExisting(false);
      setLookupOpen(false);
      loadOccupancy();
    } catch (e) {
      showToast(e.message || "No se pudo enviar. Revisa tu conexión e intenta de nuevo.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  // Editar mi propia respuesta (Fase 5, #1): busca una respuesta anterior
  // por asunto + correo y, si la encuentra, precarga el formulario.
  const handleLookup = async () => {
    if (!topicId || !/\S+@\S+\.\S+/.test(lookupEmail)) {
      showToast("Escribe el correo con el que respondiste antes.", "error");
      return;
    }
    setLookingUp(true);
    try {
      const res = await fetch(`${FUNCTIONS_URL}/lookup-response`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
        body: JSON.stringify({ topic_id: topicId, email: lookupEmail.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo buscar tu respuesta.");
      if (!json.found) {
        showToast("No encontramos una respuesta anterior con ese correo para este asunto.", "error");
        return;
      }
      const r = json.response;
      setName(r.name || "");
      setEmail(r.email || "");
      setPhone((r.phone || "").replace(/^\+\d+\s*/, ""));
      countryTouchedRef.current = true;
      setCountry(r.country || "");
      setAge(r.age ? String(r.age) : "");
      setNotes(r.notes || "");
      setSlots(new Set(r.slots || []));
      setAcceptedTerms(true);
      setEditingExisting(true);
      showToast("Cargamos tu respuesta anterior. Puedes modificarla y enviarla de nuevo.");
    } catch (e) {
      showToast(e.message || "No se pudo buscar tu respuesta.", "error");
    } finally {
      setLookingUp(false);
    }
  };

  if (!loadingTopics && topics.length === 0) {
    return (
      <Card>
        <EmptyState icon={<Calendar size={28} color={COLORS.slate} />} title="No hay asuntos abiertos" text="Por ahora no hay ninguna ronda de disponibilidad activa. Vuelve a intentarlo más tarde." />
      </Card>
    );
  }

  if(loadingTopics)return <p role="status">Buscando tu invitación…</p>;
  if(topicId===null)return <TopicList topics={topics}/>;
  if(!selectedTopic)return <PublicResultView key={topicId} topicId={topicId}/>;
  if(step===3)return <div className="topicList"><h2>Respuesta guardada</h2><p>Gracias por responder a «{selectedTopic.name}».</p><a href="/">Volver al inicio →</a></div>;
  const validDetails=!!name.trim()&&/^\S+@\S+\.\S+$/.test(email.trim())&&phoneOk&&ageOk&&notesOk;
  return (
    <div className="invitation">
      {termsOpen && <TermsModal onClose={() => setTermsOpen(false)} />}
      <aside><a href="?view=form">← Agenda</a><h1>{selectedTopic.name}</h1><Receipt target={selectedTopic.id} kind="topic"/>
      <ol>{["Tus datos","Horarios","Confirmación"].map((label,i)=><li aria-current={i===step?"step":undefined} key={label}>{label}</li>)}</ol>
      <p>{durationHours} h · {selectedTopic.specific_date||"Semana habitual"}</p>
      {step===0&&<>
        {selectedTopic?.description && (
          <p style={{ margin: "10px 0 0", fontSize: 13, color: COLORS.inkSoft, background: "rgba(255,255,255,0.4)", padding: "10px 12px", borderRadius: 10, whiteSpace: "pre-wrap" }}>{selectedTopic.description}</p>
        )}
        {selectedTopic?.mode === "specific_date" && selectedTopic?.specific_date && (
          <p style={{ margin: "10px 0 0", fontSize: 12.5, color: COLORS.moss, display: "flex", alignItems: "center", gap: 6 }}>
            <Calendar size={13} /> Este asunto es para una fecha específica: {new Date(`${selectedTopic.specific_date}T00:00:00`).toLocaleDateString("es-CO", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}. Por eso solo se habilita ese día en la grilla.
          </p>
        )}
        {selectedTopic?.capacity_enabled && (
          <p style={{ margin: "10px 0 0", fontSize: 12.5, color: COLORS.moss, display: "flex", alignItems: "center", gap: 6 }}>
            <Users size={13} /> Este es un asunto de inscripción con cupo limitado: elige un único horario disponible; si un horario ya está lleno, no podrás seleccionarlo.
          </p>
        )}

        <div style={{ marginTop: 12 }}>
          <button type="button" onClick={() => setLookupOpen((o) => !o)} style={{ background: "none", border: "none", padding: 0, color: COLORS.moss, textDecoration: "underline", cursor: "pointer", fontSize: 12.5 }}>
            {lookupOpen ? "Ocultar" : "¿Ya respondiste este asunto? Edita tu respuesta"}
          </button>
          {lookupOpen && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              <input value={lookupEmail} onChange={(e) => setLookupEmail(e.target.value)} placeholder="El correo con el que respondiste" type="email" style={{ ...inputStyle, flex: "1 1 220px" }} onKeyDown={(e) => e.key === "Enter" && handleLookup()} />
              <button onClick={handleLookup} disabled={lookingUp} style={{ ...ghostButtonStyle, opacity: lookingUp ? 0.6 : 1 }}>
                <Search size={14} /> {lookingUp ? "Buscando…" : "Buscar mi respuesta"}
              </button>
            </div>
          )}
        </div>
      </>}</aside>
      <div>
      {step===0&&<Card>
        <FieldLabel>Tus datos</FieldLabel>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre completo" style={{ ...inputStyle, flex: "1 1 220px" }} />
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo electrónico" type="email" style={{ ...inputStyle, flex: "1 1 220px" }} />
        </div>

        {/* País: independiente del teléfono, define la zona horaria de referencia de esta respuesta */}
        <div style={{ marginTop: 12 }}>
          <label style={{ display: "block", fontSize: 12, color: COLORS.slate, marginBottom: 5 }}>País (para ajustar tu disponibilidad a la zona horaria correcta)</label>
          <SelectBox value={effectiveCountry} onChange={(v) => { countryTouchedRef.current = true; setCountry(v); }} options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))} />
          {!countryTouchedRef.current && country && (
            <p style={{ margin: "5px 0 0", fontSize: 11.5, color: COLORS.slate }}>Detectamos tu país automáticamente según tu navegador — cámbialo si no es correcto.</p>
          )}
        </div>

        {fc.phone !== "hidden" && (
          <div style={{ marginTop: 12 }}>
            <label style={{ display: "block", fontSize: 12, color: COLORS.slate, marginBottom: 5 }}>Teléfono{fc.phone === "required" ? " *" : " (opcional)"}</label>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ flex: "0 0 128px" }}>
                <SelectBox
                  value={phonePrefix}
                  onChange={(v) => { prefixTouchedRef.current = true; setPhonePrefix(v); }}
                  options={DIAL_OPTIONS}
                />
              </div>
              <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d\s-]/g, ""))} placeholder="Número" type="tel" style={{ ...inputStyle, flex: "1 1 160px" }} />
            </div>
          </div>
        )}

        {fc.age !== "hidden" && (
          <div style={{ marginTop: 12 }}>
            <input value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, ""))} placeholder={`Edad${fc.age === "required" ? " *" : " (opcional)"}`} type="number" min="0" max="120" style={{ ...inputStyle, maxWidth: 140 }} />
          </div>
        )}

        {fc.notes !== "hidden" && (
          <div style={{ marginTop: 12 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>
              <MessageSquare size={13} /> Observación{fc.notes === "required" ? " (obligatoria)" : " (opcional)"}
            </label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej: solo puedo de forma virtual, o tengo un compromiso a partir de las 5pm…" rows={2} style={{ ...inputStyle, width: "100%", resize: "vertical", fontFamily: "Inter, sans-serif" }} />
          </div>
        )}
        <div className="stepActions"><button disabled={!validDetails} onClick={()=>advance(1)}>Elegir horarios →</button></div>
      </Card>}
      {step===1&&<Card>
        <FieldLabel>{selectedTopic?.capacity_enabled ? "Elige tu horario de inscripción" : "Marca los días y horas en que podrías reunirte"}</FieldLabel>
        <p>Hora de {COUNTRIES.find(c=>c.code===effectiveCountry)?.label||effectiveCountry}. {selectedTopic.capacity_enabled?"Elige un solo bloque. Las cifras indican ocupados y capacidad.":"Elige uno o varios bloques por día."}</p>
        <button className="switchGrid" onClick={()=>table(!grid)}>{grid?"Elegir por día":"Ver semana completa"}</button>
        {!grid?<DayPicker days={daysForGrid} duration={durationHours} toggle={toggleSlot} slots={slots} labels={capacityLabels} disabled={capacityFullKeys} single={selectedTopic.capacity_enabled}/>:<AvailabilityGrid
          days={daysForGrid}
          selected={slots}
          onToggleCell={toggleSlot}
          onToggleColumn={toggleColumn}
          onToggleRow={toggleRow}
          mode="edit"
          singleSelect={!!selectedTopic?.capacity_enabled}
          disabledKeys={capacityFullKeys}
          cellLabels={selectedTopic?.capacity_enabled ? capacityLabels : null}
        />}
        <Summary days={daysForGrid} slots={slots}/>
        <div className="stepActions"><button onClick={()=>advance(0)}>Atrás</button><button disabled={!slots.size||loadingOccupancy} onClick={()=>advance(2)}>Revisar →</button></div>
      </Card>}
      {step===2&&<Card><FieldLabel>Revisa tu respuesta</FieldLabel><p>{name} · {email}</p><p>Hora de {COUNTRIES.find(c=>c.code===effectiveCountry)?.label||effectiveCountry}</p>
        <Summary days={daysForGrid} slots={slots}/>
        <button className="switchGrid" disabled={submitting} onClick={()=>advance(1)}>Cambiar horarios</button>

        <label style={{ display: "flex", alignItems: "flex-start", gap: 8, marginTop: 16, fontSize: 12.8, color: COLORS.inkSoft }}>
          <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} style={{ marginTop: 2 }} />
          <span>
            He leído y acepto el <button type="button" onClick={() => setTermsOpen(true)} style={{ background: "none", border: "none", padding: 0, color: COLORS.moss, textDecoration: "underline", cursor: "pointer", fontSize: "inherit" }}>tratamiento de mis datos personales</button> para coordinar este horario.
          </span>
        </label>

        <TurnstileWidget onToken={setTurnstileToken} resetSignal={resetCounter} />

        <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 14 }}>
          <button onClick={handleSubmit} disabled={!canSubmit || submitting} style={{ ...primaryButtonStyle, opacity: !canSubmit || submitting ? 0.5 : 1, cursor: !canSubmit || submitting ? "not-allowed" : "pointer", padding: "11px 22px", fontSize: 14.5 }}>
            {submitting ? "Enviando…" : "Enviar disponibilidad"}
          </button>

        </div>
      </Card>}</div>
    </div>
  );
}

/* ---------------------------- modal: crear asunto ---------------------------- */

function FieldModeSelector({ label, value, onChange }) {
  const options = [
    { v: "hidden", label: "Ocultar" },
    { v: "optional", label: "Opcional" },
    { v: "required", label: "Obligatorio" },
  ];
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>{label}</div>
      <div style={{ display: "flex", gap: 6 }}>
        {options.map((o) => (
          <button key={o.v} onClick={() => onChange(o.v)} style={{ flex: 1, padding: "7px 8px", borderRadius: 9, border: `1px solid ${COLORS.glassBorder}`, fontSize: 12, fontWeight: 600, cursor: "pointer", background: value === o.v ? "#21211f" : "rgba(255,255,255,0.4)", color: value === o.v ? "#fff" : COLORS.ink }}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function NewTopicModal({ onCreate, onClose }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [country, setCountry] = useState("CO");
  const [phoneMode, setPhoneMode] = useState("optional");
  const [ageMode, setAgeMode] = useState("hidden");
  const [notesMode, setNotesMode] = useState("optional");
  const [topicMode, setTopicMode] = useState("weekly"); // 'weekly' | 'specific_date'
  const [specificDate, setSpecificDate] = useState("");
  const [durationHours, setDurationHours] = useState(1);
  const [capacityEnabled, setCapacityEnabled] = useState(false);
  const [capacityPerSlot, setCapacityPerSlot] = useState(10);
  const [saving, setSaving] = useState(false);

  // Plantillas reutilizables (Fase 3): guardan país, campos, duración y
  // descripción para no tener que reconfigurar todo cada vez que se crea
  // un asunto parecido a uno anterior.
  const [templates, setTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [templateName, setTemplateName] = useState("");

  useEffect(() => {
    supabase
      .from("topic_templates")
      .select("*")
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        setTemplates(data || []);
        setLoadingTemplates(false);
      });
  }, []);

  const applyTemplate = (id) => {
    setSelectedTemplateId(id);
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    setDescription(t.description || "");
    setCountry(t.base_country || "CO");
    const fc = t.fields_config || {};
    setPhoneMode(fc.phone || "optional");
    setAgeMode(fc.age || "hidden");
    setNotesMode(fc.notes || "optional");
    setDurationHours(t.duration_hours || 1);
  };

  const deleteSelectedTemplate = async () => {
    const t = templates.find((x) => x.id === selectedTemplateId);
    if (!t) return;
    const confirmed = window.confirm(`¿Eliminar la plantilla "${t.name}"? Esto no afecta a los asuntos ya creados con ella.`);
    if (!confirmed) return;
    await supabase.from("topic_templates").delete().eq("id", t.id);
    setTemplates((prev) => prev.filter((x) => x.id !== t.id));
    setSelectedTemplateId("");
  };

  const handleCreate = async () => {
    if (!name.trim()) return;
    if (topicMode === "specific_date" && !specificDate) return;
    if (saveAsTemplate && !templateName.trim()) return;
    setSaving(true);
    const fields_config = { phone: phoneMode, age: ageMode, notes: notesMode };
    if (saveAsTemplate && templateName.trim()) {
      const { data: newTemplate } = await supabase
        .from("topic_templates")
        .insert({
          name: templateName.trim(),
          description: description.trim() || null,
          base_country: country,
          fields_config,
          duration_hours: Math.max(1, Number(durationHours) || 1),
        })
        .select()
        .single();
      if (newTemplate) setTemplates((prev) => [...prev, newTemplate]);
    }
    await onCreate({
      name,
      description,
      base_country: country,
      fields_config,
      mode: topicMode,
      specific_date: specificDate || null,
      duration_hours: Math.max(1, Number(durationHours) || 1),
      capacity_enabled: capacityEnabled,
      capacity_per_slot: capacityEnabled ? Math.max(1, Number(capacityPerSlot) || 1) : null,
    });
    setSaving(false);
  };

  return (
    <ModalOverlay onClose={onClose}>
      <FieldLabel>Nuevo asunto</FieldLabel>
      <p style={{ fontSize: 13, color: COLORS.inkSoft, margin: "4px 0 14px" }}>Define el nombre, la zona horaria de referencia y qué datos adicionales pedir a quienes respondan.</p>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Nombre del asunto</div>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Semillero de investigación en IA" style={{ ...inputStyle, width: "100%" }} />
      </div>

      {!loadingTemplates && templates.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Empezar desde una plantilla (opcional)</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <SelectBox
              value={selectedTemplateId}
              onChange={applyTemplate}
              options={[{ value: "", label: "Sin plantilla — en blanco" }, ...templates.map((t) => ({ value: t.id, label: t.name }))]}
            />
            {selectedTemplateId && (
              <button type="button" title="Eliminar esta plantilla" onClick={deleteSelectedTemplate} style={{ ...iconButtonStyle, color: COLORS.alert }}>
                <Trash2 size={15} />
              </button>
            )}
          </div>
          <p style={{ fontSize: 11.5, color: COLORS.slate, margin: "5px 0 0" }}>Precarga país, campos, duración y descripción; el nombre del asunto y la fecha las escribes tú cada vez.</p>
        </div>
      )}

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Descripción del asunto (opcional, se muestra a quien diligencia y se incluye en el reporte final)</div>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ej: Reunión de seguimiento del proyecto X, se espera que dure entre 1 y 2 horas…" rows={3} style={{ ...inputStyle, width: "100%", resize: "vertical", fontFamily: "Inter, sans-serif" }} />
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>País base (define la zona horaria de referencia del mapa de calor)</div>
        <SelectBox value={country} onChange={setCountry} options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))} />
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Modo del asunto</div>
        <div style={{ display: "flex", gap: 6 }}>
          <button onClick={() => setTopicMode("weekly")} style={{ flex: 1, padding: "8px 10px", borderRadius: 9, border: `1px solid ${COLORS.glassBorder}`, fontSize: 12.5, fontWeight: 600, cursor: "pointer", background: topicMode === "weekly" ? "#21211f" : "rgba(255,255,255,0.4)", color: topicMode === "weekly" ? "#fff" : COLORS.ink }}>
            Semana genérica
          </button>
          <button onClick={() => setTopicMode("specific_date")} style={{ flex: 1, padding: "8px 10px", borderRadius: 9, border: `1px solid ${COLORS.glassBorder}`, fontSize: 12.5, fontWeight: 600, cursor: "pointer", background: topicMode === "specific_date" ? "#21211f" : "rgba(255,255,255,0.4)", color: topicMode === "specific_date" ? "#fff" : COLORS.ink }}>
            Fecha específica
          </button>
        </div>
        <p style={{ fontSize: 11.5, color: COLORS.slate, margin: "6px 0 0" }}>
          {topicMode === "weekly"
            ? "Se muestra una semana sin fecha real (Lunes a Domingo); sirve para encontrar un horario recurrente."
            : "El formulario solo habilitará el día de la semana que corresponda a la fecha elegida."}
        </p>
        {topicMode === "specific_date" && (
          <input type="date" value={specificDate} onChange={(e) => setSpecificDate(e.target.value)} style={{ ...inputStyle, width: "100%", marginTop: 8 }} />
        )}
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Duración de cada reunión (horas continuas)</div>
        <input type="number" min={1} max={12} value={durationHours} onChange={(e) => setDurationHours(e.target.value.replace(/\D/g, ""))} style={{ ...inputStyle, maxWidth: 100 }} />
      </div>

      <div style={{ marginBottom: 12, padding: 12, borderRadius: 12, background: "rgba(122,169,255,0.08)", border: "1px solid rgba(122,169,255,0.25)" }}>
        <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12.5, color: COLORS.inkSoft, marginBottom: capacityEnabled ? 10 : 0 }}>
          <input type="checkbox" checked={capacityEnabled} onChange={(e) => setCapacityEnabled(e.target.checked)} style={{ marginTop: 2 }} />
          <span>
            <strong>Modo cupos / inscripciones</strong> — úsalo para cursos, eventos o talleres con horarios de cupo limitado. En vez de "marca todas tus horas disponibles", cada persona elige UN solo horario para inscribirse, y ese horario deja de estar disponible cuando se llena.
          </span>
        </label>
        {capacityEnabled && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 12.5, color: COLORS.inkSoft }}>Cupos por horario:</span>
            <input type="number" min={1} value={capacityPerSlot} onChange={(e) => setCapacityPerSlot(e.target.value.replace(/\D/g, ""))} style={{ ...inputStyle, maxWidth: 90 }} />
          </div>
        )}
      </div>

      <FieldModeSelector label="Teléfono" value={phoneMode} onChange={setPhoneMode} />
      <FieldModeSelector label="Edad" value={ageMode} onChange={setAgeMode} />
      <FieldModeSelector label="Observación" value={notesMode} onChange={setNotesMode} />

      <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 10 }}>
        <input type="checkbox" checked={saveAsTemplate} onChange={(e) => setSaveAsTemplate(e.target.checked)} style={{ marginTop: 2 }} />
        <span>Guardar esta configuración (país, campos, duración, descripción) como plantilla reutilizable para futuros asuntos</span>
      </label>
      {saveAsTemplate && (
        <input value={templateName} onChange={(e) => setTemplateName(e.target.value)} placeholder="Nombre de la plantilla (ej: Reunión semanal de equipo)" style={{ ...inputStyle, width: "100%", marginBottom: 12 }} />
      )}

      <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
        <button
          onClick={handleCreate}
          disabled={saving || !name.trim() || (topicMode === "specific_date" && !specificDate) || (saveAsTemplate && !templateName.trim())}
          style={{ ...primaryButtonStyle, opacity: saving || !name.trim() || (topicMode === "specific_date" && !specificDate) || (saveAsTemplate && !templateName.trim()) ? 0.6 : 1 }}
        >
          <Check size={15} /> {saving ? "Creando…" : "Crear asunto"}
        </button>
        <button onClick={onClose} style={ghostButtonStyle}>Cancelar</button>
      </div>
    </ModalOverlay>
  );
}

/* ---------------------------- modal: cerrar asunto ---------------------------- */

function CloseTopicModal({topic,responses,contacts,rankedWindows,durationHours,onConfirm,onClose}){
 const offset=countryOffset(topic.base_country);
 const suggestions=rankedWindows.slice(0,5).map(w=>({...w,start:meetingOccurrence(topic,w.day,w.hourIdx,durationHours).start}));
 const existing=Date.parse(topic.meeting_start)>Date.now()?topic.meeting_start:null;
 const [time,change]=useState(()=>existing?wall(existing,offset):suggestions.length?wall(suggestions[0].start,offset):"");
 const [busy,setBusy]=useState(false),[edited,setRoom]=useState(null);
 const saved=useRoom("topic",topic.id,topic.meeting_start);
 const room=edited??saved??"";
 const [mode,choose]=useState(contacts.length?(topic.meeting_start?"some":"all"):"none"),[list,setList]=useState([]);
 const recipients=mode==="all"?contacts:mode==="none"?[]:list;
 const starts=instant(time,offset);
 const valid=Date.parse(starts)>Date.now()&&(mode!=="some"||list.length)&&saved!=null;
 async function confirmTime(){
 if(!valid||busy)return;
 setBusy(true);
 try{await onConfirm(recipients,{starts,room})}finally{setBusy(false)}
 }
 return (<ModalOverlay onClose={()=>{if(!busy)onClose()}}>
 <FieldLabel>{topic.meeting_start?"Actualizar reunión":"Definir horario definitivo"} · {topic.name}</FieldLabel>
 <p>Elige una sugerencia o escribe otra fecha y hora. La reunión dura {durationHours} h.</p>
 <div style={{display:"grid",gap:6}}>{suggestions.map((w,i)=>
 <button key={i} style={{...ghostButtonStyle,whiteSpace:"normal",textAlign:"left",border:wall(w.start,offset)===time?"2px solid #e77421":undefined}} aria-pressed={wall(w.start,offset)===time} onClick={()=>change(wall(w.start,offset))}>
 {pretty(w.start,offset)} · {w.count}/{responses.length} disponibles</button>)}</div>
 <MeetingFields {...{time,change,room,setRoom,offset}} zone={countryLabel(topic.base_country)}/>
 {saved===undefined&&<p role="alert">No se pudo recuperar el enlace. Vuelve a abrir esta ventana.</p>}
 {topic.meeting_start&&<p>Vuelve a elegir los destinatarios. Esta lista sustituye la anterior para los próximos recordatorios.</p>}
 <label>Avisos y recordatorios
 <select style={inputStyle} value={mode} onChange={e=>choose(e.target.value)}>
 <option value="all">Invitados y personas que respondieron ({contacts.length})</option>
 <option value="some">Elegir participantes</option>
 <option value="none">Solo reporte interno</option>
 </select></label>
 {mode==="some"&&<div style={{maxHeight:160,overflow:"auto"}}>{contacts.map(email=><label key={email} style={{display:"block"}}><input type="checkbox" checked={list.includes(email)} onChange={e=>setList(e.target.checked?[...list,email]:list.filter(x=>x!==email))}/> {email}</label>)}</div>}
 <p>Se cerrará la recepción de respuestas. {recipients.length?("Se enviará la fecha"+(room?" y el enlace":"")+" a "+recipients.length+" participante(s)."):"No se avisará a participantes."}</p>
 <button style={{...primaryButtonStyle,opacity:busy||!valid?0.5:1}} disabled={busy||!valid} onClick={confirmTime}>{busy?"Guardando…":recipients.length?"Confirmar y notificar":"Confirmar sin avisar"}</button>
 <button disabled={busy} style={ghostButtonStyle} onClick={onClose}>Cancelar</button>
 </ModalOverlay>
  );
}

/* =========================================================================
   HISTORY VIEW (matriz histórica, solo admin)
========================================================================= */

const histCellStyle = { padding: "7px 9px", borderBottom: "1px solid rgba(255,255,255,0.4)", whiteSpace: "nowrap" };

function HistoryView({ onBack }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [onlyClosed, setOnlyClosed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("responses").select("*, topic:topics(name, status)").order("created_at", { ascending: false });
    if (!error) setRows(data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    let r = rows;
    if (onlyClosed) r = r.filter((x) => x.topic?.status === "closed");
    const q = search.trim().toLowerCase();
    if (q) r = r.filter((x) => x.name.toLowerCase().includes(q) || x.email.toLowerCase().includes(q) || (x.topic?.name || "").toLowerCase().includes(q));
    return r;
  }, [rows, search, onlyClosed]);

  const exportAll = () => {
    downloadCSVFile(
      "historial_agendate.csv",
      ["asunto", "estado_asunto", "fecha", "nombre", "correo", "telefono", "pais", "edad", "observacion"],
      filtered.map((r) => [r.topic?.name || "", r.topic?.status === "closed" ? "cerrado" : "abierto", new Date(r.created_at).toLocaleString("es-CO"), r.name, r.email, r.phone || "", countryLabel(r.country), r.age || "", r.notes || ""])
    );
  };

  return (
    <Card>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button onClick={onBack} style={iconButtonStyle}><ArrowLeft size={18} /></button>
          <FieldLabel noMargin>Historial completo de datos recolectados</FieldLabel>
        </div>
        <button onClick={exportAll} style={ghostButtonStyle}><Download size={15} /> Exportar todo (CSV)</button>
      </div>
      <p style={{ fontSize: 13, color: COLORS.inkSoft, margin: "6px 0 14px" }}>
        Todas las respuestas de todos los asuntos. Esta información solo es visible para ti como administrador.
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
        <div style={{ position: "relative", flex: "1 1 260px" }}>
          <Search size={15} style={{ position: "absolute", left: 11, top: 11, color: COLORS.slate }} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre, correo o asunto…" style={{ ...inputStyle, paddingLeft: 34, width: "100%" }} />
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
          <input type="checkbox" checked={onlyClosed} onChange={(e) => setOnlyClosed(e.target.checked)} /> Solo asuntos cerrados
        </label>
      </div>
      {loading ? (
        <p style={{ color: COLORS.slate }}>Cargando…</p>
      ) : (
        <div style={{ overflowX: "auto", borderRadius: 14, border: "1px solid rgba(255,255,255,0.5)" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
            <thead>
              <tr>
                {["Asunto", "Estado", "Fecha", "Nombre", "Correo", "Teléfono", "País", "Edad", "Observación"].map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "8px 9px", borderBottom: "1px solid rgba(255,255,255,0.6)", color: COLORS.inkSoft, background: "rgba(255,255,255,0.3)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td style={histCellStyle}>{r.topic?.name}</td>
                  <td style={histCellStyle}>{r.topic?.status === "closed" ? "Cerrado" : "Abierto"}</td>
                  <td style={histCellStyle}>{new Date(r.created_at).toLocaleString("es-CO")}</td>
                  <td style={histCellStyle}>{r.name}</td>
                  <td style={histCellStyle}>{r.email}</td>
                  <td style={histCellStyle}>{r.phone || "—"}</td>
                  <td style={histCellStyle}>{r.country ? countryLabel(r.country) : "—"}</td>
                  <td style={histCellStyle}>{r.age || "—"}</td>
                  <td style={histCellStyle}>{r.notes || "—"}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={9} style={{ padding: 14, color: COLORS.slate }}>Sin datos.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/* =========================================================================
   ADMINS PANEL (Fase 5, #5 — múltiples administradores con roles)
========================================================================= */

function AdminsPanel({ onBack, session, isViewer, showToast }) {
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState("agenda_viewer");
  const [saving, setSaving] = useState(false);

  const callManageAdmin = useCallback(
    async (payload) => {
      const res = await fetch(`${FUNCTIONS_URL}/manage-admin-role`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error");
      return json;
    },
    [session]
  );

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    try {
      const json = await callManageAdmin({ action: "list" });
      setAdmins(json.admins || []);
    } catch (e) {
      showToast(e.message || "No se pudo cargar la lista de administradores.", "error");
    } finally {
      setLoading(false);
    }
  }, [callManageAdmin, showToast]);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const handleAdd = async () => {
    if (!/\S+@\S+\.\S+/.test(newEmail)) {
      showToast("Correo inválido.", "error");
      return;
    }
    setSaving(true);
    try {
      await callManageAdmin({ action: "set_role", email: newEmail.trim(), role: newRole });
      setNewEmail("");
      showToast("Rol asignado.");
      loadAdmins();
    } catch (e) {
      showToast(e.message || "No se pudo asignar el rol.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleChangeRole = async (email, role) => {
    try {
      await callManageAdmin({ action: "set_role", email, role });
      showToast("Rol actualizado.");
      loadAdmins();
    } catch (e) {
      showToast(e.message || "No se pudo actualizar el rol.", "error");
    }
  };

  const handleRemove = async (email) => {
    const confirmed = window.confirm(`¿Quitarle el rol de administrador a ${email}? (esto no borra su cuenta, solo su acceso a Gestiona con Cristian)`);
    if (!confirmed) return;
    try {
      await callManageAdmin({ action: "remove", email });
      showToast("Administrador removido.");
      loadAdmins();
    } catch (e) {
      showToast(e.message || "No se pudo remover.", "error");
    }
  };

  return (
    <Card>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button onClick={onBack} style={iconButtonStyle}><ArrowLeft size={18} /></button>
        <FieldLabel noMargin>Administradores</FieldLabel>
      </div>
      <p style={{ fontSize: 13, color: COLORS.inkSoft, margin: "6px 0 14px" }}>
        Asigna un equipo a cada cuenta. La edición permite gestionar registros y enviar correos. Solo la administración general puede cambiar permisos.

      </p>

      {!isViewer && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 16, padding: 12, borderRadius: 12, background: "rgba(255,255,255,0.35)" }}>
          <input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="correo@ejemplo.com (debe existir ya en Authentication > Users)" style={{ ...inputStyle, flex: "1 1 260px" }} />
          <SelectBox value={newRole} onChange={setNewRole} options={teamRoles} />
          <button onClick={handleAdd} disabled={saving} style={{ ...primaryButtonStyle, opacity: saving ? 0.6 : 1 }}><UserPlus size={15} /> Asignar rol</button>
        </div>
      )}

      {loading ? (
        <p style={{ color: COLORS.slate, fontSize: 14 }}>Cargando…</p>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {admins.map((a) => (
            <div key={a.user_id} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "9px 12px", borderRadius: 10, background: "rgba(255,255,255,0.35)" }}>
              <span style={{ flex: "1 1 220px", fontSize: 13.5 }}>{a.email}</span>
              {isViewer || a.user_id===session.user.id ? (
                <span style={{ fontSize: 12, fontFamily: "IBM Plex Mono, monospace", color: COLORS.slate }}>{teamRoles.find(r=>r.value===a.role)?.label || "Sin acceso"} · Tú</span>
              ) : (
                <>
                  <SelectBox placeholder="Sin acceso" value={a.role} onChange={(v) => handleChangeRole(a.email, v)} options={teamRoles} />
                  <button title="Quitar acceso de administrador" onClick={() => handleRemove(a.email)} style={{ ...iconButtonStyle, color: COLORS.alert }}><Trash2 size={15} /></button>
                </>
              )}
            </div>
          ))}
          {admins.length === 0 && <p style={{ fontSize: 13, color: COLORS.slate }}>No hay administradores registrados.</p>}
        </div>
      )}
    </Card>
  );
}

/* =========================================================================
   EVENTOS — panel admin (Fase 7)
========================================================================= */

function EventFormModal({ initial, onSave, onClose }) {
  const [title, setTitle] = useState(initial?.title || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [location, setLocation] = useState(initial?.location || "");
  const [organizer, setOrganizer] = useState(initial?.organizer || "");
  const [mediaUrl, setMediaUrl] = useState(initial?.media_url || "");
  const [mediaType, setMediaType] = useState(initial?.media_type || "image");
  const [mediaAspectRatio, setMediaAspectRatio] = useState(initial?.media_aspect_ratio || "auto");
  const [infoUrl, setInfoUrl] = useState(initial?.info_url || "");
  const initialSocial = initial?.social_links || {};
  const [socialLinks, setSocialLinks] = useState({
    facebook: initialSocial.facebook || "",
    instagram: initialSocial.instagram || "",
    tiktok: initialSocial.tiktok || "",
    youtube: initialSocial.youtube || "",
    x: initialSocial.x || "",
    website: initialSocial.website || "",
  });
  const [roles, setRoles] = useState(() => (Array.isArray(initial?.roles) && initial.roles.length > 0 ? initial.roles.map((r) => ({ category: r.category, namesText: (r.names || []).join(", ") })) : []));
  const [baseCountry, setBaseCountry] = useState(initial?.base_country || "CO");
  const [eventDate, setEventDate] = useState(initial?.event_date || "");
  const [startHour, setStartHour] = useState(initial?.start_hour ?? 9);
  const [durationHours, setDurationHours] = useState(initial?.duration_hours ?? 1);
  const [capacity, setCapacity] = useState(initial?.capacity ?? "");
  const [status, setStatus] = useState(initial?.status || "draft");
  const [invitation,setInvitation]=useState(initial?.fields_config?.invitation||"");
  const [instructions,setInstructions]=useState(initial?.fields_config?.instructions||"");
  const [slug,slugSet]=useState(initial?.fields_config?.slug||"");
  const [gallery,photos]=useState((initial?.fields_config?.gallery||[]).join("\n"));
  const [question,ask]=useState(initial?.fields_config?.question||"");
  const [participation,participate]=useState({type:"",owner:"",roles:[],stream:"",broadcast:false,...initial?.fields_config?.participation});
  const [color,tint]=useState(initial?.fields_config?.color||"#ff791b");
  const initialFc = initial?.fields_config || { phone: "optional", age: "hidden", document_id: "hidden", notes: "hidden" };
  const [phoneMode, setPhoneMode] = useState(initialFc.phone || "optional");
  const [ageMode, setAgeMode] = useState(initialFc.age || "hidden");
  const [documentMode, setDocumentMode] = useState(initialFc.document_id || "hidden");
  const [notesMode, setNotesMode] = useState(initialFc.notes || "hidden");
  const [saving, setSaving] = useState(false);

  // Categorías (Fase D): se cargan las existentes y se puede crear una
  // nueva sobre la marcha, sin salir del formulario.
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState(initial?.category_id || "");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  useEffect(() => {
    supabase
      .from("event_categories")
      .select("*")
      .order("name", { ascending: true })
      .then(({ data }) => setCategories(data || []));
  }, []);

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    const { data, error } = await supabase.from("event_categories").insert({ name: newCategoryName.trim() }).select().single();
    if (error) {
      // Puede que ya exista con ese nombre exacto (unique) — se busca y se usa esa.
      const { data: existing } = await supabase.from("event_categories").select("*").eq("name", newCategoryName.trim()).maybeSingle();
      if (existing) {
        setCategories((prev) => (prev.some((c) => c.id === existing.id) ? prev : [...prev, existing]));
        setCategoryId(existing.id);
      }
    } else if (data) {
      setCategories((prev) => [...prev, data]);
      setCategoryId(data.id);
    }
    setNewCategoryName("");
    setCreatingCategory(false);
  };

  const addRole = () => setRoles((prev) => [...prev, { category: "", namesText: "" }]);
  const updateRole = (idx, patch) => setRoles((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  const removeRole = (idx) => setRoles((prev) => prev.filter((_, i) => i !== idx));

  const handleSave = async () => {
    if (!title.trim() || !eventDate) return;
    if(["host","partner"].includes(participation.type)&&!participation.owner.trim())return alert("Escribe el nombre del responsable del evento.");
    if(participation.type==="partner"&&!participation.roles.length)return alert("Elige cómo participas en el evento.");
    if((participation.stream||participation.broadcast)&&!/^https:\/\/[^\s]+$/i.test(participation.stream))return alert("Añade un enlace público HTTPS válido o desactiva la transmisión.");
    setSaving(true);
    const cleanRoles = roles
      .filter((r) => r.category.trim() && r.namesText.trim())
      .map((r) => ({ category: r.category.trim(), names: r.namesText.split(",").map((n) => n.trim()).filter(Boolean) }));
    const cleanSocial = Object.fromEntries(Object.entries(socialLinks).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));
    await onSave({
      title: title.trim(),
      description: description.trim() || null,
      location: location.trim() || null,
      organizer: organizer.trim() || null,
      roles: cleanRoles,
      category_id: categoryId || null,
      media_url: mediaUrl.trim() || null,
      media_type: mediaUrl.trim() ? mediaType : null,
      media_aspect_ratio: mediaAspectRatio,
      info_url: infoUrl.trim() || null,
      social_links: cleanSocial,
      base_country: baseCountry,
      event_date: eventDate,
      start_hour: Number(startHour),
      duration_hours: Math.max(0.5, Number(durationHours) || 1),
      capacity: capacity === "" ? null : Math.max(1, Number(capacity)),
      status,
      fields_config: { phone: phoneMode, age: ageMode, document_id: documentMode, notes: question&&notesMode==="hidden"?"optional":notesMode, slug,question,color,invitation,instructions,participation:{...participation,owner:["host","partner"].includes(participation.type)?participation.owner.trim():"",roles:participation.type==="partner"?participation.roles:[]},gallery:gallery.split(/\r?\n/).map(x=>x.trim()).filter(x=>/^https:\/\//i.test(x)).slice(0,12) },
    });
    setSaving(false);
  };

  return (
    <ModalOverlay onClose={onClose}>
      <div className="studio"><label>Enlace personalizado · ?event={slug||"identificador automático"}<input value={slug} maxLength={65} placeholder="encuentro-de-gestion" onChange={e=>slugSet(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g,"-"))}/></label>
      <ParticipationFields value={participation} onChange={participate}/>
      <label>Color del evento<input type="color" value={color} onChange={e=>tint(e.target.value)}/></label>
      <label>Galería · hasta 12 imágenes HTTPS, una por línea<textarea rows={2} value={gallery} onChange={e=>photos(e.target.value)}/></label>
      <label>Mensaje de invitación<textarea maxLength={500} value={invitation} onChange={e=>setInvitation(e.target.value)}/></label>
      <label>Indicaciones para el boleto<textarea maxLength={350} value={instructions} onChange={e=>setInstructions(e.target.value)}/></label>
      <label>Pregunta personalizada para el campo Observación<input maxLength={160} value={question} onChange={e=>ask(e.target.value)}/></label></div>
      <FieldLabel>{initial?.id ? "Editar evento" : "Nuevo evento"}</FieldLabel>
      <p style={{ fontSize: 13, color: COLORS.inkSoft, margin: "4px 0 14px" }}>Un curso, taller o charla con fecha y hora fija. Tú decides cuándo mostrarlo y si acepta inscripciones.</p>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Título</div>
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej: Taller de fotografía para principiantes" style={{ ...inputStyle, width: "100%" }} />
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Categoría (para los filtros del Home)</div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <SelectBox
            value={categoryId}
            onChange={setCategoryId}
            placeholder="Sin categoría"
            options={[{ value: "", label: "Sin categoría" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
          />
          {!creatingCategory ? (
            <button onClick={() => setCreatingCategory(true)} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5 }}><Plus size={13} /> Nueva categoría</button>
          ) : (
            <>
              <input value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder="Ej: Talleres" style={{ ...inputStyle, flex: "1 1 160px" }} onKeyDown={(e) => e.key === "Enter" && handleCreateCategory()} />
              <button onClick={handleCreateCategory} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5 }}><Check size={13} /> Crear</button>
              <button onClick={() => { setCreatingCategory(false); setNewCategoryName(""); }} style={iconButtonStyle}><X size={15} /></button>
            </>
          )}
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Descripción</div>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} style={{ ...inputStyle, width: "100%", resize: "vertical", fontFamily: "Inter, sans-serif" }} />
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Lugar</div>
        <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Ej: Salón 302, Calle 45 #12-30, o un enlace de videollamada" style={{ ...inputStyle, width: "100%" }} />
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Organizador / tallerista / ponente (campo simple, opcional)</div>
        <input value={organizer} onChange={(e) => setOrganizer(e.target.value)} placeholder="Ej: Cristian Cortés" style={{ ...inputStyle, width: "100%" }} />
        <p style={{ fontSize: 11, color: COLORS.slate, margin: "4px 0 0" }}>Si necesitas varias categorías (conferencista, artista, organiza, patrocina...) usa "Roles" más abajo — reemplaza a este campo cuando lo llenes.</p>
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6, fontWeight: 600 }}>Roles y participantes (opcional)</div>
        <div style={{ display: "grid", gap: 8 }}>
          {roles.map((r, idx) => (
            <div key={idx} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                list="role-suggestions"
                value={r.category}
                onChange={(e) => updateRole(idx, { category: e.target.value })}
                placeholder="Categoría (ej: Conferencista)"
                style={{ ...inputStyle, flex: "0 0 180px" }}
              />
              <input
                value={r.namesText}
                onChange={(e) => updateRole(idx, { namesText: e.target.value })}
                placeholder="Nombres separados por coma"
                style={{ ...inputStyle, flex: "1 1 200px" }}
              />
              <button onClick={() => removeRole(idx)} style={{ ...iconButtonStyle, color: COLORS.alert }}><X size={15} /></button>
            </div>
          ))}
        </div>
        <datalist id="role-suggestions">
          {ROLE_SUGGESTIONS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <button onClick={addRole} style={{ ...ghostButtonStyle, marginTop: 8, padding: "6px 12px", fontSize: 12.5 }}><Plus size={13} /> Agregar categoría</button>
      </div>

      <div style={{ marginBottom: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 260px" }}>
          <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Imagen o video (URL)</div>
          <input value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="https://... (o un enlace de YouTube/Vimeo)" style={{ ...inputStyle, width: "100%" }} />
        </div>
        {mediaUrl.trim() && (
          <div>
            <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Tipo</div>
            <SelectBox value={mediaType} onChange={setMediaType} options={[{ value: "image", label: "Imagen" }, { value: "video", label: "Video" }]} />
          </div>
        )}
        {mediaUrl.trim() && mediaType === "image" && (
          <div>
            <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Proporción de la imagen</div>
            <SelectBox value={mediaAspectRatio} onChange={setMediaAspectRatio} options={ASPECT_RATIOS.map((a) => ({ value: a.value, label: a.label }))} />
          </div>
        )}
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Botón "Más información" (URL opcional)</div>
        <input value={infoUrl} onChange={(e) => setInfoUrl(e.target.value)} placeholder="https://tu-landing-page.com" style={{ ...inputStyle, width: "100%" }} />
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6, fontWeight: 600 }}>Redes sociales (opcional — solo se muestran las que llenes)</div>
        <div style={{ display: "grid", gap: 8 }}>
          {SOCIAL_PLATFORMS.map((p) => (
            <div key={p.key} style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 30, display: "flex", justifyContent: "center", color: COLORS.slate }}><p.icon size={15} /></div>
              <input
                value={socialLinks[p.key]}
                onChange={(e) => setSocialLinks((prev) => ({ ...prev, [p.key]: e.target.value }))}
                placeholder={`${p.label} (URL)`}
                style={{ ...inputStyle, flex: 1 }}
              />
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginBottom: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Fecha</div>
          <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} style={inputStyle} />
        </div>
        <div>
          <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Hora de inicio</div>
          <SelectBox value={String(startHour)} onChange={(v) => setStartHour(Number(v))} options={Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: `${String(h).padStart(2, "0")}:00` }))} />
        </div>
        <div>
          <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Duración (horas)</div>
          <input type="number" min={0.5} step={0.5} value={durationHours} onChange={(e) => setDurationHours(e.target.value)} style={{ ...inputStyle, maxWidth: 90 }} />
        </div>
      </div>

      <div style={{ marginBottom: 12, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>País (zona horaria de referencia)</div>
          <SelectBox value={baseCountry} onChange={setBaseCountry} options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))} />
        </div>
        <div>
          <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Cupo (vacío = ilimitado)</div>
          <input type="number" min={1} value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ""))} style={{ ...inputStyle, maxWidth: 100 }} />
        </div>
      </div>

      <div style={{ marginBottom: 4, fontSize: 12.5, color: COLORS.inkSoft, fontWeight: 600 }}>Datos que le pides a quien se inscribe</div>
      <p style={{ fontSize: 11.5, color: COLORS.slate, margin: "0 0 8px" }}>Nombre y correo siempre son obligatorios. Estos son adicionales.</p>
      <FieldModeSelector label="Teléfono" value={phoneMode} onChange={setPhoneMode} />
      <FieldModeSelector label="Edad" value={ageMode} onChange={setAgeMode} />
      <FieldModeSelector label="Documento de identificación" value={documentMode} onChange={setDocumentMode} />
      <FieldModeSelector label="Observación" value={notesMode} onChange={setNotesMode} />

      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>Estado</div>
        <div style={{ display: "flex", gap: 6 }}>
          {[{ v: "draft", label: "Borrador (oculto)" }, { v: "open", label: "Abierto" }, { v: "closed", label: "Cerrado" }].map((o) => (
            <button key={o.v} onClick={() => setStatus(o.v)} style={{ flex: 1, padding: "8px 10px", borderRadius: 9, border: `1px solid ${COLORS.glassBorder}`, fontSize: 12, fontWeight: 600, cursor: "pointer", background: status === o.v ? "#21211f" : "rgba(255,255,255,0.4)", color: status === o.v ? "#fff" : COLORS.ink }}>
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <button onClick={handleSave} disabled={saving || !title.trim() || !eventDate} style={{ ...primaryButtonStyle, opacity: saving || !title.trim() || !eventDate ? 0.6 : 1 }}>
          <Check size={15} /> {saving ? "Guardando…" : initial?.id ? "Guardar cambios" : "Crear evento"}
        </button>
        <button onClick={onClose} style={ghostButtonStyle}>Cancelar</button>
      </div>
    </ModalOverlay>
  );
}

/* =========================================================================
   CHECK-IN — escanear el QR en la entrada
========================================================================= */

function CheckInView({ onBack, session, showToast }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const qrScanner = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const busyRef = useRef(false);
  const lastTokenRef = useRef(null);

  const [exitMode,exit]=useState(false);
  const [cameraEnabled, enableCamera] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [result, setResult] = useState(null);
  const [checking, setChecking] = useState(false);
  const [scanCount, setScanCount] = useState(0);

  const stopCamera = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const verifyToken = useCallback(
    async (tokenText) => {
      busyRef.current = true;
      setChecking(true);
      try {
        const res = await fetch(`${FUNCTIONS_URL}/verify-ticket`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
          body: JSON.stringify({ token: tokenText, exit:exitMode }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "No se pudo verificar el boleto.");
        setResult(json);
        setScanCount((c) => c + 1);
      } catch (e) {
        setResult({ valid: false, reason: e.message || "No se pudo verificar el boleto." });
      } finally {
        setChecking(false);
      }
    },
    [session,exitMode]
  );

  const scanLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState !== video.HAVE_ENOUGH_DATA) {
      rafRef.current = requestAnimationFrame(scanLoop);
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = qrScanner.current(imageData.data, imageData.width, imageData.height);

    if (code && code.data && !busyRef.current && code.data !== lastTokenRef.current) {
      lastTokenRef.current = code.data;
      verifyToken(code.data);
      window.setTimeout(() => {
        lastTokenRef.current = null;
      }, 4000);
    }
    rafRef.current = requestAnimationFrame(scanLoop);
  }, [verifyToken]);

  useEffect(() => {
    if (!cameraEnabled) return;
    let cancelled = false;
    (async () => {
      try {
        qrScanner.current=(await import("jsqr")).default;
        if(cancelled)return;
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        rafRef.current = requestAnimationFrame(scanLoop);
      } catch (e) {
        setCameraError("No se pudo acceder a la cámara. Revisa los permisos del navegador, o que estés en una conexión https/localhost.");
      }
    })();
    return () => {
      cancelled = true;
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraEnabled,exitMode]);

  const readImage = useCallback(async file => {
    if (!file || busyRef.current) return;
    busyRef.current = true;
    try {
      if (file.size > 12 * 1024 * 1024) throw new Error("Imagen demasiado grande");
      const img = await createImageBitmap(file);
      const scale = Math.min(1, 1800 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const {default:jsQR}=await import("jsqr");
      const qr = jsQR(data.data, data.width, data.height);
      if (!qr?.data) throw new Error("Sin código");
      await verifyToken(qr.data);
    } catch {
      setResult({valid:false,reason:"No se pudo leer el QR. Prueba con una imagen más nítida de hasta 12 MB."});
    }
  }, [verifyToken]);

  const resetScan = () => {
    setResult(null);
    busyRef.current = false;
  };

  const reg = result?.registration;
  const eventInfo = reg?.events;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button onClick={onBack} style={iconButtonStyle}><ArrowLeft size={18} /></button>
        <FieldLabel noMargin>Control de acceso · QR</FieldLabel>
      </div>

      <Card>
        <p style={{ fontSize: 13, color: COLORS.inkSoft, margin: "0 0 12px" }}>
          Apunta la cámara al código QR del boleto. Funciona con el de cualquier evento — no hace falta elegir uno primero. {scanCount > 0 && `· ${scanCount} escaneado(s) en esta sesión.`}
        </p>

        <div className="studio"><div className="actions">{["Entrada","Salida"].map((m,i)=><button key={m} className={exitMode===!!i?"":"light"} disabled={checking||!!result} onClick={()=>{lastTokenRef.current=null;exit(!!i)}}>{m}</button>)}</div></div>
                <label style={{display:"block",padding:16,background:"#fff",borderRadius:12,marginBottom:14}}>
          <b>Validar desde una imagen</b>
          <p style={{fontSize:13}}>Sube una captura del QR o pégala aquí. La validación registra la entrada al evento.</p>
          <input type="file" accept="image/png,image/jpeg,image/webp" disabled={checking || !!result}
            onPaste={e=>{const file=e.clipboardData.files[0];if(file){e.preventDefault();readImage(file)}}}
            onChange={e=>{readImage(e.target.files[0]);e.target.value=""}}/>
        </label>
        {!cameraEnabled ? <button style={primaryButtonStyle} onClick={()=>enableCamera(true)}>Activar cámara</button> : cameraError ? (
          <p style={{ color: COLORS.alert, fontSize: 13.5 }}>{cameraError}</p>
        ) : (
          <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", background: "#000", maxWidth: 480, margin: "0 auto" }}>
            <video ref={videoRef} muted playsInline style={{ width: "100%", display: "block" }} />
            <canvas ref={canvasRef} style={{ display: "none" }} />
            {checking && (
              <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 13 }}>
                Verificando…
              </div>
            )}
          </div>
        )}
      </Card>

      {result && (
        <Card>
          {!result.valid ? (
            <div style={{ textAlign: "center" }}>
              <AlertCircle size={32} color={COLORS.alert} style={{ margin: "0 auto 8px" }} />
              <div style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 18, color: COLORS.alert }}>Boleto inválido</div>
              <p style={{ fontSize: 13.5, color: COLORS.inkSoft, marginTop: 6 }}>{result.reason}</p>
            </div>
          ) : result.exit ? <div style={{textAlign:"center"}}><strong>{result.repeated?"Salida ya registrada":"Salida confirmada"}</strong><p>{reg?.name} · {eventInfo?.title}</p></div> : result.alreadyCheckedIn ? (
            <div style={{ textAlign: "center" }}>
              <AlertCircle size={32} color={COLORS.ochre} style={{ margin: "0 auto 8px" }} />
              <div style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 18, color: COLORS.ochre }}>Ya había ingresado</div>
              {reg && <p style={{ fontSize: 14, marginTop: 6 }}><strong>{reg.name}</strong> — {eventInfo?.title}</p>}
              <p style={{ fontSize: 12.5, color: COLORS.slate, marginTop: 4 }}>Ingreso registrado: {new Date(result.checkedInAt).toLocaleString("es-CO")}</p>
            </div>
          ) : (
            <div style={{ textAlign: "center" }}>
              <Check size={32} color={COLORS.moss} style={{ margin: "0 auto 8px" }} />
              <div style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 18, color: COLORS.moss }}>Ingreso confirmado</div>
              {reg && <p style={{ fontSize: 14, marginTop: 6 }}><strong>{reg.name}</strong> — {eventInfo?.title}</p>}
              {reg?.code && <p style={{ fontSize: 12.5, color: COLORS.slate, fontFamily: "IBM Plex Mono, monospace", marginTop: 4 }}>Código: {reg.code}</p>}
            </div>
          )}
          <div style={{ textAlign: "center", marginTop: 14 }}>
            <button onClick={resetScan} style={primaryButtonStyle}>Escanear siguiente</button>
          </div>
        </Card>
      )}
    </div>
  );
}

function EventsAdminPanel({ panel, isViewer, session, showToast }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFormFor, setShowFormFor] = useState(!isViewer&&panel==="manage-events"&&new URLSearchParams(window.location.search).has("new")?"new":null); // null=cerrado, "new", o el evento a editar
  const [selectedEventId, setSelectedEventId] = useState(()=>new URLSearchParams(location.search).get("focus")||"");
  const [registrations, setRegistrations] = useState([]);
  const [loadingRegs, setLoadingRegs] = useState(false);

  const [invitees, setInvitees] = useState([]);
  const [inviteMethod, setInviteMethod] = useState("paste"); // 'single' | 'paste' | 'file'
  const [inviteesText, setInviteesText] = useState("");
  const [inviteeName, setInviteeName] = useState("");
  const [inviteeEmail, setInviteeEmail] = useState("");
  const [addingInvitees, setAddingInvitees] = useState(false);
  const [sendingInvites, setSendingInvites] = useState(false);
  const [sendingReport, setSendingReport] = useState(false);

  // Página de inicio (Fase D): texto institucional + suscriptores del boletín
  const [homeSettings, setHomeSettings] = useState({ institutional_title: "", institutional_description: "", institutional_image_url: "" });
  const [savingHomeSettings, setSavingHomeSettings] = useState(false);
  const [subscribers, setSubscribers] = useState([]);
  const [showSubscribers, setShowSubscribers] = useState(false);

  useEffect(() => {
    supabase
      .from("public_site_settings").select("*")

      .single()
      .then(({ data }) => {
        if (data) setHomeSettings({ institutional_title: data.institutional_title || "", institutional_description: data.institutional_description || "", institutional_image_url: data.institutional_image_url || "" });
      });
    supabase
      .from("newsletter_subscribers")
      .select("id,email,created_at,confirmed_at").not("confirmed_at","is",null)
      .order("created_at", { ascending: false })
      .then(({ data }) => setSubscribers(data || []));
  }, []);

  const saveHomeSettings = async () => {
    setSavingHomeSettings(true);
    const { error } = await supabase.rpc("save_institution", {title:homeSettings.institutional_title,description:homeSettings.institutional_description,image_url:homeSettings.institutional_image_url});
    setSavingHomeSettings(false);
    if (error) {
      console.error("Error guardando página de inicio:", error);
      showToast(`No se pudo guardar: ${error.message || "revisa la consola para más detalle."}`, "error");
    } else {
      showToast("Página de inicio actualizada.");
    }
  };

  const exportSubscribers = () => {
    downloadCSVFile(
      "suscriptores_novedades.csv",
      ["correo", "fecha_suscripcion"],
      subscribers.map((s) => [s.email, new Date(s.created_at).toLocaleString("es-CO")])
    );
  };
  const fileInputRef = useRef(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("events").select("*").order("event_date", { ascending: true }).order("start_hour", { ascending: true });
    setEvents(data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const loadRegistrations = useCallback(async (eventId) => {
    if (!eventId) {
      setRegistrations([]);
      return;
    }
    setLoadingRegs(true);
    const { data } = await supabase.from("event_registrations").select("*").eq("event_id", eventId).order("created_at", { ascending: false });
    setRegistrations(data || []);
    setLoadingRegs(false);
  }, []);

  const loadInvitees = useCallback(async (eventId) => {
    if (!eventId) {
      setInvitees([]);
      return;
    }
    const { data } = await supabase.from("event_invitees").select("*").eq("event_id", eventId).order("created_at", { ascending: true });
    setInvitees(data || []);
  }, []);

  useEffect(() => {
    loadRegistrations(selectedEventId);
    loadInvitees(selectedEventId);
  }, [selectedEventId, loadRegistrations, loadInvitees]);

  const handleSaveEvent = async (payload) => {
    if (showFormFor?.id) {
      const { error } = await supabase.from("events").update(payload).eq("id", showFormFor.id);
      if (error) {
        showToast("No se pudo guardar el evento.", "error");
        return;
      }
      showToast("Evento actualizado.");
    } else {
      const { error } = await supabase.from("events").insert(payload);
      if (error) {
        showToast("No se pudo crear el evento.", "error");
        return;
      }
      showToast("Evento creado.");
    }
    setShowFormFor(null);
    loadEvents();
  };

  const changeStatus = async (event, status) => {
    const { error } = await supabase.from("events").update({ status }).eq("id", event.id);
    if (error) {
      showToast("No se pudo cambiar el estado.", "error");
      return;
    }
    setEvents((prev) => prev.map((e) => (e.id === event.id ? { ...e, status } : e)));
  };

  const toggleFeatured = async (event) => {
    const { error } = await supabase.from("events").update({ is_featured: !event.is_featured }).eq("id", event.id);
    if (error) {
      showToast("No se pudo actualizar.", "error");
      return;
    }
    setEvents((prev) => prev.map((e) => (e.id === event.id ? { ...e, is_featured: !event.is_featured } : e)));
  };

  // Solo un evento puede ser el banner a la vez: al marcar uno nuevo, se
  // desmarca automáticamente el anterior.
  const setAsBanner = async (event) => {
    const makingBanner = !event.is_banner;
    if (makingBanner) {
      await supabase.from("events").update({ is_banner: false }).eq("is_banner", true);
    }
    const { error } = await supabase.from("events").update({ is_banner: makingBanner }).eq("id", event.id);
    if (error) {
      showToast("No se pudo actualizar el banner.", "error");
      return;
    }
    setEvents((prev) => prev.map((e) => ({ ...e, is_banner: e.id === event.id ? makingBanner : false })));
    showToast(makingBanner ? "Este evento ahora es el banner principal." : "Banner quitado.");
  };

  const deleteEvent = async (event) => {
    const confirmed = window.confirm(`¿Eliminar el evento "${event.title}"? Esto borrará también sus inscripciones. No se puede deshacer.`);
    if (!confirmed) return;
    const { error } = await supabase.from("events").delete().eq("id", event.id);
    if (error) {
      showToast("No se pudo eliminar el evento.", "error");
      return;
    }
    setEvents((prev) => prev.filter((e) => e.id !== event.id));
    if (selectedEventId === event.id) setSelectedEventId("");
    showToast("Evento eliminado.");
  };

  const deleteRegistration = async (reg) => {
    await supabase.from("event_registrations").delete().eq("id", reg.id);
    setRegistrations((prev) => prev.filter((r) => r.id !== reg.id));
  };

  const exportRegistrationsCSV = () => {
    const event = events.find((e) => e.id === selectedEventId);
    if (!event) return;
    downloadCSVFile(
      `${event.title.replace(/\s+/g, "_")}_inscritos.csv`,
      ["nombre", "correo", "telefono", "edad", "documento", "codigo", "observacion", "fecha_inscripcion"],
      registrations.map((r) => [r.name, r.email, r.phone || "", r.age || "", r.document_id || "", r.code || "", r.notes || "", new Date(r.created_at).toLocaleString("es-CO")])
    );
  };

  // Exportar a Excel con varias hojas: resumen del evento + inscritos +
  // pendientes (invitados que aún no se inscriben).
  const exportRegistrationsExcel = async () => {
    const XLSX=await import("xlsx");
    const event = events.find((e) => e.id === selectedEventId);
    if (!event) return;
    const wb = XLSX.utils.book_new();

    const summarySheet = XLSX.utils.aoa_to_sheet([
      ["Evento", event.title],
      ["Fecha", formatEventDateLabel(event.event_date)],
      ["Hora", `${String(event.start_hour).padStart(2, "0")}:00 (${countryLabel(event.base_country)})`],
      ["Lugar", event.location || ""],
      ["Organizador", event.organizer || ""],
      ["Estado", event.status],
      ["Cupo", event.capacity != null ? event.capacity : "Ilimitado"],
      ["Inscritos", registrations.length],
    ]);
    XLSX.utils.book_append_sheet(wb, summarySheet, "Resumen");

    const regSheet = XLSX.utils.json_to_sheet(
      registrations.map((r) => ({
        Nombre: r.name,
        Correo: r.email,
        Teléfono: r.phone || "",
        Edad: r.age || "",
        Documento: r.document_id || "",
        Código: r.code || "",
        Observación: r.notes || "",
        "Entrada QR":r.checked_in_at?new Date(r.checked_in_at).toLocaleString("es-CO"):"",
        "Salida QR":r.checked_out_at?new Date(r.checked_out_at).toLocaleString("es-CO"):"",
        "Fecha de inscripción": new Date(r.created_at).toLocaleString("es-CO"),
      }))
    );
    XLSX.utils.book_append_sheet(wb, regSheet, "Inscritos");

    const registeredEmails = new Set(registrations.map((r) => r.email.trim().toLowerCase()));
    const pendingList = invitees.filter((i) => !registeredEmails.has(i.email.trim().toLowerCase()));
    const pendingSheet = XLSX.utils.json_to_sheet(pendingList.map((i) => ({ Nombre: i.name || "", Correo: i.email })));
    XLSX.utils.book_append_sheet(wb, pendingSheet, "Pendientes");

    XLSX.writeFile(wb, `${event.title.replace(/\s+/g, "_")}_reporte.xlsx`);
  };

  const sendReportByEmail = async () => {
    if (!selectedEventId) return;
    setSendingReport(true);
    try {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      const res = await fetch(`${FUNCTIONS_URL}/send-event-report`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${currentSession?.access_token}` },
        body: JSON.stringify({ event_id: selectedEventId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error");
      showToast("Reporte enviado a tu correo de notificaciones.");
    } catch (e) {
      showToast(e.message || "No se pudo enviar el reporte.", "error");
    } finally {
      setSendingReport(false);
    }
  };

  const copyEventLink = async (eventId) => {
    const url = `${window.location.origin}/eventos?event=${events.find(x=>x.id===eventId)?.fields_config?.slug||eventId}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Enlace del evento copiado (ya con el evento seleccionado).");
    } catch {
      showToast(`No se pudo copiar. Aquí está el enlace: ${url}`, "error");
    }
  };

  // --- invitados del evento ---
  const addSingleInvitee = async () => {
    if (!/\S+@\S+\.\S+/.test(inviteeEmail)) {
      showToast("Correo inválido.", "error");
      return;
    }
    setAddingInvitees(true);
    const { error } = await supabase.from("event_invitees").upsert([{ event_id: selectedEventId, name: inviteeName.trim() || null, email: inviteeEmail.trim().toLowerCase() }], { onConflict: "event_id,email" });
    setAddingInvitees(false);
    if (error) {
      showToast("No se pudo agregar.", "error");
      return;
    }
    setInviteeName("");
    setInviteeEmail("");
    loadInvitees(selectedEventId);
    showToast("Invitado agregado.");
  };

  const handleAddInviteesPaste = async () => {
    const rows = parseInviteeLines(inviteesText, selectedEventId).map((r) => ({ event_id: r.topic_id, name: r.name, email: r.email }));
    if (rows.length === 0) {
      showToast("No se reconoció ningún correo válido.", "error");
      return;
    }
    setAddingInvitees(true);
    const { error } = await supabase.from("event_invitees").upsert(rows, { onConflict: "event_id,email" });
    setAddingInvitees(false);
    if (error) {
      showToast("No se pudieron agregar los invitados.", "error");
      return;
    }
    setInviteesText("");
    loadInvitees(selectedEventId);
    showToast(`${rows.length} invitado(s) agregado(s).`);
  };

  const handleFileImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAddingInvitees(true);
    try {
      let rows = [];
      if (file.name.endsWith(".csv") || file.name.endsWith(".txt")) {
        const text = await file.text();
        rows = parseInviteeLines(text, selectedEventId).map((r) => ({ event_id: r.topic_id, name: r.name, email: r.email }));
      } else {
        const buf = await file.arrayBuffer();
        const XLSX=await import("xlsx");
        const wbIn = XLSX.read(buf, { type: "array" });
        const sheet = wbIn.Sheets[wbIn.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });
        rows = data
          .map((row) => {
            const cells = (row || []).map((c) => String(c ?? "").trim());
            const emailCell = cells.find((c) => /\S+@\S+\.\S+/.test(c));
            if (!emailCell) return null;
            const nameCell = cells.find((c) => c !== emailCell) || "";
            return { event_id: selectedEventId, name: nameCell || null, email: emailCell.toLowerCase() };
          })
          .filter(Boolean);
      }
      if (rows.length === 0) {
        showToast("No se encontraron correos válidos en el archivo.", "error");
        return;
      }
      const { error } = await supabase.from("event_invitees").upsert(rows, { onConflict: "event_id,email" });
      if (error) throw error;
      loadInvitees(selectedEventId);
      showToast(`${rows.length} invitado(s) importado(s).`);
    } catch (err) {
      showToast("No se pudo leer el archivo.", "error");
    } finally {
      setAddingInvitees(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const deleteInvitee = async (inv) => {
    await supabase.from("event_invitees").delete().eq("id", inv.id);
    setInvitees((prev) => prev.filter((i) => i.id !== inv.id));
  };

  const registeredEmailSet = useMemo(() => new Set(registrations.map((r) => r.email.trim().toLowerCase())), [registrations]);
  const pendingInvitees = useMemo(() => invitees.filter((i) => !registeredEmailSet.has(i.email.trim().toLowerCase())), [invitees, registeredEmailSet]);

  const handleSendInvites = async () => {
    if (pendingInvitees.length === 0) return;
    setSendingInvites(true);
    try {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      const eventUrl = `${window.location.origin}/eventos?event=${selectedEventId}`;
      const res = await fetch(`${FUNCTIONS_URL}/send-event-invites`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${currentSession?.access_token}` },
        body: JSON.stringify({ event_id: selectedEventId, event_url: eventUrl }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error");
      showToast(`Recordatorio enviado a ${json.sent} persona(s).`);
    } catch (e) {
      showToast(e.message || "No se pudieron enviar los recordatorios.", "error");
    } finally {
      setSendingInvites(false);
    }
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId);

  return (
    <div style={{ display: "grid", gap: 20 }}>
      {showFormFor && (
        <EventFormModal
          initial={showFormFor === "new" ? null : showFormFor}
          onClose={() => setShowFormFor(null)}
          onSave={handleSaveEvent}
        />
      )}
      {panel==="manage-events" && <Card>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>

            <FieldLabel noMargin>Eventos</FieldLabel>
          </div>
          {!isViewer && (
            <button onClick={() => setShowFormFor("new")} style={primaryButtonStyle}><Plus size={15} /> Nuevo evento</button>
          )}
        </div>
        <p style={{ fontSize: 13, color: COLORS.inkSoft, margin: "6px 0 0" }}>Cursos, talleres o charlas con fecha y hora fija. Cambia el estado para controlar si se muestran y si aceptan inscripciones.</p>
      </Card>}
      {panel==="manage-history" && <section className="studio">
        <h2>Histórico de eventos</h2>
        <p>Elige qué eventos finalizados mostrar en la portada y el histórico. Puedes dejar la selección lista antes de que terminen. Los borradores permanecen privados.</p>
        {events.length===0 && <p className="paper">Aquí aparecerán los eventos que crees en Programación.</p>}
        {events.slice().reverse().map(e=><div className="paper between" key={e.id}>
          <div><small>{e.event_date} · {e.status==="draft"?"Borrador":!e.in_history?"Oculto":eventDateTimeUTC(e).end>new Date()?"Al finalizar":"Visible"}</small><h3>{e.title}</h3></div>
          <label><input type="checkbox" disabled={isViewer} checked={!!e.in_history} onChange={async ev=>{
            const {error}=await supabase.from("events").update({in_history:ev.target.checked}).eq("id",e.id).select("id").single();
            if(error)return showToast(error.message,"error");
            loadEvents();
          }}/> Mostrar en el histórico</label>
        </div>)}
      </section>}
      {panel==="site" && !isViewer && (

        <Card>
          <FieldLabel>Página de inicio</FieldLabel>
          <p style={{ fontSize: 13, color: COLORS.inkSoft, margin: "6px 0 12px" }}>
            En Programación, marca el ⭐ de un evento para destacarlo, y el ✨ para usarlo como banner principal (solo uno a la vez) — ambos botones están en cada fila de la lista. Aquí solo se edita el texto institucional y se ve quién se suscribió a novedades.
          </p>
          <div style={{ display: "grid", gap: 10 }}>
            <input value={homeSettings.institutional_title} onChange={(e) => setHomeSettings((p) => ({ ...p, institutional_title: e.target.value }))} placeholder="Título institucional (ej: Sobre Gestiona con Cristian)" style={{ ...inputStyle, width: "100%" }} />
            <textarea value={homeSettings.institutional_description} onChange={(e) => setHomeSettings((p) => ({ ...p, institutional_description: e.target.value }))} placeholder="Descripción institucional" rows={3} style={{ ...inputStyle, width: "100%", resize: "vertical", fontFamily: "Inter, sans-serif" }} />
            <input value={homeSettings.institutional_image_url} onChange={(e) => setHomeSettings((p) => ({ ...p, institutional_image_url: e.target.value }))} placeholder="URL de imagen institucional (opcional)" style={{ ...inputStyle, width: "100%" }} />
            <div>
              <button onClick={saveHomeSettings} disabled={savingHomeSettings} style={{ ...primaryButtonStyle, opacity: savingHomeSettings ? 0.6 : 1 }}>{savingHomeSettings ? "Guardando…" : "Guardar"}</button>
            </div>
          </div>

          <div style={{ borderTop: `1px solid ${COLORS.glassBorder}`, margin: "16px 0" }} />

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <span style={{ fontSize: 13, color: COLORS.inkSoft }}>{subscribers.length} suscriptor(es) a novedades</span>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setShowSubscribers((s) => !s)} style={ghostButtonStyle}>{showSubscribers ? "Ocultar" : "Ver lista"}</button>
              {subscribers.length > 0 && <button onClick={exportSubscribers} style={ghostButtonStyle}><Download size={15} /> Exportar CSV</button>}
            </div>
          </div>
          {showSubscribers && (
            <div style={{ display: "grid", gap: 5, marginTop: 10, maxHeight: 200, overflowY: "auto" }}>
              {subscribers.map((s) => (
                <div key={s.id} style={{ fontSize: 13, padding: "6px 10px", borderRadius: 8, background: "rgba(255,255,255,0.35)" }}>{s.email}</div>
              ))}
              {subscribers.length === 0 && <span style={{ fontSize: 12.5, color: COLORS.slate }}>Sin suscriptores todavía.</span>}
            </div>
          )}
        </Card>
      )}

      {panel==="manage-events" && <>
      {loading ? (
        <Card><p style={{ color: COLORS.slate, fontSize: 14 }}>Cargando…</p></Card>
      ) : events.length === 0 ? (
        <Card><EmptyState icon={<Calendar size={28} color={COLORS.slate} />} title="Todavía no hay eventos" text="Crea el primero con el botón de arriba." /></Card>
      ) : (
        <Card>
          <div style={{ display: "grid", gap: 8 }}>
            {events.map((event) => (
              <div key={event.id} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "10px 12px", borderRadius: 12, background: selectedEventId === event.id ? "rgba(201,134,43,0.1)" : "rgba(255,255,255,0.35)", border: selectedEventId === event.id ? `1px solid ${COLORS.ochre}` : "1px solid rgba(255,255,255,0.5)", cursor: "pointer" }} onClick={() => setSelectedEventId(selectedEventId === event.id ? "" : event.id)}>
                <div style={{ flex: "1 1 220px" }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{event.title}</div>
                  <div style={{ fontSize: 11.5, color: COLORS.slate, fontFamily: "IBM Plex Mono, monospace" }}>
                    {formatEventDateLabel(event.event_date)} · {String(event.start_hour).padStart(2, "0")}:00 {event.capacity != null ? `· cupo ${event.capacity}` : ""}
                  </div>
                </div>
                {!isViewer && (
                  <div onClick={(e) => e.stopPropagation()}>
                    <SelectBox value={event.status} onChange={(v) => changeStatus(event, v)} options={[{ value: "draft", label: "Borrador" }, { value: "open", label: "Abierto" }, { value: "closed", label: "Cerrado" }]} />
                  </div>
                )}
                {!isViewer && (
                  <>
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleFeatured(event); }}
                      style={{ ...iconButtonStyle, color: event.is_featured ? COLORS.ochre : COLORS.inkSoft, opacity: event.is_featured ? 1 : 0.5 }}
                      title={event.is_featured ? "Quitar de destacados" : "Marcar como destacado en el Home"}
                    >
                      <Star size={15} fill={event.is_featured ? COLORS.ochre : "none"} />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setAsBanner(event); }}
                      style={{ ...iconButtonStyle, color: event.is_banner ? COLORS.moss : COLORS.inkSoft, opacity: event.is_banner ? 1 : 0.5 }}
                      title={event.is_banner ? "Quitar de banner principal" : "Usar como banner principal del Home"}
                    >
                      <Sparkles size={15} />
                    </button>
                  </>
                )}
                <button onClick={(e) => { e.stopPropagation(); copyEventLink(event.id); }} style={iconButtonStyle} title="Copiar enlace directo a este evento"><Copy size={15} /></button>
                {!isViewer && (
                  <>
                    <button type="button" style={iconButtonStyle} title="Duplicar como borrador" onClick={e=>{e.stopPropagation();setShowFormFor({...event,id:null,title:event.title+" · Copia",status:"draft",event_date:"",fields_config:{...event.fields_config,slug:"",participation:event.fields_config?.participation?{...event.fields_config.participation,broadcast:false,stream:""}:undefined}})}}><Copy size={15}/></button>
                    <button onClick={(e) => { e.stopPropagation(); setShowFormFor(event); }} style={iconButtonStyle} title="Editar"><PenLine size={15} /></button>
                    <button onClick={(e) => { e.stopPropagation(); deleteEvent(event); }} style={{ ...iconButtonStyle, color: COLORS.alert }} title="Eliminar"><Trash2 size={15} /></button>
                  </>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {selectedEvent && <ReminderPanel key={selectedEvent.id} item={selectedEvent} kind="events" {...{isViewer,showToast}}/>}
      {selectedEvent && !isViewer && (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <FieldLabel noMargin>Invitados a "{selectedEvent.title}"</FieldLabel>
            {invitees.length > 0 && <span style={{ fontSize: 12, fontFamily: "IBM Plex Mono, monospace", color: COLORS.slate }}>{invitees.length - pendingInvitees.length} de {invitees.length} inscritos · {Math.round(100*(invitees.length-pendingInvitees.length)/invitees.length)} % de conversión</span>}
          </div>
          <p style={{ margin: "6px 0 10px", fontSize: 13, color: COLORS.inkSoft }}>Agrega a quién debe inscribirse. Si todavía no lo hace, puedes mandarle un recordatorio con el enlace directo a este evento.</p>

          <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
            <button onClick={() => setInviteMethod("single")} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5, ...(inviteMethod === "single" ? { background: "linear-gradient(135deg,#2F7D64,#1E2A44)", color: "#fff" } : {}) }}>Uno por uno</button>
            <button onClick={() => setInviteMethod("paste")} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5, ...(inviteMethod === "paste" ? { background: "linear-gradient(135deg,#2F7D64,#1E2A44)", color: "#fff" } : {}) }}>Pegar varios</button>
            <button onClick={() => setInviteMethod("file")} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5, ...(inviteMethod === "file" ? { background: "linear-gradient(135deg,#2F7D64,#1E2A44)", color: "#fff" } : {}) }}>Importar archivo</button>
          </div>

          {inviteMethod === "single" && (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <input value={inviteeName} onChange={(e) => setInviteeName(e.target.value)} placeholder="Nombre (opcional)" style={{ ...inputStyle, flex: "1 1 160px" }} />
              <input value={inviteeEmail} onChange={(e) => setInviteeEmail(e.target.value)} placeholder="correo@ejemplo.com" style={{ ...inputStyle, flex: "1 1 200px" }} onKeyDown={(e) => e.key === "Enter" && addSingleInvitee()} />
              <button onClick={addSingleInvitee} disabled={addingInvitees} style={{ ...primaryButtonStyle, opacity: addingInvitees ? 0.6 : 1 }}><UserPlus size={15} /> Agregar</button>
            </div>
          )}

          {inviteMethod === "paste" && (
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
              <textarea value={inviteesText} onChange={(e) => setInviteesText(e.target.value)} placeholder={"Ej:\nMaría Pérez <maria@correo.com>\njuan@correo.com"} rows={3} style={{ ...inputStyle, flex: "1 1 260px", fontFamily: "Inter, sans-serif", resize: "vertical" }} />
              <button onClick={handleAddInviteesPaste} disabled={addingInvitees} style={{ ...primaryButtonStyle, opacity: addingInvitees ? 0.6 : 1 }}><UserPlus size={15} /> Agregar</button>
            </div>
          )}

          {inviteMethod === "file" && (
            <div>
              <input ref={fileInputRef} type="file" accept=".csv,.txt,.xlsx,.xls" onChange={handleFileImport} style={{ display: "none" }} />
              <button onClick={() => fileInputRef.current?.click()} disabled={addingInvitees} style={{ ...primaryButtonStyle, opacity: addingInvitees ? 0.6 : 1 }}>
                <FileSpreadsheet size={15} /> {addingInvitees ? "Importando…" : "Elegir archivo .csv / .xlsx"}
              </button>
            </div>
          )}

          {invitees.length > 0 && (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
                {invitees.map((inv) => {
                  const responded = registeredEmailSet.has(inv.email.trim().toLowerCase());
                  return (
                    <div key={inv.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 10px", borderRadius: 20, fontSize: 12.5, background: responded ? "rgba(220,240,230,0.6)" : "rgba(240,220,220,0.5)", color: responded ? COLORS.moss : COLORS.alert, border: `1px solid ${responded ? "rgba(47,125,100,0.25)" : "rgba(176,82,79,0.25)"}` }}>
                      {responded ? <Check size={12} /> : <AlertCircle size={12} />}
                      {inv.name || inv.email}{inv.received_at?" · Recibida":""}{inv.proposed_time?" · Propone "+new Date(inv.proposed_time).toLocaleString("es-CO"):""}
                      <button onClick={() => deleteInvitee(inv)} style={{ ...iconButtonStyle, padding: 0, color: "inherit", opacity: 0.6 }}><X size={12} /></button>
                    </div>
                  );
                })}
              </div>
              {pendingInvitees.length > 0 && (
                <button onClick={handleSendInvites} disabled={sendingInvites} style={{ ...ghostButtonStyle, marginTop: 12, opacity: sendingInvites ? 0.6 : 1 }}>
                  <BellRing size={15} /> {sendingInvites ? "Enviando…" : `Enviar invitación / recordatorio a ${pendingInvitees.length} pendiente(s)`}
                </button>
              )}
            </>
          )}
        </Card>
      )}

      {selectedEvent && (
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <FieldLabel noMargin>Inscritos a "{selectedEvent.title}" ({registrations.length})</FieldLabel>
            {registrations.length > 0 && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button onClick={exportRegistrationsCSV} style={ghostButtonStyle}><Download size={15} /> CSV</button>
                <button onClick={exportRegistrationsExcel} style={ghostButtonStyle}><FileSpreadsheet size={15} /> Excel</button>
                <button onClick={sendReportByEmail} disabled={sendingReport} style={{ ...ghostButtonStyle, opacity: sendingReport ? 0.6 : 1 }}><Mail size={15} /> {sendingReport ? "Enviando…" : "Enviarme reporte"}</button>
              </div>
            )}
          </div>
          {loadingRegs ? (
            <p style={{ color: COLORS.slate, fontSize: 13, marginTop: 10 }}>Cargando…</p>
          ) : registrations.length === 0 ? (
            <p style={{ color: COLORS.slate, fontSize: 13, marginTop: 10 }}>Todavía no hay inscritos.</p>
          ) : (
            <div style={{ display: "grid", gap: 6, marginTop: 12, maxHeight: 320, overflowY: "auto" }}>
              {registrations.map((r) => (
                <div key={r.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "8px 12px", borderRadius: 10, background: "rgba(255,255,255,0.35)" }}>
                  <div style={{ fontSize: 13 }}>
                    <strong>{r.name}</strong> — {r.email}{r.phone ? ` · ${r.phone}` : ""}{r.code ? ` · código: ${r.code}` : ""}<br/>{r.checked_in_at?"Entrada "+new Date(r.checked_in_at).toLocaleString("es-CO"):"Sin ingreso"}{r.checked_out_at&&" · Salida "+new Date(r.checked_out_at).toLocaleString("es-CO")}{r.notes&&<p>{selectedEvent.fields_config?.question||"Observación"} · {r.notes}</p>}
                  </div>
                  {!isViewer && (
                    <button onClick={() => deleteRegistration(r)} style={{ ...iconButtonStyle, color: COLORS.alert }}><Trash2 size={14} /></button>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
      </>}
    </div>
  );
}

/* =========================================================================
   DASHBOARD VIEW (solo admin)
========================================================================= */

function DashboardView({ topics, loadingTopics, createTopic, deleteTopic, closeTopic, reopenTopic, archiveTopic, unarchiveTopic, duplicateTopic, isViewer, session, showToast }) {

  const [topicId, setTopicId] = useState("");
  const [responses, setResponses] = useState([]);
  const [loadingResponses, setLoadingResponses] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [highlightId, setHighlightId] = useState(null);
  const [search, setSearch] = useState("");
  const [showNewTopicModal, setShowNewTopicModal] = useState(!isViewer&&new URLSearchParams(window.location.search).has("new"));
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);
  const [liveFlash, setLiveFlash] = useState(false);
  const [viewMode, setViewMode] = useState("heatmap"); // 'heatmap' | 'calendar' (Fase 3)
  const [showArchived, setShowArchived] = useState(false); // Fase 5, #7

  const [invitees, setInvitees] = useState([]);
  const [inviteMethod, setInviteMethod] = useState("paste"); // 'single' | 'paste' | 'file'
  const [inviteesText, setInviteesText] = useState("");
  const [inviteeName, setInviteeName] = useState("");
  const [inviteeEmail, setInviteeEmail] = useState("");
  const [inviteeRequired, setInviteeRequired] = useState(false);
  const [addingInvitees, setAddingInvitees] = useState(false);
  const [sendingReminders, setSendingReminders] = useState(false);
  const [selectedInviteeIds, setSelectedInviteeIds] = useState(() => new Set()); // Fase 5, #9
  const fileInputRef = useRef(null);

  // Solo asuntos no archivados aparecen en el selector principal, salvo que
  // se active "ver archivados" (Fase 5, #7).
  const visibleTopics = useMemo(() => (showArchived ? topics : topics.filter((t) => !t.archived_at)), [topics, showArchived]);

  useEffect(() => {
    if (!topicId && visibleTopics.length > 0) setTopicId(visibleTopics.find(t=>t.id===new URLSearchParams(location.search).get("focus"))?.id||visibleTopics[0].id);
  }, [visibleTopics, topicId]);

  useEffect(() => {
    supabase.rpc("team_notification").then(({data})=>setNotifyEmail(data || ""));
  }, []);

  const loadResponses = useCallback(async (tid) => {
    if (!tid) return;
    setLoadingResponses(true);
    setSelectedSlot(null);
    setHighlightId(null);
    const { data } = await supabase.from("responses").select("*").eq("topic_id", tid).order("created_at", { ascending: false });
    setResponses(data || []);
    setLoadingResponses(false);
  }, []);

  const loadInvitees = useCallback(async (tid) => {
    if (!tid) return;
    const { data } = await supabase.from("invitees").select("*").eq("topic_id", tid).order("created_at", { ascending: true });
    setInvitees(data || []);
    setSelectedInviteeIds(new Set());
  }, []);

  useEffect(() => {
    loadResponses(topicId);
    loadInvitees(topicId);
  }, [topicId, loadResponses, loadInvitees]);

  useEffect(() => {
    if (!topicId) return;
    const channel = supabase
      .channel(`responses-${topicId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "responses", filter: `topic_id=eq.${topicId}` }, (payload) => {
        setResponses((prev) => (prev.some((r) => r.id === payload.new.id) ? prev : [payload.new, ...prev]));
        setLiveFlash(true);
        window.setTimeout(() => setLiveFlash(false), 1400);
        showToast("Llegó una nueva respuesta.");
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "responses", filter: `topic_id=eq.${topicId}` }, (payload) => {
        setResponses((prev) => prev.filter((r) => r.id !== payload.old.id));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "responses", filter: `topic_id=eq.${topicId}` }, (payload) => {
        setResponses((prev) => prev.map((r) => (r.id === payload.new.id ? payload.new : r)));
      })
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [topicId, showToast]);

  const selectedTopic = topics.find((t) => t.id === topicId);
  const baseOffset = countryOffset(selectedTopic?.base_country || "CO");
  const daysForGrid = useMemo(() => effectiveDays(selectedTopic), [selectedTopic]);
  const durationHours = Math.max(1, Number(selectedTopic?.duration_hours) || 1);
  const maxStartIdx = HOURS.length - durationHours;

  // Ajustar cada respuesta a la zona horaria base del asunto
  const shiftedResponses = useMemo(() => {
    return responses.map((r) => {
      const respOffset = countryOffset(r.country || selectedTopic?.base_country || "CO");
      const diff = respOffset - baseOffset;
      const shifted = new Set();
      let dropped = 0;
      (r.slots || []).forEach((s) => {
        const [day, idxStr] = s.split("_");
        const localHour = START_HOUR + Number(idxStr);
        const baseHour = localHour - diff;
        if (baseHour >= START_HOUR && baseHour <= END_HOUR - 1) shifted.add(`${day}_${baseHour - START_HOUR}`);
        else dropped++;
      });
      return { ...r, shiftedSlots: shifted, droppedCount: dropped };
    });
  }, [responses, selectedTopic, baseOffset]);

  const outOfRangeTotal = useMemo(() => shiftedResponses.reduce((sum, r) => sum + r.droppedCount, 0), [shiftedResponses]);

  const counts = useMemo(() => {
    const c = {};
    daysForGrid.forEach((d) => (c[d.key] = HOURS.map(() => 0)));
    shiftedResponses.forEach((r) => {
      r.shiftedSlots.forEach((s) => {
        const [day, idx] = s.split("_");
        if (c[day]) c[day][Number(idx)]++;
      });
    });
    return c;
  }, [shiftedResponses, daysForGrid]);

  const total = responses.length;

  const requiredInvitees = useMemo(() => invitees.filter((i) => i.is_required), [invitees]);

  const windowAvailableFor = useCallback(
    (shifted, day, startIdx) => {
      for (let i = 0; i < durationHours; i++) {
        if (!shifted.has(`${day}_${startIdx + i}`)) return false;
      }
      return true;
    },
    [durationHours]
  );

  // Ranking de ventanas de `durationHours` horas consecutivas, considerando
  // invitados obligatorios (se descartan las que no le sirven a alguno que
  // ya respondió; se advierte si algún obligatorio no ha respondido aún).
  const rankedWindows = useMemo(() => {
    if (maxStartIdx < 0) return [];
    const respByEmail = {};
    shiftedResponses.forEach((r) => (respByEmail[r.email.trim().toLowerCase()] = r));
    const ranked = [];
    daysForGrid.forEach((d) => {
      for (let startIdx = 0; startIdx <= maxStartIdx; startIdx++) {
        let count = 0;
        shiftedResponses.forEach((r) => {
          if (windowAvailableFor(r.shiftedSlots, d.key, startIdx)) count++;
        });
        const blockedBy = [];
        const missingRequired = [];
        requiredInvitees.forEach((inv) => {
          const key = String(inv.email).trim().toLowerCase();
          const r = respByEmail[key];
          if (!r) missingRequired.push(inv.name || inv.email);
          else if (!windowAvailableFor(r.shiftedSlots, d.key, startIdx)) blockedBy.push(inv.name || inv.email);
        });
        ranked.push({ day: d.key, hourIdx: startIdx, count, pct: total > 0 ? count / total : 0, blockedBy, missingRequired });
      }
    });
    const valid = ranked.filter((r) => r.blockedBy.length === 0);
    return valid.sort((a, b) => b.count - a.count).filter((r) => r.count > 0);
  }, [daysForGrid, maxStartIdx, shiftedResponses, requiredInvitees, total, windowAvailableFor]);

  const best = rankedWindows[0] || null;
  const privateRoom=useRoom("topic",isViewer?null:selectedTopic?.id,selectedTopic?.meeting_start,selectedTopic?.closed_at);

  // Fase 1: si el asunto está abierto (fue reabierto) y ya tenía un horario
  // elegido de un cierre anterior, comparamos contra el mejor horario
  // recalculado con las respuestas actuales. Si difieren, se avisa al
  // admin para que decida si reprogramar.
  const hasPreviousWinner = !!(selectedTopic?.winner_day && Number.isInteger(selectedTopic?.winner_hour_idx));
  const scheduleChanged =
    selectedTopic?.status === "open" &&
    hasPreviousWinner &&
    !!best &&
    (best.day !== selectedTopic.winner_day || best.hourIdx !== selectedTopic.winner_hour_idx);
  const previousWinnerLabel = selectedTopic?.meeting_start ? pretty(selectedTopic.meeting_start,baseOffset) : hasPreviousWinner
    ? `${DAYS.find((d) => d.key === selectedTopic.winner_day)?.label || selectedTopic.winner_day} · ${HOURS[selectedTopic.winner_hour_idx] || ""}`
    : null;

  const filteredRespondents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return responses;
    return responses.filter((r) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q));
  }, [responses, search]);

  const slotDetail = useMemo(() => {
    if (!selectedSlot) return null;
    const key = slotKey(selectedSlot.day, selectedSlot.hourIdx);
    const available = shiftedResponses.filter((r) => r.shiftedSlots.has(key));
    const unavailable = shiftedResponses.filter((r) => !r.shiftedSlots.has(key));
    return { available, unavailable };
  }, [selectedSlot, shiftedResponses]);

  const highlightSlots = useMemo(() => {
    if (!highlightId) return null;
    const r = shiftedResponses.find((x) => x.id === highlightId);
    return r ? r.shiftedSlots : null;
  }, [highlightId, shiftedResponses]);

  const pendingInvitees = useMemo(() => {
    const responded = new Set(responses.map((r) => r.email.trim().toLowerCase()));
    return invitees.filter((i) => !responded.has(i.email.trim().toLowerCase()));
  }, [invitees, responses]);
  const respondedCount = invitees.length - pendingInvitees.length;

  const allContactEmails = useMemo(() => {
    const set = new Set();
    responses.forEach((r) => set.add(r.email.trim().toLowerCase()));
    invitees.forEach((i) => set.add(i.email.trim().toLowerCase()));
    return Array.from(set);
  }, [responses, invitees]);

  const deleteResponse = async (r) => {
    const confirmed = window.confirm(`¿Eliminar la respuesta de ${r.name}?`);
    if (!confirmed) return;
    await supabase.from("responses").delete().eq("id", r.id);
    setResponses((prev) => prev.filter((x) => x.id !== r.id));
    showToast("Respuesta eliminada.");
  };

  const handleCreateTopic = async (payload) => {
    const created = await createTopic(payload);
    if (created) {
      setTopicId(created.id);
      setShowNewTopicModal(false);
      showToast(`Asunto "${created.name}" creado.`);
    }
  };

  const handleSaveEmail = async () => {
    if (!/\S+@\S+\.\S+/.test(notifyEmail)) {
      showToast("Correo inválido.", "error");
      return;
    }
    setSavingEmail(true);
    const { error } = await supabase.rpc("save_notification",{address:notifyEmail});
    setSavingEmail(false);
    showToast(error ? "No se pudo guardar el correo." : "Correo de notificaciones actualizado.", error ? "error" : "success");
  };

  const clearResponses = async () => {
    if (!selectedTopic) return;
    const confirmed = window.confirm(`¿Borrar TODAS las ${total} respuesta(s) de "${selectedTopic.name}"? El asunto se mantiene, solo se eliminan sus respuestas. No se puede deshacer.`);
    if (!confirmed) return;
    const { error } = await supabase.from("responses").delete().eq("topic_id", selectedTopic.id);
    if (error) {
      showToast("No se pudieron borrar las respuestas.", "error");
      return;
    }
    showToast("Respuestas eliminadas.");
    loadResponses(topicId);
  };

  const exportCSV = () => {
    if (!selectedTopic) return;
    downloadCSVFile(
      `${selectedTopic.name.replace(/\s+/g, "_")}_respuestas.csv`,
      ["nombre", "correo", "telefono", "pais", "edad", "fecha_envio", "bloques_marcados", "observacion"],
      responses.map((r) => [
        r.name, r.email, r.phone || "", r.country ? countryLabel(r.country) : "", r.age || "",
        new Date(r.created_at).toLocaleString("es-CO"),
        (r.slots || []).map((s) => { const [day, idx] = s.split("_"); return `${DAYS.find((d) => d.key === day)?.label} ${HOURS[Number(idx)]}`; }).join(" | "),
        r.notes || "",
      ])
    );
  };

  // Exportar reporte en PDF (Fase 4, #5): resumen del asunto, horario
  // elegido (si ya se cerró), horarios recomendados y lista de participantes.
  // Exportar reporte en PDF (Fase 4/5, #5 rediseño): banda de marca,
  // secciones con tablas con estilo (encabezado en verde, filas alternadas
  // con bordes) y pie de página con numeración en todas las páginas.
  const exportPDF = async () => {
    if (!selectedTopic) return;
    const {default:jsPDF}=await import("jspdf");
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const marginLeft = 16;
    const marginRight = 16;
    const contentWidth = pageWidth - marginLeft - marginRight;
    const pageBottom = 275;
    const mossRGB = [47, 125, 100];
    const inkRGB = [30, 42, 68];
    const inkSoftRGB = [74, 84, 112];
    const slateRGB = [107, 118, 144];
    const stripeRGB = [244, 246, 245];
    let y = 0;

    const ensureSpace = (needed = 8) => {
      if (y + needed > pageBottom) {
        doc.addPage();
        y = 20;
      }
    };

    const sectionTitle = (title) => {
      ensureSpace(14);
      doc.setDrawColor(...mossRGB);
      doc.setLineWidth(1.2);
      doc.line(marginLeft, y, marginLeft + 8, y);
      doc.setFont(undefined, "bold");
      doc.setFontSize(12.5);
      doc.setTextColor(...inkRGB);
      doc.text(title, marginLeft + 12, y + 1.5);
      doc.setFont(undefined, "normal");
      y += 8;
    };

    // Banda superior con el nombre del asunto (marca Gestiona con Cristian)
    doc.setFillColor(...mossRGB);
    doc.rect(0, 0, pageWidth, 34, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.setFont(undefined, "bold");
    doc.text("AGÉNDATE", marginLeft, 12);
    doc.setFont(undefined, "normal");
    doc.setFontSize(17);
    const titleLines = doc.splitTextToSize(selectedTopic.name, contentWidth);
    doc.text(titleLines, marginLeft, 23);
    y = 34 + 10 + (titleLines.length - 1) * 6;

    if (selectedTopic.description) {
      doc.setFontSize(10);
      doc.setTextColor(...inkSoftRGB);
      const lines = doc.splitTextToSize(selectedTopic.description, contentWidth);
      doc.text(lines, marginLeft, y);
      y += lines.length * 5 + 4;
    }

    // Datos generales
    doc.setTextColor(...inkRGB);
    doc.setFontSize(10.5);
    const infoLine = [
      `Zona horaria base: ${countryLabel(selectedTopic.base_country)} (UTC${baseOffset >= 0 ? "+" : ""}${baseOffset})`,
      durationHours > 1 ? `Duración: ${durationHours}h` : null,
      `Respuestas: ${total}`,
    ]
      .filter(Boolean)
      .join("   ·   ");
    doc.text(infoLine, marginLeft, y);
    y += 10;

    if (selectedTopic.status === "closed" && selectedTopic.winner_day) {
      const dayLabel = DAYS.find((d) => d.key === selectedTopic.winner_day)?.label;
      ensureSpace(20);
      doc.setFillColor(...stripeRGB);
      doc.roundedRect(marginLeft, y - 6, contentWidth, 16, 2, 2, "F");
      doc.setFontSize(9.5);
      doc.setTextColor(...slateRGB);
      doc.text("HORARIO ELEGIDO", marginLeft + 5, y);
      doc.setFontSize(13);
      doc.setTextColor(...mossRGB);
      doc.setFont(undefined, "bold");
      doc.text(selectedTopic.meeting_start?pretty(selectedTopic.meeting_start,baseOffset):dayLabel, marginLeft + 5, y + 7);
      doc.setFont(undefined, "normal");
      doc.setTextColor(...inkRGB);
      y += 18;
    }

    // Tabla: horarios recomendados
    sectionTitle("Horarios recomendados");
    if (rankedWindows.length === 0) {
      doc.setFontSize(10);
      doc.setTextColor(...slateRGB);
      doc.text("No hay suficientes datos para recomendar un horario.", marginLeft, y);
      y += 8;
    } else {
      const rows = rankedWindows.slice(0, 5).map((r, i) => {
        const dayLabel = DAYS.find((d) => d.key === r.day)?.label;
        return [`#${i + 1}`, `${dayLabel} · ${HOURS[r.hourIdx]}`, `${r.count}/${total}`, `${total > 0 ? Math.round(r.pct * 100) : 0}%`];
      });
      y = drawSimpleTable(doc, { x: marginLeft, y, width: contentWidth, header: ["#", "Franja", "Disponibles", "%"], colWidths: [14, contentWidth - 14 - 40 - 30, 40, 30], rows, mossRGB, stripeRGB, inkRGB });
    }

    y += 6;

    // Tabla: participantes
    sectionTitle(`Participantes (${total})`);
    if (responses.length === 0) {
      doc.setFontSize(10);
      doc.setTextColor(...slateRGB);
      doc.text("Sin respuestas todavía.", marginLeft, y);
      y += 8;
    } else {
      const rows = responses.map((r) => [r.name, r.email, r.phone || "—"]);
      const col1 = Math.round(contentWidth * 0.3);
      const col2 = Math.round(contentWidth * 0.45);
      const col3 = contentWidth - col1 - col2;
      y = drawSimpleTable(doc, { x: marginLeft, y, width: contentWidth, header: ["Nombre", "Correo", "Teléfono"], colWidths: [col1, col2, col3], rows, mossRGB, stripeRGB, inkRGB });
    }

    // Pie de página con numeración, en todas las páginas
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFontSize(8.5);
      doc.setTextColor(...slateRGB);
      doc.text("Generado por Gestiona con Cristian", marginLeft, 290);
      doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginRight - 28, 290);
    }

    doc.save(`${selectedTopic.name.replace(/\s+/g, "_")}_reporte.pdf`);
  };

  // --- invitados ---
  const addSingleInvitee = async () => {
    if (!/\S+@\S+\.\S+/.test(inviteeEmail)) {
      showToast("Correo inválido.", "error");
      return;
    }
    setAddingInvitees(true);
    const { error } = await supabase.from("invitees").upsert([{ topic_id: topicId, name: inviteeName.trim() || null, email: inviteeEmail.trim().toLowerCase(), is_required: inviteeRequired }], { onConflict: "topic_id,email" });
    setAddingInvitees(false);
    if (error) {
      showToast("No se pudo agregar.", "error");
      return;
    }
    setInviteeName("");
    setInviteeEmail("");
    setInviteeRequired(false);
    loadInvitees(topicId);
    showToast("Invitado agregado.");
  };

  const toggleInviteeRequired = async (inv) => {
    const { error } = await supabase.from("invitees").update({ is_required: !inv.is_required }).eq("id", inv.id);
    if (error) {
      showToast("No se pudo actualizar.", "error");
      return;
    }
    setInvitees((prev) => prev.map((i) => (i.id === inv.id ? { ...i, is_required: !inv.is_required } : i)));
  };

  const handleAddInviteesPaste = async () => {
    const rows = parseInviteeLines(inviteesText, topicId);
    if (rows.length === 0) {
      showToast("No se reconoció ningún correo válido.", "error");
      return;
    }
    setAddingInvitees(true);
    const { error } = await supabase.from("invitees").upsert(rows, { onConflict: "topic_id,email" });
    setAddingInvitees(false);
    if (error) {
      showToast("No se pudieron agregar los invitados.", "error");
      return;
    }
    setInviteesText("");
    loadInvitees(topicId);
    showToast(`${rows.length} invitado(s) agregado(s).`);
  };

  const handleFileImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAddingInvitees(true);
    try {
      let rows = [];
      if (file.name.endsWith(".csv") || file.name.endsWith(".txt")) {
        const text = await file.text();
        rows = parseInviteeLines(text, topicId);
      } else {
        const buf = await file.arrayBuffer();
        const XLSX=await import("xlsx");
        const wb = XLSX.read(buf, { type: "array" });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });
        rows = data
          .map((row) => {
            const cells = (row || []).map((c) => String(c ?? "").trim());
            const emailCell = cells.find((c) => /\S+@\S+\.\S+/.test(c));
            if (!emailCell) return null;
            const nameCell = cells.find((c) => c !== emailCell) || "";
            return { topic_id: topicId, name: nameCell || null, email: emailCell.toLowerCase() };
          })
          .filter(Boolean);
      }
      if (rows.length === 0) {
        showToast("No se encontraron correos válidos en el archivo.", "error");
        return;
      }
      const { error } = await supabase.from("invitees").upsert(rows, { onConflict: "topic_id,email" });
      if (error) throw error;
      loadInvitees(topicId);
      showToast(`${rows.length} invitado(s) importado(s).`);
    } catch (err) {
      showToast("No se pudo leer el archivo.", "error");
    } finally {
      setAddingInvitees(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const deleteInvitee = async (inv) => {
    await supabase.from("invitees").delete().eq("id", inv.id);
    setInvitees((prev) => prev.filter((i) => i.id !== inv.id));
  };

  // Acciones masivas sobre invitados (Fase 5, #9)
  const toggleInviteeSelected = (id) => {
    setSelectedInviteeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllInvitees = () => {
    setSelectedInviteeIds((prev) => (prev.size === invitees.length ? new Set() : new Set(invitees.map((i) => i.id))));
  };

  const bulkMarkRequired = async (value) => {
    if (selectedInviteeIds.size === 0) return;
    const ids = Array.from(selectedInviteeIds);
    const { error } = await supabase.from("invitees").update({ is_required: value }).in("id", ids);
    if (error) {
      showToast("No se pudo actualizar a los seleccionados.", "error");
      return;
    }
    setInvitees((prev) => prev.map((i) => (ids.includes(i.id) ? { ...i, is_required: value } : i)));
    showToast(`${ids.length} invitado(s) actualizado(s).`);
  };

  const bulkDeleteInvitees = async () => {
    if (selectedInviteeIds.size === 0) return;
    const confirmed = window.confirm(`¿Eliminar ${selectedInviteeIds.size} invitado(s) seleccionado(s)?`);
    if (!confirmed) return;
    const ids = Array.from(selectedInviteeIds);
    const { error } = await supabase.from("invitees").delete().in("id", ids);
    if (error) {
      showToast("No se pudieron eliminar los seleccionados.", "error");
      return;
    }
    setInvitees((prev) => prev.filter((i) => !ids.includes(i.id)));
    setSelectedInviteeIds(new Set());
    showToast(`${ids.length} invitado(s) eliminado(s).`);
  };

  const handleSendReminders = async () => {
    if (pendingInvitees.length === 0) return;
    setSendingReminders(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${FUNCTIONS_URL}/send-reminders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ topic_id: topicId, form_url: window.location.origin }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error");
      showToast(`Recordatorio enviado a ${json.sent} persona(s).`);
    } catch (e) {
      showToast("No se pudieron enviar los recordatorios.", "error");
    } finally {
      setSendingReminders(false);
    }
  };

  const copyEmails = async () => {
    try {
      await navigator.clipboard.writeText(allContactEmails.join(", "));
      showToast(`${allContactEmails.length} correo(s) copiado(s) al portapapeles.`);
    } catch {
      showToast("No se pudo copiar. Hazlo manualmente.", "error");
    }
  };

  // Enlace público de solo lectura del resultado (Fase 4, #8). No requiere
  // login; muestra únicamente el horario elegido, sin datos de participantes
  // (ver la vista pública "public_topic_results" y PublicResultView).
  const copyResultLink = async (id) => {
    const url = `${window.location.origin}${window.location.pathname}?result=${id}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Enlace del resultado copiado al portapapeles.");
    } catch {
      showToast(`No se pudo copiar automáticamente. Aquí está el enlace: ${url}`, "error");
    }
  };

  if (!loadingTopics && topics.length === 0) {
    return (
      <>
        {showNewTopicModal && <NewTopicModal onCreate={handleCreateTopic} onClose={() => setShowNewTopicModal(false)} />}
        <Card>
          <EmptyState icon={<Calendar size={28} color={COLORS.slate} />} title="Todavía no hay asuntos" text="Crea tu primer asunto para empezar a recibir respuestas de disponibilidad." />
          <div style={{ textAlign: "center", marginTop: 12 }}>
            {!isViewer && <button onClick={() => setShowNewTopicModal(true)} style={primaryButtonStyle}><Plus size={15} /> Crear asunto</button>}
          </div>
        </Card>
      </>
    );
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      {showNewTopicModal && <NewTopicModal onCreate={handleCreateTopic} onClose={() => setShowNewTopicModal(false)} />}
      {closeModalOpen && selectedTopic && (
        <CloseTopicModal contacts={allContactEmails}
          topic={selectedTopic}
          responses={responses}
          rankedWindows={rankedWindows}
          durationHours={durationHours}
          onClose={() => setCloseModalOpen(false)}
          onConfirm={async (notifyEmails, manualPick) => {
            if(await closeTopic(selectedTopic, notifyEmails, manualPick))setCloseModalOpen(false);
          }}
        />
      )}

      <Card>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <FieldLabel noMargin>Asunto</FieldLabel>
            <SelectBox
              value={topicId}
              onChange={setTopicId}
              disabled={loadingTopics}
              options={visibleTopics.map((t) => ({ value: t.id, label: `${t.name}${t.status === "closed" ? " (cerrado)" : ""}${t.archived_at ? " (archivado)" : ""}` }))}
            />
            <label style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: COLORS.slate }}>
              <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Ver archivados
            </label>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {isViewer && (
              <span style={{ fontSize: 11.5, fontFamily: "IBM Plex Mono, monospace", color: COLORS.ochre, background: "rgba(201,134,43,0.12)", padding: "5px 10px", borderRadius: 20, border: "1px solid rgba(201,134,43,0.3)" }}>modo solo lectura</span>
            )}
            <LiveBadge active={liveFlash} />
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "IBM Plex Mono, monospace", fontSize: 13, color: COLORS.inkSoft, ...glassPanelStyle("6px 12px") }}>
              <Users size={14} />
              {total} respuesta{total !== 1 ? "s" : ""}
            </div>
          </div>
        </div>

        {!isViewer && (
          <>
            <ToolbarDivider label="Este asunto" />
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button onClick={() => setShowNewTopicModal(true)} style={ghostButtonStyle}><Plus size={15} /> Nuevo asunto</button>
              {selectedTopic && (
                <button onClick={() => duplicateTopic(selectedTopic)} style={ghostButtonStyle}><Copy size={15} /> Duplicar</button>
              )}
              {selectedTopic && !selectedTopic.archived_at && (
                <button disabled={loadingResponses} onClick={() => setCloseModalOpen(true)} style={primaryButtonStyle}>
                  <Send size={15} /> {hasPreviousWinner ? "Editar hora y enlace" : "Definir horario definitivo"}
                </button>
              )}
              {selectedTopic && selectedTopic.status === "closed" && (
                <button onClick={() => reopenTopic(selectedTopic)} style={{ ...ghostButtonStyle, color: COLORS.moss }}><RotateCcw size={15} /> Reabrir</button>
              )}
              {selectedTopic && !selectedTopic.archived_at && (
                <button title="Archivar asunto" onClick={() => archiveTopic(selectedTopic)} style={ghostButtonStyle}><ArrowLeft size={15} style={{ transform: "rotate(-90deg)" }} /> Archivar</button>
              )}
              {selectedTopic && selectedTopic.archived_at && (
                <button title="Desarchivar asunto" onClick={() => unarchiveTopic(selectedTopic)} style={{ ...ghostButtonStyle, color: COLORS.moss }}><RotateCcw size={15} /> Desarchivar</button>
              )}
              {selectedTopic && total > 0 && (
                <button onClick={clearResponses} style={{ ...ghostButtonStyle, color: COLORS.alert }}><Eraser size={15} /> Limpiar respuestas</button>
              )}
              {selectedTopic && (
                <button title="Eliminar asunto (permanente)" onClick={() => deleteTopic(selectedTopic)} style={{ ...iconButtonStyle, color: COLORS.alert }}><Trash2 size={15} /></button>
              )}
            </div>
          </>
        )}

        {selectedTopic && total > 0 && (
          <>
            <ToolbarDivider label="Exportar y compartir" />
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button onClick={exportCSV} style={ghostButtonStyle}><Download size={15} /> Exportar CSV</button>
              <button onClick={exportPDF} style={ghostButtonStyle}><Download size={15} /> Exportar PDF</button>
                {selectedTopic.status==="open"&&<Share title={selectedTopic.name} view="form" id={selectedTopic.id}/>}
              {selectedTopic.status === "closed" && selectedTopic.winner_day && (
                <button onClick={() => copyResultLink(selectedTopic.id)} style={ghostButtonStyle}><Copy size={15} /> Compartir resultado</button>
              )}
            </div>
          </>
        )}

        {selectedTopic?.description && (
          <p style={{ margin: "14px 0 0", fontSize: 13, color: COLORS.inkSoft, background: "rgba(255,255,255,0.35)", padding: "9px 12px", borderRadius: 10, whiteSpace: "pre-wrap" }}>{selectedTopic.description}</p>
        )}
        {selectedTopic && (
          <div style={{ marginTop: 10, fontSize: 12, color: COLORS.slate, fontFamily: "IBM Plex Mono, monospace" }}>
            Zona horaria base: {countryLabel(selectedTopic.base_country)} (UTC{baseOffset >= 0 ? "+" : ""}{baseOffset})
            {durationHours > 1 && ` · Duración: ${durationHours}h por bloque`}
            {selectedTopic.mode === "specific_date" && selectedTopic.specific_date && ` · Fecha: ${new Date(`${selectedTopic.specific_date}T00:00:00`).toLocaleDateString("es-CO")}`}
            {outOfRangeTotal > 0 && ` · ${outOfRangeTotal} bloque(s) de otro país fuera del horario visible (${START_HOUR}h-${END_HOUR}h) no se cuentan`}
            {hasPreviousWinner && ` · Horario acordado: ${previousWinnerLabel}`}
          </div>
        )}
        {selectedTopic?.status==="closed"&&selectedTopic.meeting_start&&<><Countdown start={selectedTopic.meeting_start} end={selectedTopic.meeting_end}/><Room value={privateRoom}/></>}
        {selectedTopic && <ReminderPanel key={selectedTopic.id} item={selectedTopic} kind="topics" {...{isViewer,showToast}}/>}
        {scheduleChanged && (
          <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "10px 14px", borderRadius: 12, background: "rgba(240,220,220,0.5)", border: `1px solid rgba(176,82,79,0.3)` }}>
            <AlertCircle size={16} color={COLORS.alert} />
            <span style={{ fontSize: 13, color: COLORS.alert, flex: "1 1 260px" }}>
              El horario acordado anteriormente (<strong>{previousWinnerLabel}</strong>) ya no es el óptimo con las respuestas actuales. Ahora el mejor es <strong>{best ? `${DAYS.find((d) => d.key === best.day)?.label} · ${HOURS[best.hourIdx]}` : "—"}</strong>.
            </span>
            <button onClick={() => setCloseModalOpen(true)} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5, color: COLORS.alert }}>
              <Send size={13} /> Reprogramar ahora
            </button>
          </div>
        )}
      </Card>

      <Card>
        <FieldLabel>Correo para recibir reportes</FieldLabel>
        <p style={{ margin: "0 0 10px", fontSize: 13, color: COLORS.inkSoft }}>A esta dirección se envía siempre el resumen y la recomendación de horario cuando cierras un asunto.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <div style={{ position: "relative", flex: "1 1 260px", minWidth: 0 }}>
            <Mail size={15} style={{ position: "absolute", left: 11, top: 11, color: COLORS.slate }} />
            <input value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)} placeholder="tu-correo@ejemplo.com" style={{ ...inputStyle, paddingLeft: 34, width: "100%", boxSizing: "border-box" }} />
          </div>
          <button onClick={handleSaveEmail} disabled={savingEmail} style={{ ...primaryButtonStyle, opacity: savingEmail ? 0.6 : 1 }}>{savingEmail ? "Guardando…" : "Guardar"}</button>
        </div>
      </Card>

      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <FieldLabel noMargin>Invitados</FieldLabel>
          {invitees.length > 0 && <span style={{ fontSize: 12, fontFamily: "IBM Plex Mono, monospace", color: COLORS.slate }}>{respondedCount} de {invitees.length} respondieron</span>}
        </div>
        <p style={{ margin: "6px 0 10px", fontSize: 13, color: COLORS.inkSoft }}>Agrega quién debe responder este asunto para saber a quién le falta. Marca como "obligatorio" a quien sí o sí debe estar en el horario elegido.</p>

        <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
          <button onClick={() => setInviteMethod("single")} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5, ...(inviteMethod === "single" ? { background: "linear-gradient(135deg,#2F7D64,#1E2A44)", color: "#fff" } : {}) }}>Uno por uno</button>
          <button onClick={() => setInviteMethod("paste")} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5, ...(inviteMethod === "paste" ? { background: "linear-gradient(135deg,#2F7D64,#1E2A44)", color: "#fff" } : {}) }}>Pegar varios</button>
          <button onClick={() => setInviteMethod("file")} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5, ...(inviteMethod === "file" ? { background: "linear-gradient(135deg,#2F7D64,#1E2A44)", color: "#fff" } : {}) }}>Importar archivo</button>
        </div>

        {inviteMethod === "single" && (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <input value={inviteeName} onChange={(e) => setInviteeName(e.target.value)} placeholder="Nombre (opcional)" style={{ ...inputStyle, flex: "1 1 160px" }} />
            <input value={inviteeEmail} onChange={(e) => setInviteeEmail(e.target.value)} placeholder="correo@ejemplo.com" style={{ ...inputStyle, flex: "1 1 200px" }} onKeyDown={(e) => e.key === "Enter" && addSingleInvitee()} />
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: COLORS.inkSoft }}>
              <input type="checkbox" checked={inviteeRequired} onChange={(e) => setInviteeRequired(e.target.checked)} /> Obligatorio
            </label>
            <button onClick={addSingleInvitee} disabled={addingInvitees} style={{ ...primaryButtonStyle, opacity: addingInvitees ? 0.6 : 1 }}><UserPlus size={15} /> Agregar</button>
          </div>
        )}

        {inviteMethod === "paste" && (
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
            <textarea value={inviteesText} onChange={(e) => setInviteesText(e.target.value)} placeholder={"Ej:\nMaría Pérez <maria@correo.com>\njuan@correo.com"} rows={3} style={{ ...inputStyle, flex: "1 1 260px", fontFamily: "Inter, sans-serif", resize: "vertical" }} />
            <button onClick={handleAddInviteesPaste} disabled={addingInvitees} style={{ ...primaryButtonStyle, opacity: addingInvitees ? 0.6 : 1 }}><UserPlus size={15} /> Agregar</button>
          </div>
        )}

        {inviteMethod === "file" && (
          <div>
            <input ref={fileInputRef} type="file" accept=".csv,.txt,.xlsx,.xls" onChange={handleFileImport} style={{ display: "none" }} />
            <button onClick={() => fileInputRef.current?.click()} disabled={addingInvitees} style={{ ...primaryButtonStyle, opacity: addingInvitees ? 0.6 : 1 }}>
              <FileSpreadsheet size={15} /> {addingInvitees ? "Importando…" : "Elegir archivo .csv / .xlsx"}
            </button>
            <p style={{ fontSize: 12, color: COLORS.slate, marginTop: 6 }}>Debe tener el correo en alguna columna; si hay otra columna con texto, se toma como nombre. Después de importar puedes marcar como "obligatorio" a quien haga falta desde la lista de abajo.</p>
          </div>
        )}

        {invitees.length > 0 && (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 14, marginBottom: 8 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: COLORS.slate }}>
                <input type="checkbox" checked={selectedInviteeIds.size > 0 && selectedInviteeIds.size === invitees.length} onChange={toggleSelectAllInvitees} /> Seleccionar todos
              </label>
              {selectedInviteeIds.size > 0 && (
                <>
                  <span style={{ fontSize: 12, color: COLORS.slate, fontFamily: "IBM Plex Mono, monospace" }}>{selectedInviteeIds.size} seleccionado(s)</span>
                  <button onClick={() => bulkMarkRequired(true)} style={{ ...ghostButtonStyle, padding: "5px 10px", fontSize: 12 }}><Star size={12} /> Marcar obligatorio</button>
                  <button onClick={() => bulkMarkRequired(false)} style={{ ...ghostButtonStyle, padding: "5px 10px", fontSize: 12 }}><Star size={12} /> Quitar obligatorio</button>
                  <button onClick={bulkDeleteInvitees} style={{ ...ghostButtonStyle, padding: "5px 10px", fontSize: 12, color: COLORS.alert }}><Trash2 size={12} /> Eliminar seleccionados</button>
                </>
              )}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {invitees.map((inv) => {
                const responded = !pendingInvitees.some((p) => p.id === inv.id);
                return (
                  <div key={inv.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 10px", borderRadius: 20, fontSize: 12.5, background: responded ? "rgba(220,240,230,0.6)" : "rgba(240,220,220,0.5)", color: responded ? COLORS.moss : COLORS.alert, border: `1px solid ${responded ? "rgba(47,125,100,0.25)" : "rgba(176,82,79,0.25)"}` }}>
                    <input type="checkbox" checked={selectedInviteeIds.has(inv.id)} onChange={() => toggleInviteeSelected(inv.id)} style={{ margin: 0 }} />
                    {responded ? <Check size={12} /> : <AlertCircle size={12} />}
                    {inv.name || inv.email}{inv.received_at?" · Recibida":""}{inv.proposed_time?" · Propone "+new Date(inv.proposed_time).toLocaleString("es-CO"):""}
                    <button title={inv.is_required ? "Quitar obligatorio" : "Marcar como obligatorio"} onClick={() => toggleInviteeRequired(inv)} style={{ ...iconButtonStyle, padding: 0, color: inv.is_required ? COLORS.ochre : "inherit", opacity: inv.is_required ? 1 : 0.5 }}>
                      <Star size={12} fill={inv.is_required ? COLORS.ochre : "none"} />
                    </button>
                    <button onClick={() => deleteInvitee(inv)} style={{ ...iconButtonStyle, padding: 0, color: "inherit", opacity: 0.6 }}><X size={12} /></button>
                  </div>
                );
              })}
            </div>
            {pendingInvitees.length > 0 && (
              <button onClick={handleSendReminders} disabled={sendingReminders} style={{ ...ghostButtonStyle, marginTop: 12, opacity: sendingReminders ? 0.6 : 1 }}>
                <BellRing size={15} /> {sendingReminders ? "Enviando…" : `Enviar invitación / recordatorio a ${pendingInvitees.length} pendiente(s)`}
              </button>
            )}
          </>
        )}
      </Card>

      {loadingResponses ? (
        <Card><p style={{ color: COLORS.slate, fontSize: 14 }}>Cargando respuestas…</p></Card>
      ) : total === 0 ? (
        <Card><EmptyState icon={<AlertCircle size={28} color={COLORS.slate} />} title="Sin respuestas todavía" text="Comparte la pestaña Agenda con tu equipo para este asunto. Esta pantalla se actualiza sola en cuanto llegue la primera." /></Card>
      ) : (
        <>
          {best && selectedTopic?.status==="open" && !selectedTopic.archived_at && (
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", ...glassPanelStyle("10px 16px"), background: "rgba(220,240,230,0.55)", fontSize: 14, color: COLORS.moss }}>
              <div style={{ display: "flex", alignItems: "center", flexWrap:"wrap", gap: 10 }}>
                <Sparkles size={16} />
                {!isViewer&&selectedTopic.status==="open"&&<button style={primaryButtonStyle} onClick={()=>setCloseModalOpen(true)}>Confirmar o elegir otra hora</button>}<span><strong>Mejor horario:</strong> {DAYS.find((d) => d.key === best.day).label} · {HOURS[best.hourIdx]}{durationHours > 1 ? ` (${durationHours}h)` : ""} — {best.count} de {total} personas disponibles ({total > 0 ? Math.round((best.count / total) * 100) : 0}%)</span>
              </div>
              <div style={{ display: "flex", gap: 8, marginLeft: "auto", flexWrap: "wrap" }}>
                <button onClick={() => { const { start, end } = meetingOccurrence(selectedTopic, best.day, best.hourIdx, durationHours); const title = `${selectedTopic?.name || "Reunión"} (${DAYS.find((d) => d.key === best.day).label} · ${HOURS[best.hourIdx]})`; window.open(buildGoogleCalendarUrl(title, start, end, allContactEmails), "_blank"); }} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5 }}>
                  <CalendarPlus size={14} /> Google Calendar
                </button>
                <button onClick={() => { const { start, end } = meetingOccurrence(selectedTopic, best.day, best.hourIdx, durationHours); const title = `${selectedTopic?.name || "Reunión"} (${DAYS.find((d) => d.key === best.day).label} · ${HOURS[best.hourIdx]})`; downloadICS(title, start, end); }} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5 }}>
                  <Download size={14} /> .ics
                </button>
                <button onClick={copyEmails} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5 }}>
                  <Copy size={14} /> Copiar correos ({allContactEmails.length})
                </button>
              </div>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 20 }}>
            <Card>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                <FieldLabel noMargin>{viewMode === "calendar" ? "Vista de calendario" : "Mapa de calor de disponibilidad"}</FieldLabel>
                <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <button onClick={() => setViewMode(viewMode === "heatmap" ? "calendar" : "heatmap")} style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5 }}>
                    <Calendar size={13} /> {viewMode === "heatmap" ? "Ver como calendario" : "Ver como mapa de calor"}
                  </button>
                  <Legend />
                </div>
              </div>
              <div style={{ marginTop: 14 }}>
                {viewMode === "calendar" ? (
                  <CalendarGridView days={daysForGrid} counts={counts} total={total} best={best} durationHours={durationHours} selectedSlot={selectedSlot} onSelectSlot={(day, hourIdx) => setSelectedSlot({ day, hourIdx })} />
                ) : (
                  <AvailabilityGrid days={daysForGrid} mode="heatmap" counts={counts} total={total} selectedSlot={selectedSlot} onSelectSlot={(day, hourIdx) => setSelectedSlot({ day, hourIdx })} highlightSlots={highlightSlots} />
                )}
              </div>
              {highlightId && (
                <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: COLORS.inkSoft }}>
                  Mostrando disponibilidad individual de <strong>{responses.find((r) => r.id === highlightId)?.name}</strong>
                  <button onClick={() => setHighlightId(null)} style={{ ...iconButtonStyle, padding: 2 }}><X size={13} /></button>
                </div>
              )}
            </Card>

            {selectedSlot && slotDetail && (
              <Card>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <FieldLabel noMargin>{DAYS.find((d) => d.key === selectedSlot.day).label} · {HOURS[selectedSlot.hourIdx]}</FieldLabel>
                  <button onClick={() => setSelectedSlot(null)} style={iconButtonStyle}><X size={15} /></button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginTop: 12 }}>
                  <PersonList title={`No disponibles (${slotDetail.unavailable.length})`} people={slotDetail.unavailable} color={COLORS.alert} bg="rgba(240,220,220,0.5)" />
                  <PersonList title={`Disponibles (${slotDetail.available.length})`} people={slotDetail.available} color={COLORS.moss} bg="rgba(220,240,230,0.5)" />
                </div>
              </Card>
            )}

            <Card>
              <FieldLabel>Buscar por persona</FieldLabel>
              <p style={{ margin: "0 0 12px", fontSize: 13, color: COLORS.inkSoft }}>Selecciona a alguien para ver su disponibilidad individual resaltada en el mapa de calor.</p>
              <div style={{ position: "relative", marginBottom: 12 }}>
                <Search size={15} style={{ position: "absolute", left: 11, top: 11, color: COLORS.slate }} />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nombre o correo…" style={{ ...inputStyle, paddingLeft: 34, width: "100%" }} />
              </div>
              <div style={{ display: "grid", gap: 6, maxHeight: 340, overflowY: "auto" }}>
                {filteredRespondents.map((r) => (
                  <div key={r.id} style={{ padding: "9px 12px", borderRadius: 12, background: highlightId === r.id ? "rgba(201,134,43,0.14)" : "rgba(255,255,255,0.35)", cursor: "pointer", border: highlightId === r.id ? `1px solid ${COLORS.ochre}` : "1px solid rgba(255,255,255,0.5)" }} onClick={() => setHighlightId(highlightId === r.id ? null : r.id)}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{r.name}</div>
                        <div style={{ fontSize: 12, color: COLORS.slate }}>
                          {r.email}{r.phone ? ` · ${r.phone}` : ""}{r.country ? ` · ${countryLabel(r.country)}` : ""}{r.age ? ` · ${r.age} años` : ""}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 11.5, fontFamily: "IBM Plex Mono, monospace", color: COLORS.slate }}>{(r.slots || []).length} bloques</span>
                        <button title="Eliminar respuesta" onClick={(e) => { e.stopPropagation(); deleteResponse(r); }} style={{ ...iconButtonStyle, color: COLORS.alert }}><Trash2 size={14} /></button>
                      </div>
                    </div>
                    {r.notes && (
                      <div style={{ marginTop: 6, display: "flex", gap: 6, alignItems: "flex-start", fontSize: 12, color: COLORS.inkSoft, fontStyle: "italic" }}>
                        <MessageSquare size={12} style={{ marginTop: 2, flexShrink: 0 }} />
                        <span>{r.notes}</span>
                      </div>
                    )}
                  </div>
                ))}
                {filteredRespondents.length === 0 && <p style={{ fontSize: 13, color: COLORS.slate }}>Sin resultados.</p>}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function LiveBadge({ active }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontFamily: "IBM Plex Mono, monospace", color: active ? "#fff" : COLORS.moss, padding: "6px 10px", borderRadius: 20, background: active ? "linear-gradient(135deg, #2F7D64, #4EA085)" : "rgba(220,240,230,0.5)", border: `1px solid ${active ? "transparent" : "rgba(47,125,100,0.25)"}`, transition: "all 0.3s ease" }} title="El panel se actualiza automáticamente cuando llega una respuesta nueva">
      <Radio size={11} />
      en vivo
    </div>
  );
}

function PersonList({ title, people, color, bg }) {
  return (
    <div>
      <div style={{ fontSize: 12.5, fontWeight: 700, color, marginBottom: 8, fontFamily: "IBM Plex Mono, monospace" }}>{title}</div>
      <div style={{ display: "grid", gap: 5, maxHeight: 220, overflowY: "auto" }}>
        {people.length === 0 && <span style={{ fontSize: 12.5, color: COLORS.slate }}>—</span>}
        {people.map((p) => (
          <div key={p.id} style={{ fontSize: 13, background: bg, borderRadius: 8, padding: "6px 10px", color: COLORS.ink }}>
            <div>{p.name}</div>
            {p.notes && <div style={{ fontSize: 11.5, color: COLORS.inkSoft, fontStyle: "italic", marginTop: 2 }}>{p.notes}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyState({ icon, title, text }) {
  return (
    <div style={{ textAlign: "center", padding: "30px 10px" }}>
      <div style={{ marginBottom: 10 }}>{icon}</div>
      <div style={{ fontFamily: "Fraunces, serif", fontSize: 18, fontWeight: 600, marginBottom: 4 }}>{title}</div>
      <p style={{ color: COLORS.inkSoft, fontSize: 13.5, margin: 0 }}>{text}</p>
    </div>
  );
}

function Legend() {
  const items = [
    { label: "Óptimo ≥70%", color: COLORS.moss },
    { label: "Viable 45–69%", color: COLORS.mossLight },
    { label: "Respaldo 25–44%", color: COLORS.ochre },
    { label: "Descartar 1–24%", color: "rgba(200,190,160,0.7)" },
    { label: "Imposible 0%", color: COLORS.alert },
  ];
  return (
    <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
      {items.map((it) => (
        <div key={it.label} style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <span style={{ width: 11, height: 11, borderRadius: 4, background: it.color, display: "inline-block", border: "1px solid rgba(255,255,255,0.6)" }} />
          <span style={{ fontSize: 11.5, color: COLORS.inkSoft, fontFamily: "IBM Plex Mono, monospace" }}>{it.label}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------------------------- availability grid ---------------------------- */

function bucketColor(pct) {
  if (pct === 0) return { bg: "rgba(176,82,79,0.75)", fg: "#fff" };
  if (pct < 0.25) return { bg: "rgba(210,195,155,0.55)", fg: COLORS.ink };
  if (pct < 0.45) return { bg: "rgba(201,134,43,0.75)", fg: "#fff" };
  if (pct < 0.7) return { bg: "rgba(78,160,133,0.8)", fg: "#fff" };
  return { bg: "rgba(47,125,100,0.9)", fg: "#fff" };
}

/* ---------------------------- vista de calendario (Fase 3) ---------------------------- */
// Alternativa visual al mapa de calor: en vez de una tabla con porcentajes,
// se ve más como un calendario semanal (días en columnas, horas en filas
// continuas), con el mejor bloque marcado con una estrella. Usa los mismos
// datos (counts/total) que el mapa de calor, solo cambia la presentación.
function CalendarGridView({ days, counts, total, best, durationHours, selectedSlot, onSelectSlot }) {
  const gridDays = days || DAYS;
  return (
    <div className="gcHours" tabIndex={0} aria-label="Horarios, desliza para ver los demás días" style={{ overflowX: "auto", borderRadius: 16, border: "1px solid rgba(255,255,255,0.5)", background: "rgba(255,255,255,0.25)" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `70px repeat(${gridDays.length}, minmax(84px, 1fr))`,
          minWidth: gridDays.length <= 1 ? 220 : 560,
        }}
      >
        <div />
        {gridDays.map((d) => (
          <div key={d.key} style={{ textAlign: "center", fontFamily: "IBM Plex Mono, monospace", fontSize: 12, fontWeight: 600, color: COLORS.inkSoft, padding: "8px 4px", borderBottom: "1px solid rgba(255,255,255,0.5)" }}>
            {d.short}
          </div>
        ))}
        {HOURS.map((hourLabel, hourIdx) => (
          <Fragment key={hourIdx}>
            <div style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10.5, color: COLORS.slate, padding: "4px 6px", borderRight: "1px solid rgba(255,255,255,0.5)", display: "flex", alignItems: "center" }}>
              {hourLabel.split(" - ")[0]}
            </div>
            {gridDays.map((d) => {
              const cnt = (counts[d.key] || [])[hourIdx] || 0;
              const pct = total > 0 ? cnt / total : 0;
              const { bg, fg } = bucketColor(pct);
              const isBest = best && best.day === d.key && hourIdx >= best.hourIdx && hourIdx < best.hourIdx + durationHours;
              const isSelected = selectedSlot && selectedSlot.day === d.key && selectedSlot.hourIdx === hourIdx;
              return (
                <div
                  key={`${d.key}-${hourIdx}`}
                  onClick={() => onSelectSlot(d.key, hourIdx)}
                  title={`${cnt}/${total} disponibles (${Math.round(pct * 100)}%)`}
                  style={{
                    background: bg,
                    color: fg,
                    minHeight: 32,
                    borderBottom: "1px solid rgba(255,255,255,0.25)",
                    borderLeft: "1px solid rgba(255,255,255,0.25)",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    position: "relative",
                    outline: isSelected ? `2px solid ${COLORS.ink}` : "none",
                    outlineOffset: isSelected ? -2 : 0,
                  }}
                >
                  {isBest && <Star size={11} color="#fff" fill="#fff" style={{ position: "absolute", top: 3, right: 3 }} />}
                  <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10.5, fontWeight: 600 }}>{Math.round(pct * 100)}%</span>
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}

function AvailabilityGrid({ days, mode, selected, onToggleCell, onToggleColumn, onToggleRow, counts, total, selectedSlot, onSelectSlot, highlightSlots, singleSelect, disabledKeys, cellLabels }) {
  const gridDays = days || DAYS;
  const allowBulkToggle = mode === "edit" && !singleSelect;
  return (
    <div className="gcHours" tabIndex={0} aria-label="Horarios, desliza para ver los demás días" style={{ overflowX: "auto", borderRadius: 16, border: "1px solid rgba(255,255,255,0.5)", background: "rgba(255,255,255,0.25)" }}>
      <table style={{ borderCollapse: "collapse", width: "100%", minWidth: gridDays.length <= 1 ? 220 : 560 }}>
        <thead>
          <tr>
            <th style={cornerCellStyle}></th>
            {gridDays.map((d) => (
              <th key={d.key} onClick={allowBulkToggle ? () => onToggleColumn(d.key) : undefined} style={{ ...headerCellStyle, cursor: allowBulkToggle ? "pointer" : "default" }} title={allowBulkToggle ? `Marcar/desmarcar todo ${d.label}` : d.label}>{d.short}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HOURS.map((hourLabel, hourIdx) => (
            <tr key={hourLabel}>
              <td onClick={allowBulkToggle ? () => onToggleRow(hourIdx) : undefined} style={{ ...hourCellStyle, cursor: allowBulkToggle ? "pointer" : "default" }}>{hourLabel}</td>
              {gridDays.map((d) => {
                const key = slotKey(d.key, hourIdx);
                if (mode === "edit") {
                  const isOn = selected.has(key);
                  const isDisabled = !!disabledKeys?.has(key) && !isOn;
                  const label = cellLabels?.[key];
                  return (
                    <td
                      key={key}
                      onClick={() => !isDisabled && onToggleCell(d.key, hourIdx)}
                      style={{
                        ...gridCellStyle,
                        background: isOn ? "rgba(47,125,100,0.85)" : isDisabled ? "rgba(176,82,79,0.18)" : "rgba(255,255,255,0.35)",
                        cursor: isDisabled ? "not-allowed" : "pointer",
                        opacity: isDisabled ? 0.7 : 1,
                      }}
                      title={label ? `Cupos: ${label}` : undefined}
                    >
                      {isOn ? (
                        <Check size={13} color="#fff" style={{ display: "block", margin: "0 auto" }} />
                      ) : label ? (
                        <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 10, color: isDisabled ? COLORS.alert : COLORS.slate }}>{label}</span>
                      ) : null}
                    </td>
                  );
                }
                const cnt = (counts[d.key] || [])[hourIdx] || 0;
                const pct = total > 0 ? cnt / total : 0;
                const { bg, fg } = bucketColor(pct);
                const isSelected = selectedSlot && selectedSlot.day === d.key && selectedSlot.hourIdx === hourIdx;
                const isHighlighted = highlightSlots && highlightSlots.has(key);
                return (
                  <td key={key} onClick={() => onSelectSlot(d.key, hourIdx)} title={`${cnt}/${total} disponibles (${Math.round(pct * 100)}%)`} style={{ ...gridCellStyle, background: bg, color: fg, cursor: "pointer", outline: isSelected ? `2px solid ${COLORS.ink}` : "none", outlineOffset: isSelected ? -2 : 0, boxShadow: isHighlighted ? `inset 0 0 0 3px ${COLORS.ochre}` : "none", fontFamily: "IBM Plex Mono, monospace", fontSize: 11.5, fontWeight: 600 }}>
                    {Math.round(pct * 100)}%
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------------------------- ui atoms ---------------------------------- */

function Card({ children }) {
  return (
    <div className="gcPanel" style={{ background: COLORS.glassBg, backdropFilter: "blur(22px)", WebkitBackdropFilter: "blur(22px)", borderRadius: 20, border: `1px solid ${COLORS.glassBorder}`, padding: "clamp(14px,2.4vw,26px)", boxShadow: "0 4px 18px #18181706" }}>
      {children}
    </div>
  );
}

function FieldLabel({ children, noMargin }) {
  return <div style={{ fontFamily: "Fraunces, serif", fontWeight: 600, fontSize: 16.5, color: COLORS.ink, marginBottom: noMargin ? 0 : 4 }}>{children}</div>;
}

function SelectBox({ value, onChange, options, placeholder, disabled }) {
  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} style={{ appearance: "none", WebkitAppearance: "none", padding: "9px 34px 9px 14px", borderRadius: 12, border: `1px solid ${COLORS.glassBorder}`, background: COLORS.glassInput, backdropFilter: "blur(10px)", fontSize: 13.5, fontFamily: "Inter, sans-serif", color: COLORS.ink, minWidth: 220, cursor: disabled ? "default" : "pointer" }}>
        {options.length === 0 && <option value="">{placeholder || "Sin opciones"}</option>}
        {options.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
      <ChevronDown size={15} style={{ position: "absolute", right: 10, top: 10, pointerEvents: "none", color: COLORS.slate }} />
    </div>
  );
}

const inputStyle = {
  padding: "9px 14px", borderRadius: 12, border: `1px solid ${COLORS.glassBorder}`, fontSize: 13.5,
  fontFamily: "Inter, sans-serif", outline: "none", color: COLORS.ink, boxSizing: "border-box",
  background: COLORS.glassInput, backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)",
};

const primaryButtonStyle = {
  display: "flex", alignItems: "center", gap: 6,
  background: "#21211f", color: "#fff", border: "none", borderRadius: 12,
  padding: "9px 16px", fontSize: 13.5, fontFamily: "Inter, sans-serif", fontWeight: 600, cursor: "pointer",
  boxShadow: "0 3px 7px #18181712",
};

const ghostButtonStyle = {
  display: "flex", alignItems: "center", gap: 6, background: "rgba(255,255,255,0.4)", color: COLORS.ink,
  border: `1px solid ${COLORS.glassBorder}`, borderRadius: 12, padding: "9px 14px", fontSize: 13.5,
  fontFamily: "Inter, sans-serif", fontWeight: 600, cursor: "pointer", backdropFilter: "blur(10px)",
};

// Botones para navegar a OTRAS secciones (Eventos, Administradores,
// Historial) — visualmente distintos de las acciones sobre el asunto
// actual, para que no se confundan entre sí (sin relleno, solo borde).
const sectionNavButtonStyle = {
  display: "flex", alignItems: "center", gap: 6, background: "transparent", color: COLORS.inkSoft,
  border: `1px dashed ${COLORS.glassBorder}`, borderRadius: 12, padding: "8px 14px", fontSize: 13,
  fontFamily: "Inter, sans-serif", fontWeight: 600, cursor: "pointer",
};

// Separador con etiqueta para agrupar visualmente los botones del panel
// admin por categoría (evita la sensación de "botonera" sin organizar).
function ToolbarDivider({ label }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "14px 0 10px" }}>
      <span style={{ fontSize: 10.5, fontFamily: "IBM Plex Mono, monospace", fontWeight: 600, color: COLORS.slate, letterSpacing: "0.06em", textTransform: "uppercase", whiteSpace: "nowrap" }}>{label}</span>
      <div style={{ flex: 1, height: 1, background: "rgba(30,42,68,0.1)" }} />
    </div>
  );
}

const iconButtonStyle = { background: "transparent", border: "none", cursor: "pointer", padding: 4, display: "flex", alignItems: "center", color: COLORS.inkSoft };

const cornerCellStyle = { width: 90 };

const headerCellStyle = { fontFamily: "IBM Plex Mono, monospace", fontSize: 12, fontWeight: 600, color: COLORS.inkSoft, padding: "8px 4px", textAlign: "center", borderBottom: "1px solid rgba(255,255,255,0.5)" };

const hourCellStyle = { fontFamily: "IBM Plex Mono, monospace", fontSize: 11.5, color: COLORS.inkSoft, padding: "5px 8px", whiteSpace: "nowrap", borderRight: "1px solid rgba(255,255,255,0.5)" };

const gridCellStyle = { width: 62, height: 34, textAlign: "center", border: "1px solid rgba(30,42,68,0.18)", transition: "background 0.15s ease" };
