import { mailFrame, primary } from "../_shared/mail.mjs";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders() });

  try {
    const { email, turnstileToken,consent } = await req.json();
    if (req.method!=="POST"||consent!==true||typeof email!=="string"||email.length>254||/[,;<>\s]/.test(email)|| !/\S+@\S+\.\S+/.test(email)) {
      return new Response(JSON.stringify({ error: "Correo inválido." }), { status: 400, headers: corsHeaders() });
    }

    const remoteIp = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for");
    const captchaOk = await verifyTurnstile(turnstileToken, remoteIp);
    if (!captchaOk) {
      return new Response(JSON.stringify({ error: "No pudimos verificar que eres humano. Intenta de nuevo." }), { status: 400, headers: corsHeaders() });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabase = createClient(supabaseUrl!, serviceKey!);

    const normalizedEmail = String(email).trim().toLowerCase();
    const {data:code,error}=await supabase.rpc("begin_news",{address:normalizedEmail});
    if(error)throw error;
    if(code){
      const key=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("NOTIFY_FROM");
      if(!key||!from)throw Error();
      const html=mailFrame("Boletín de eventos",'<h2>Confirma tu suscripción</h2><p>Si solicitaste novedades sobre eventos, confirma tu correo dentro de 24 horas. Puedes darte de baja en cada envío. Si no lo solicitaste, ignora este mensaje.</p><a style="'+primary+'" href="https://gestiona.cristianmncg.tech/?view=unsubscribe&amp;kind=confirm#'+code+'">Revisar suscripción</a>');
      const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({from,to:[normalizedEmail],subject:"Confirma tu suscripción a eventos",html})});
      if(!res.ok)throw Error();
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders(), "Content-Type": "application/json" },
    });
  } catch (err) {

    return new Response(JSON.stringify({ error:"Intenta de nuevo en 15 minutos." }), { status: 500, headers: corsHeaders() });
  }
});
