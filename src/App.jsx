import { useState, useEffect, useCallback, useMemo, useRef } from "react";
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
} from "lucide-react";
import { supabase, FUNCTIONS_URL, SUPABASE_ANON_KEY } from "./lib/supabaseClient";

/* ---------------------------------------------------------------
   Agéndate — coordinador de disponibilidad para reuniones
   Conectado a Supabase, con login de admin, actualización en
   tiempo real y estética Glassmorphism.
----------------------------------------------------------------*/

const COLORS = {
  ink: "#1E2A44",
  inkSoft: "#4A5470",
  slate: "#6B7690",
  moss: "#2F7D64",
  mossLight: "#4EA085",
  ochre: "#C9862B",
  alert: "#B0524F",
  glassBg: "rgba(255,255,255,0.5)",
  glassBgStrong: "rgba(255,255,255,0.72)",
  glassBorder: "rgba(255,255,255,0.65)",
  glassInput: "rgba(255,255,255,0.55)",
};

const DAYS = [
  { key: "L", label: "Lunes", short: "Lun" },
  { key: "M", label: "Martes", short: "Mar" },
  { key: "X", label: "Miércoles", short: "Mié" },
  { key: "J", label: "Jueves", short: "Jue" },
  { key: "V", label: "Viernes", short: "Vie" },
  { key: "S", label: "Sábado", short: "Sáb" },
];

const HOURS = [
  "8h - 9h", "9h - 10h", "10h - 11h", "11h - 12h", "12h - 13h",
  "13h - 14h", "14h - 15h", "15h - 16h", "16h - 17h", "17h - 18h", "18h - 19h",
];

const slotKey = (day, hourIdx) => `${day}_${hourIdx}`;

const DOW_MAP = { L: 1, M: 2, X: 3, J: 4, V: 5, S: 6 };

function nextOccurrence(dayKey, hourIdx) {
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

function fmtICSDate(d) {
  return d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

function buildGoogleCalendarUrl(title, start, end) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmtICSDate(start)}/${fmtICSDate(end)}`,
    details: "Horario coordinado con Agéndate",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function downloadICS(title, start, end) {
  const content = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Agendate//ES",
    "BEGIN:VEVENT",
    `UID:${Date.now()}@agendate`,
    `DTSTAMP:${fmtICSDate(new Date())}`,
    `DTSTART:${fmtICSDate(start)}`,
    `DTEND:${fmtICSDate(end)}`,
    `SUMMARY:${title}`,
    "DESCRIPTION:Horario coordinado con Agéndate",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "horario.ics";
  a.click();
  URL.revokeObjectURL(url);
}

const FONT_IMPORT = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
`;

/* ---------------------------------- toast ---------------------------------- */

function Toast({ toast }) {
  if (!toast) return null;
  const bg = toast.type === "error" ? "rgba(176,82,79,0.9)" : "rgba(47,125,100,0.9)";
  return (
    <div
      style={{
        position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)",
        background: bg, backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)",
        color: "#fff", padding: "10px 18px", borderRadius: 14,
        fontFamily: "Inter, sans-serif", fontSize: 14, fontWeight: 500,
        boxShadow: "0 8px 30px rgba(0,0,0,0.18)", zIndex: 1000, maxWidth: "90%",
        border: "1px solid rgba(255,255,255,0.3)",
      }}
    >
      {toast.message}
    </div>
  );
}

/* =========================================================================
   APP
========================================================================= */

export default function App() {
  const [view, setView] = useState("form");
  const [session, setSession] = useState(undefined);
  const [topics, setTopics] = useState([]);
  const [loadingTopics, setLoadingTopics] = useState(true);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const isAdmin = !!session;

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
    async (name) => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const { data, error } = await supabase.from("topics").insert({ name: trimmed, status: "open" }).select().single();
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

  const closeTopic = useCallback(
    async (topic) => {
      const confirmed = window.confirm(`¿Cerrar el asunto "${topic.name}"? Se calculará el mejor horario y se enviará un correo con el reporte. El formulario público dejará de aceptar respuestas para este asunto.`);
      if (!confirmed) return;
      showToast("Cerrando asunto y enviando el correo…");
      try {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        const res = await fetch(`${FUNCTIONS_URL}/close-topic-email`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${currentSession?.access_token}` },
          body: JSON.stringify({ topic_id: topic.id }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Error desconocido");
        setTopics((prev) => prev.map((t) => (t.id === topic.id ? json.topic : t)));
        showToast(`Asunto cerrado. Reporte enviado por correo.`);
      } catch (e) {
        showToast("El asunto se cerró pero el correo pudo no haberse enviado. Revisa la configuración de Resend.", "error");
      }
    },
    [showToast]
  );

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setView("form");
  };

  return (
    <div style={{ fontFamily: "Inter, sans-serif", minHeight: "100%", color: COLORS.ink, position: "relative" }}>
      <style>{FONT_IMPORT}</style>
      <GlassBackground />

      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "28px 20px 60px", position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16, marginBottom: 26 }}>
          <div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
              <h1 style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 34, margin: 0, color: COLORS.ink, letterSpacing: "-0.01em" }}>
                Agéndate
              </h1>
              <span style={{ fontFamily: "IBM Plex Mono, monospace", fontSize: 12, color: COLORS.slate }}>disponibilidad de agenda</span>
            </div>
            <p style={{ margin: "4px 0 0", color: COLORS.inkSoft, fontSize: 14.5 }}>Coordina horarios con tu equipo, por asunto.</p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={glassPanelStyle(4)}>
              <TabButton active={view === "form"} onClick={() => setView("form")} icon={<PenLine size={16} />} label="Diligenciar" />
              <TabButton active={view === "dashboard"} onClick={() => setView("dashboard")} icon={<BarChart3 size={16} />} label="Panel admin" />
            </div>
            {isAdmin && (
              <button onClick={handleSignOut} title="Cerrar sesión" style={{ ...iconButtonStyle, ...glassPanelStyle(8), borderRadius: 12 }}>
                <LogOut size={16} />
              </button>
            )}
          </div>
        </div>

        {view === "form" ? (
          <FormView topics={topics.filter((t) => t.status === "open")} loadingTopics={loadingTopics} showToast={showToast} />
        ) : isAdmin ? (
          <DashboardView topics={topics} loadingTopics={loadingTopics} createTopic={createTopic} deleteTopic={deleteTopic} closeTopic={closeTopic} showToast={showToast} />
        ) : (
          <AdminLogin showToast={showToast} />
        )}
      </div>

      <Toast toast={toast} />
    </div>
  );
}

/* ---------------------------- fondo glassmorphism ---------------------------- */

function GlassBackground() {
  return (
    <div
      aria-hidden
      style={{
        position: "fixed", inset: 0, zIndex: 0, overflow: "hidden",
        background: "linear-gradient(160deg, #F1EFEA 0%, #EAF0EF 45%, #EDEAF3 100%)",
      }}
    >
      <div style={{ position: "absolute", top: "-10%", left: "-8%", width: 480, height: 480, borderRadius: "50%", background: "radial-gradient(circle, rgba(122,169,255,0.45), transparent 70%)", filter: "blur(10px)" }} />
      <div style={{ position: "absolute", top: "5%", right: "-10%", width: 520, height: 520, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,181,122,0.4), transparent 70%)", filter: "blur(10px)" }} />
      <div style={{ position: "absolute", bottom: "-15%", left: "20%", width: 560, height: 560, borderRadius: "50%", background: "radial-gradient(circle, rgba(122,214,178,0.4), transparent 70%)", filter: "blur(10px)" }} />
      <div style={{ position: "absolute", bottom: "10%", right: "10%", width: 360, height: 360, borderRadius: "50%", background: "radial-gradient(circle, rgba(200,150,255,0.3), transparent 70%)", filter: "blur(10px)" }} />
    </div>
  );
}

function glassPanelStyle(padding) {
  return {
    display: "flex", background: COLORS.glassBg, backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)",
    borderRadius: 14, padding, border: `1px solid ${COLORS.glassBorder}`, boxShadow: "0 8px 30px rgba(30,42,68,0.08)",
  };
}

function TabButton({ active, onClick, icon, label }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", gap: 7, padding: "8px 16px", borderRadius: 10, border: "none",
        cursor: "pointer", fontFamily: "Inter, sans-serif", fontWeight: 600, fontSize: 13.5,
        background: active ? "linear-gradient(135deg, #2F7D64, #1E2A44)" : "transparent",
        color: active ? "#fff" : COLORS.inkSoft, transition: "all 0.2s ease",
        boxShadow: active ? "0 4px 14px rgba(47,125,100,0.35)" : "none",
      }}
    >
      {icon}
      {label}
    </button>
  );
}

/* =========================================================================
   ADMIN LOGIN
========================================================================= */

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
        <p style={{ fontSize: 13.5, color: COLORS.inkSoft, marginBottom: 16 }}>
          Solo tú puedes ver las estadísticas, crear asuntos y cerrar rondas de disponibilidad.
        </p>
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

function TurnstileWidget({ onToken, resetSignal }) {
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
          callback: (token) => onToken(token),
          "expired-callback": () => onToken(""),
          "error-callback": () => onToken(""),
        });
        clearInterval(interval);
      }
    };
    interval = setInterval(tryRender, 300);
    tryRender();
    return () => clearInterval(interval);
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

/* =========================================================================
   FORM VIEW (público)
========================================================================= */

function FormView({ topics, loadingTopics, showToast }) {
  const [topicId, setTopicId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [slots, setSlots] = useState(() => new Set());
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetCounter, setResetCounter] = useState(0);
  const requiresCaptcha = !!import.meta.env.VITE_TURNSTILE_SITE_KEY;

  useEffect(() => {
    if (!topicId && topics.length > 0) setTopicId(topics[0].id);
  }, [topics, topicId]);

  const toggleSlot = (day, hourIdx) => {
    const key = slotKey(day, hourIdx);
    setSlots((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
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
      const keys = DAYS.map((d) => slotKey(d.key, hourIdx));
      const allOn = keys.every((k) => prev.has(k));
      const next = new Set(prev);
      keys.forEach((k) => (allOn ? next.delete(k) : next.add(k)));
      return next;
    });
  };

  const canSubmit = topicId && name.trim() && /\S+@\S+\.\S+/.test(email) && slots.size > 0 && (!requiresCaptcha || turnstileToken);

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${FUNCTIONS_URL}/submit-response`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
        body: JSON.stringify({
          topic_id: topicId,
          name: name.trim(),
          email: email.trim(),
          notes: notes.trim() || null,
          slots: Array.from(slots),
          turnstileToken,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo enviar.");
      showToast("¡Gracias! Tu disponibilidad quedó registrada.");
      setName("");
      setEmail("");
      setNotes("");
      setSlots(new Set());
      setTurnstileToken("");
      setResetCounter((c) => c + 1);
    } catch (e) {
      showToast(e.message || "No se pudo enviar. Revisa tu conexión e intenta de nuevo.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (!loadingTopics && topics.length === 0) {
    return (
      <Card>
        <EmptyState icon={<Calendar size={28} color={COLORS.slate} />} title="No hay asuntos abiertos" text="Por ahora no hay ninguna ronda de disponibilidad activa. Vuelve a intentarlo más tarde." />
      </Card>
    );
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <Card>
        <FieldLabel>Asunto de la reunión</FieldLabel>
        <p style={{ margin: "0 0 10px", fontSize: 13, color: COLORS.inkSoft }}>Elige el tema por el cual te están consultando disponibilidad.</p>
        <SelectBox value={topicId} onChange={setTopicId} disabled={loadingTopics} placeholder={loadingTopics ? "Cargando asuntos…" : "Selecciona un asunto"} options={topics.map((t) => ({ value: t.id, label: t.name }))} />
      </Card>

      <Card>
        <FieldLabel>Tus datos</FieldLabel>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre completo" style={{ ...inputStyle, flex: "1 1 220px" }} />
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo electrónico" type="email" style={{ ...inputStyle, flex: "1 1 220px" }} />
        </div>
        <div style={{ marginTop: 12 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 6 }}>
            <MessageSquare size={13} /> Observación (opcional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej: solo puedo de forma virtual, o tengo un compromiso a partir de las 5pm…"
            rows={2}
            style={{ ...inputStyle, width: "100%", resize: "vertical", fontFamily: "Inter, sans-serif" }}
          />
        </div>
      </Card>

      <Card>
        <FieldLabel>Marca los días y horas en que podrías reunirte</FieldLabel>
        <p style={{ margin: "0 0 14px", fontSize: 13, color: COLORS.inkSoft }}>Clic en una celda para marcarla. Clic en un día o una hora para marcar toda la columna o fila.</p>
        <AvailabilityGrid selected={slots} onToggleCell={toggleSlot} onToggleColumn={toggleColumn} onToggleRow={toggleRow} mode="edit" />
        <TurnstileWidget onToken={setTurnstileToken} resetSignal={resetCounter} />
        <div style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 14 }}>
          <button onClick={handleSubmit} disabled={!canSubmit || submitting} style={{ ...primaryButtonStyle, opacity: !canSubmit || submitting ? 0.5 : 1, cursor: !canSubmit || submitting ? "not-allowed" : "pointer", padding: "11px 22px", fontSize: 14.5 }}>
            {submitting ? "Enviando…" : "Enviar disponibilidad"}
          </button>
          <span style={{ fontSize: 12.5, color: COLORS.slate, fontFamily: "IBM Plex Mono, monospace" }}>
            {slots.size} bloque{slots.size !== 1 ? "s" : ""} seleccionado{slots.size !== 1 ? "s" : ""}
          </span>
        </div>
      </Card>
    </div>
  );
}

/* =========================================================================
   DASHBOARD VIEW (solo admin)
========================================================================= */

function DashboardView({ topics, loadingTopics, createTopic, deleteTopic, closeTopic, showToast }) {
  const [topicId, setTopicId] = useState("");
  const [responses, setResponses] = useState([]);
  const [loadingResponses, setLoadingResponses] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [highlightId, setHighlightId] = useState(null);
  const [search, setSearch] = useState("");
  const [newTopicMode, setNewTopicMode] = useState(false);
  const [newTopicName, setNewTopicName] = useState("");
  const [notifyEmail, setNotifyEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);
  const [liveFlash, setLiveFlash] = useState(false);
  const [invitees, setInvitees] = useState([]);
  const [inviteesText, setInviteesText] = useState("");
  const [addingInvitees, setAddingInvitees] = useState(false);
  const [sendingReminders, setSendingReminders] = useState(false);
  const topicIdRef = useRef(topicId);
  topicIdRef.current = topicId;

  useEffect(() => {
    if (!topicId && topics.length > 0) setTopicId(topics[0].id);
  }, [topics, topicId]);

  useEffect(() => {
    supabase.from("admin_settings").select("notify_email").eq("id", 1).single().then(({ data }) => setNotifyEmail(data?.notify_email || ""));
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
  }, []);

  useEffect(() => {
    loadResponses(topicId);
    loadInvitees(topicId);
  }, [topicId, loadResponses, loadInvitees]);

  // --- Tiempo real: escucha nuevas respuestas, ediciones y borrados del asunto activo ---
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

    return () => {
      supabase.removeChannel(channel);
    };
  }, [topicId, showToast]);

  const counts = useMemo(() => {
    const c = {};
    DAYS.forEach((d) => (c[d.key] = HOURS.map(() => 0)));
    responses.forEach((r) => {
      (r.slots || []).forEach((s) => {
        const [day, idx] = s.split("_");
        if (c[day]) c[day][Number(idx)]++;
      });
    });
    return c;
  }, [responses]);

  const total = responses.length;

  const best = useMemo(() => {
    let bestSlot = null;
    let bestCount = -1;
    DAYS.forEach((d) => {
      HOURS.forEach((_, idx) => {
        const cnt = counts[d.key][idx];
        if (cnt > bestCount) {
          bestCount = cnt;
          bestSlot = { day: d.key, hourIdx: idx };
        }
      });
    });
    return bestSlot ? { ...bestSlot, count: bestCount } : null;
  }, [counts]);

  const filteredRespondents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return responses;
    return responses.filter((r) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q));
  }, [responses, search]);

  const selectedTopic = topics.find((t) => t.id === topicId);

  const slotDetail = useMemo(() => {
    if (!selectedSlot) return null;
    const key = slotKey(selectedSlot.day, selectedSlot.hourIdx);
    const available = responses.filter((r) => (r.slots || []).includes(key));
    const unavailable = responses.filter((r) => !(r.slots || []).includes(key));
    return { available, unavailable };
  }, [selectedSlot, responses]);

  const highlightSlots = useMemo(() => {
    if (!highlightId) return null;
    const r = responses.find((x) => x.id === highlightId);
    return r ? new Set(r.slots || []) : null;
  }, [highlightId, responses]);

  const pendingInvitees = useMemo(() => {
    const responded = new Set(responses.map((r) => r.email.trim().toLowerCase()));
    return invitees.filter((i) => !responded.has(i.email.trim().toLowerCase()));
  }, [invitees, responses]);

  const respondedCount = invitees.length - pendingInvitees.length;

  const handleAddInvitees = async () => {
    const lines = inviteesText.split(/[\n,]+/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;
    const rows = lines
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

  const deleteInvitee = async (inv) => {
    await supabase.from("invitees").delete().eq("id", inv.id);
    setInvitees((prev) => prev.filter((i) => i.id !== inv.id));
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

  const deleteResponse = async (r) => {
    const confirmed = window.confirm(`¿Eliminar la respuesta de ${r.name}?`);
    if (!confirmed) return;
    await supabase.from("responses").delete().eq("id", r.id);
    setResponses((prev) => prev.filter((x) => x.id !== r.id));
    showToast("Respuesta eliminada.");
  };

  const handleCreateTopic = async () => {
    const created = await createTopic(newTopicName);
    if (created) {
      setTopicId(created.id);
      setNewTopicName("");
      setNewTopicMode(false);
      showToast(`Asunto "${created.name}" creado.`);
    }
  };

  const handleSaveEmail = async () => {
    if (!/\S+@\S+\.\S+/.test(notifyEmail)) {
      showToast("Correo inválido.", "error");
      return;
    }
    setSavingEmail(true);
    const { error } = await supabase.from("admin_settings").upsert({ id: 1, notify_email: notifyEmail });
    setSavingEmail(false);
    showToast(error ? "No se pudo guardar el correo." : "Correo de notificaciones actualizado.", error ? "error" : "success");
  };

  const exportCSV = () => {
    if (!selectedTopic) return;
    const header = ["nombre", "correo", "fecha_envio", "bloques_marcados", "observacion"];
    const rows = responses.map((r) => [
      r.name,
      r.email,
      new Date(r.created_at).toLocaleString("es-CO"),
      (r.slots || []).map((s) => {
        const [day, idx] = s.split("_");
        return `${DAYS.find((d) => d.key === day)?.label} ${HOURS[Number(idx)]}`;
      }).join(" | "),
      r.notes || "",
    ]);
    const csv = [header, ...rows].map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${selectedTopic.name.replace(/\s+/g, "_")}_respuestas.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!loadingTopics && topics.length === 0 && !newTopicMode) {
    return (
      <Card>
        <EmptyState icon={<Calendar size={28} color={COLORS.slate} />} title="Todavía no hay asuntos" text="Crea tu primer asunto para empezar a recibir respuestas de disponibilidad." />
        <div style={{ textAlign: "center", marginTop: 12 }}>
          <button onClick={() => setNewTopicMode(true)} style={primaryButtonStyle}>
            <Plus size={15} /> Crear asunto
          </button>
        </div>
      </Card>
    );
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <Card>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <FieldLabel noMargin>Asunto</FieldLabel>
            {!newTopicMode ? (
              <>
                <SelectBox value={topicId} onChange={setTopicId} disabled={loadingTopics} options={topics.map((t) => ({ value: t.id, label: `${t.name}${t.status === "closed" ? " (cerrado)" : ""}` }))} />
                <button onClick={() => setNewTopicMode(true)} style={ghostButtonStyle}>
                  <Plus size={15} /> Nuevo asunto
                </button>
                {selectedTopic && selectedTopic.status === "open" && (
                  <button onClick={() => closeTopic(selectedTopic)} style={{ ...ghostButtonStyle, color: COLORS.ochre }}>
                    <Send size={15} /> Cerrar y enviar reporte
                  </button>
                )}
                {selectedTopic && (
                  <button title="Eliminar asunto" onClick={() => deleteTopic(selectedTopic)} style={{ ...iconButtonStyle, color: COLORS.alert }}>
                    <Trash2 size={15} />
                  </button>
                )}
                {selectedTopic && total > 0 && (
                  <button onClick={exportCSV} style={ghostButtonStyle}>
                    <Download size={15} /> Exportar CSV
                  </button>
                )}
              </>
            ) : (
              <>
                <input autoFocus value={newTopicName} onChange={(e) => setNewTopicName(e.target.value)} placeholder="Ej: Semillero de investigación en IA" style={inputStyle} onKeyDown={(e) => e.key === "Enter" && handleCreateTopic()} />
                <button onClick={handleCreateTopic} style={primaryButtonStyle}>
                  <Check size={15} /> Crear
                </button>
                <button onClick={() => { setNewTopicMode(false); setNewTopicName(""); }} style={ghostButtonStyle}>
                  <X size={15} /> Cancelar
                </button>
              </>
            )}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <LiveBadge active={liveFlash} />
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "IBM Plex Mono, monospace", fontSize: 13, color: COLORS.inkSoft, ...glassPanelStyle("6px 12px") }}>
              <Users size={14} />
              {total} respuesta{total !== 1 ? "s" : ""}
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <FieldLabel>Correo para recibir reportes</FieldLabel>
        <p style={{ margin: "0 0 10px", fontSize: 13, color: COLORS.inkSoft }}>A esta dirección se envía el resumen y la recomendación de horario cuando cierras un asunto.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <div style={{ position: "relative", flex: "1 1 260px", minWidth: 0 }}>
            <Mail size={15} style={{ position: "absolute", left: 11, top: 11, color: COLORS.slate }} />
            <input value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)} placeholder="tu-correo@ejemplo.com" style={{ ...inputStyle, paddingLeft: 34, width: "100%", boxSizing: "border-box" }} />
          </div>
          <button onClick={handleSaveEmail} disabled={savingEmail} style={{ ...primaryButtonStyle, opacity: savingEmail ? 0.6 : 1 }}>
            {savingEmail ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </Card>

      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <FieldLabel noMargin>Invitados</FieldLabel>
          {invitees.length > 0 && (
            <span style={{ fontSize: 12, fontFamily: "IBM Plex Mono, monospace", color: COLORS.slate }}>
              {respondedCount} de {invitees.length} respondieron
            </span>
          )}
        </div>
        <p style={{ margin: "6px 0 10px", fontSize: 13, color: COLORS.inkSoft }}>
          Agrega quién debe responder este asunto para saber a quién le falta. Un correo por línea (o separados por coma); opcionalmente "Nombre &lt;correo&gt;".
        </p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
          <textarea
            value={inviteesText}
            onChange={(e) => setInviteesText(e.target.value)}
            placeholder={"Ej:\nMaría Pérez <maria@correo.com>\njuan@correo.com"}
            rows={3}
            style={{ ...inputStyle, flex: "1 1 260px", fontFamily: "Inter, sans-serif", resize: "vertical" }}
          />
          <button onClick={handleAddInvitees} disabled={addingInvitees} style={{ ...primaryButtonStyle, opacity: addingInvitees ? 0.6 : 1 }}>
            <UserPlus size={15} /> {addingInvitees ? "Agregando…" : "Agregar"}
          </button>
        </div>

        {invitees.length > 0 && (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
              {invitees.map((inv) => {
                const responded = !pendingInvitees.some((p) => p.id === inv.id);
                return (
                  <div key={inv.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 10px", borderRadius: 20, fontSize: 12.5, background: responded ? "rgba(220,240,230,0.6)" : "rgba(240,220,220,0.5)", color: responded ? COLORS.moss : COLORS.alert, border: `1px solid ${responded ? "rgba(47,125,100,0.25)" : "rgba(176,82,79,0.25)"}` }}>
                    {responded ? <Check size={12} /> : <AlertCircle size={12} />}
                    {inv.name || inv.email}
                    <button onClick={() => deleteInvitee(inv)} style={{ ...iconButtonStyle, padding: 0, color: "inherit", opacity: 0.6 }}>
                      <X size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
            {pendingInvitees.length > 0 && (
              <button onClick={handleSendReminders} disabled={sendingReminders} style={{ ...ghostButtonStyle, marginTop: 12, opacity: sendingReminders ? 0.6 : 1 }}>
                <BellRing size={15} /> {sendingReminders ? "Enviando…" : `Enviar recordatorio a ${pendingInvitees.length} pendiente(s)`}
              </button>
            )}
          </>
        )}
      </Card>

      {loadingResponses ? (
        <Card><p style={{ color: COLORS.slate, fontSize: 14 }}>Cargando respuestas…</p></Card>
      ) : total === 0 ? (
        <Card><EmptyState icon={<AlertCircle size={28} color={COLORS.slate} />} title="Sin respuestas todavía" text="Comparte la pestaña Diligenciar con tu equipo para este asunto. Esta pantalla se actualiza sola en cuanto llegue la primera." /></Card>
      ) : (
        <>
          {best && (
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", ...glassPanelStyle("10px 16px"), background: "rgba(220,240,230,0.55)", fontSize: 14, color: COLORS.moss }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Sparkles size={16} />
                <span>
                  <strong>Mejor horario:</strong> {DAYS.find((d) => d.key === best.day).label} · {HOURS[best.hourIdx]} — {best.count} de {total} personas disponibles ({Math.round((best.count / total) * 100)}%)
                </span>
              </div>
              <div style={{ display: "flex", gap: 8, marginLeft: "auto" }}>
                <button
                  onClick={() => {
                    const { start, end } = nextOccurrence(best.day, best.hourIdx);
                    const title = `${selectedTopic?.name || "Reunión"} (${DAYS.find((d) => d.key === best.day).label} · ${HOURS[best.hourIdx]})`;
                    window.open(buildGoogleCalendarUrl(title, start, end), "_blank");
                  }}
                  style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5 }}
                >
                  <CalendarPlus size={14} /> Google Calendar
                </button>
                <button
                  onClick={() => {
                    const { start, end } = nextOccurrence(best.day, best.hourIdx);
                    const title = `${selectedTopic?.name || "Reunión"} (${DAYS.find((d) => d.key === best.day).label} · ${HOURS[best.hourIdx]})`;
                    downloadICS(title, start, end);
                  }}
                  style={{ ...ghostButtonStyle, padding: "6px 12px", fontSize: 12.5 }}
                >
                  <Download size={14} /> .ics
                </button>
              </div>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 20 }}>
            <Card>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
                <FieldLabel noMargin>Mapa de calor de disponibilidad</FieldLabel>
                <Legend />
              </div>
              <div style={{ marginTop: 14 }}>
                <AvailabilityGrid mode="heatmap" counts={counts} total={total} selectedSlot={selectedSlot} onSelectSlot={(day, hourIdx) => setSelectedSlot({ day, hourIdx })} highlightSlots={highlightSlots} />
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
                        <div style={{ fontSize: 12, color: COLORS.slate }}>{r.email}</div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 11.5, fontFamily: "IBM Plex Mono, monospace", color: COLORS.slate }}>{(r.slots || []).length} bloques</span>
                        <button title="Eliminar respuesta" onClick={(e) => { e.stopPropagation(); deleteResponse(r); }} style={{ ...iconButtonStyle, color: COLORS.alert }}>
                          <Trash2 size={14} />
                        </button>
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
    <div
      style={{
        display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontFamily: "IBM Plex Mono, monospace",
        color: active ? "#fff" : COLORS.moss, padding: "6px 10px", borderRadius: 20,
        background: active ? "linear-gradient(135deg, #2F7D64, #4EA085)" : "rgba(220,240,230,0.5)",
        border: `1px solid ${active ? "transparent" : "rgba(47,125,100,0.25)"}`,
        transition: "all 0.3s ease",
      }}
      title="El panel se actualiza automáticamente cuando llega una respuesta nueva"
    >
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

function AvailabilityGrid({ mode, selected, onToggleCell, onToggleColumn, onToggleRow, counts, total, selectedSlot, onSelectSlot, highlightSlots }) {
  return (
    <div style={{ overflowX: "auto", borderRadius: 16, border: "1px solid rgba(255,255,255,0.5)", background: "rgba(255,255,255,0.25)" }}>
      <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 560 }}>
        <thead>
          <tr>
            <th style={cornerCellStyle}></th>
            {DAYS.map((d) => (
              <th key={d.key} onClick={mode === "edit" ? () => onToggleColumn(d.key) : undefined} style={{ ...headerCellStyle, cursor: mode === "edit" ? "pointer" : "default" }} title={mode === "edit" ? `Marcar/desmarcar todo ${d.label}` : d.label}>
                {d.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HOURS.map((hourLabel, hourIdx) => (
            <tr key={hourLabel}>
              <td onClick={mode === "edit" ? () => onToggleRow(hourIdx) : undefined} style={{ ...hourCellStyle, cursor: mode === "edit" ? "pointer" : "default" }}>{hourLabel}</td>
              {DAYS.map((d) => {
                const key = slotKey(d.key, hourIdx);
                if (mode === "edit") {
                  const isOn = selected.has(key);
                  return (
                    <td key={key} onClick={() => onToggleCell(d.key, hourIdx)} style={{ ...gridCellStyle, background: isOn ? "rgba(47,125,100,0.85)" : "rgba(255,255,255,0.35)", cursor: "pointer" }}>
                      {isOn && <Check size={13} color="#fff" style={{ display: "block", margin: "0 auto" }} />}
                    </td>
                  );
                }
                const cnt = counts[d.key][hourIdx];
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
    <div style={{ background: COLORS.glassBg, backdropFilter: "blur(22px)", WebkitBackdropFilter: "blur(22px)", borderRadius: 20, border: `1px solid ${COLORS.glassBorder}`, padding: "22px 24px", boxShadow: "0 8px 32px rgba(30,42,68,0.10)" }}>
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
  background: "linear-gradient(135deg, #2F7D64, #1E2A44)", color: "#fff", border: "none", borderRadius: 12,
  padding: "9px 16px", fontSize: 13.5, fontFamily: "Inter, sans-serif", fontWeight: 600, cursor: "pointer",
  boxShadow: "0 6px 18px rgba(47,125,100,0.3)",
};

const ghostButtonStyle = {
  display: "flex", alignItems: "center", gap: 6, background: "rgba(255,255,255,0.4)", color: COLORS.ink,
  border: `1px solid ${COLORS.glassBorder}`, borderRadius: 12, padding: "9px 14px", fontSize: 13.5,
  fontFamily: "Inter, sans-serif", fontWeight: 600, cursor: "pointer", backdropFilter: "blur(10px)",
};

const iconButtonStyle = { background: "transparent", border: "none", cursor: "pointer", padding: 4, display: "flex", alignItems: "center", color: COLORS.inkSoft };

const cornerCellStyle = { width: 90 };

const headerCellStyle = { fontFamily: "IBM Plex Mono, monospace", fontSize: 12, fontWeight: 600, color: COLORS.inkSoft, padding: "8px 4px", textAlign: "center", borderBottom: "1px solid rgba(255,255,255,0.5)" };

const hourCellStyle = { fontFamily: "IBM Plex Mono, monospace", fontSize: 11.5, color: COLORS.inkSoft, padding: "5px 8px", whiteSpace: "nowrap", borderRight: "1px solid rgba(255,255,255,0.5)" };

const gridCellStyle = { width: 62, height: 34, textAlign: "center", border: "1px solid rgba(255,255,255,0.4)", transition: "background 0.15s ease" };
