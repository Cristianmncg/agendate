import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import {emailOK} from "../_shared/intake.mjs";
import {formatMail,base} from "../_shared/intakeMail.mjs";
const headers={"Access-Control-Allow-Origin":base,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Cache-Control":"no-store"};
const reply=(data:unknown)=>Response.json(data,{headers});
const env=(s:string)=>Deno.env.get(s)||"";
const secret=env("SUPABASE_SERVICE_ROLE_KEY");
const rest=async(path:string,body?:unknown)=>{
 const res=await fetch(env("SUPABASE_URL")+"/rest/v1/"+path,{method:body?"POST":"GET",headers:{apikey:secret,Authorization:"Bearer "+secret,"Content-Type":"application/json"},body:body?JSON.stringify(body):undefined});
 if(!res.ok)throw Error("storage");return res.json()
};
const store=(op:string,tag:string,val:unknown={},ttl=600,ceiling=1)=>rest("rpc/intake_store",{op,tag,val,ttl,ceiling});
const limit=(tag:string,n:number,t=900)=>store("limit","limit:"+tag,{},t,n);

const enc=new TextEncoder();
const key=crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
const hash=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",await key,enc.encode(v))),b=>b.toString(16).padStart(2,"0")).join("");
const uuid=(v:unknown)=>typeof v==="string"&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
const send=async(to:string,mail:object,id:string,contact?:string)=>{
 const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+env("RESEND_API_KEY"),"Content-Type":"application/json","Idempotency-Key":"ticket-recovery-"+id},body:JSON.stringify({from:env("NOTIFY_FROM"),to:[to],...mail,reply_to:contact})});
 await res.text();return res.ok
};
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

const failed={error:"No se pudo completar la solicitud. Inténtalo más tarde."};
const slow={error:"Demasiados intentos. Espera 15 minutos antes de volver a intentarlo."};
const invalid={error:"El código no es válido o ya caducó. Comprueba el último que recibiste."};
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST"||req.headers.get("origin")!==base)return reply(failed);
 try{
  const raw=await req.text();if(raw.length>3500)return reply(failed);
  const {action,email:input,id,token,code}=JSON.parse(raw);
  const email=String(input||"").trim().toLowerCase();
  if(!uuid(id)||!emailOK(email)||!env("TICKET_SIGNING_SECRET"))return reply(failed);
  const ip=await hash("ticket-ip:"+(req.headers.get("x-forwarded-for")||"unknown").split(",")[0].trim());
  if(!await limit("tickets:"+ip,30,300))return reply(slow);
  const addr=await hash("recover-ticket:"+email),tag="ticket:"+addr;
  const digest=(pin:string)=>hash(tag+":"+id+":"+pin);
  if(action==="request"){
   if(typeof token!=="string"||!token||token.length>2048)return reply(failed);
   const check=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret:env("TURNSTILE_SECRET_KEY"),response:token})});
   const proof=await check.json();
   if(!proof.success||proof.hostname!==new URL(base).hostname||proof.action!=="recover_ticket")return reply({error:"Repite la verificación de seguridad."});
   if(!await limit("ticket-send:"+ip,8)||!await limit("ticket-wait:"+addr,1,60)||!await limit("ticket-mail:"+addr,3))return reply(slow);
   const pin=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0");
   if(!await store("write",tag,{digest:await digest(pin)},600))return reply(failed);
   const ok=await send(email,formatMail("Recupera tus boletos · Gestiona con Cristian",[["Tu código de acceso",pin],["Válido por 10 minutos","Escríbelo en la ventana donde lo solicitaste. No lo compartas. Si no hiciste esta solicitud, ignora este mensaje."]]),crypto.randomUUID());
   return reply(ok?{ok:true}:failed);
  }
  if(action!=="confirm"||typeof code!=="string"||!/^\d{6}$/.test(code))return reply(invalid);
  if(!await limit("ticket-attempt:"+addr,5,600))return reply(slow);
  if(!await store("verify",tag,{digest:await digest(code)}))return reply(invalid);
  const db=createClient(env("SUPABASE_URL"),secret);
  const {data,error}=await db.from("event_registrations")
   .select("id,event_id,code,name,email,events!inner(id,title,event_date,start_hour,duration_hours,base_country,location,status)")
   .ilike("email",email.replace(/[\\%_]/g,"\\$&")).in("events.status",["open","closed"]).order("created_at",{ascending:false});
  if(error)throw error;
  const tickets=await Promise.all((data||[]).filter(r=>r.email.trim().toLowerCase()===email&&r.code).map(async r=>({
   event:r.events,registration:{name:r.name,code:r.code},token:await buildTicketToken(r.id,r.event_id,r.code,env("TICKET_SIGNING_SECRET"))
  })));
  return reply({ok:true,tickets});
 }catch{return reply(failed)}
});
