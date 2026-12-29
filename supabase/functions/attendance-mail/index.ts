import { optionalMail, primary, secondary, highlight } from "../_shared/mail.mjs";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const escape = (s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
Deno.serve(async req=>{
 const cron=Deno.env.get("AGENDATE_CRON_SECRET");
 if(!cron||req.method!=="POST"||req.headers.get("authorization")!=="Bearer "+cron)return new Response("Unauthorized",{status:401});
 const key=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("NOTIFY_FROM");
 if(!key||!from)return new Response("Missing mail configuration",{status:500});
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
 const {data,error}=await db.rpc("claim_attendance_mail");
 if(error)return new Response("Could not load reminders",{status:500});
 let sent=0;
 for(const r of data||[]){
  try{
   if(Date.parse(r.starts_at)<=Date.now())continue;
      const renderOptional=await optionalMail(db,r.email);
      if(!renderOptional)continue;
   const stamp=new Date(Date.parse(r.starts_at)+Number(r.utc_offset)*3600000);
   const when=stamp.toLocaleString("es-CO",{timeZone:"UTC",dateStyle:"long",timeStyle:"short"});
   const origin="https://gestiona.cristianmncg.tech";
   const link=origin+"/?view=rsvp#"+r.request_id;
   const location=/^https:\/\/[^\s<>"]+$/i.test(r.place||"")?'<p><a style="'+secondary+'" href="'+escape(r.place)+'">Entrar a la reunión</a></p>':r.place?"<p>"+escape(r.place)+"</p>":"";
   const html=`<div style="font:16px Arial;color:#20232b;max-width:540px;margin:auto"><h1 style="font-size:27px;margin:0 0 12px">${escape(r.title)}</h1><p style="${highlight}">${when} · ${escape(r.country)} (UTC${r.utc_offset>=0?"+":""}${r.utc_offset})</p>${location}<h2 style="margin:0 0 14px;font:700 19px/1.18 Arial,sans-serif;letter-spacing:-0.7px;color:#1c1a18">¿Podrás asistir?</h2><a style="${primary}" href="${link}/yes">Asistiré</a> <a style="${secondary}" href="${link}/no">No asistiré</a><p><small>Abre la página y confirma tu elección antes del inicio. Después de esa hora el enlace vence. Este enlace es personal. Tu respuesta no cancela la reserva ni reemplaza el control de ingreso.</small></p></div>`;
   const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key,"Idempotency-Key":"attendance-"+r.request_id},body:JSON.stringify({from:from.replace(/^Agéndate\s*</i,"Gestiona con Cristian <"),to:[r.email],subject:"¿Asistirás? "+r.title.replace(/[\r\n]/g," "),html:renderOptional("Confirmación de asistencia",html)})});
   if(res.ok){
    const saved=await db.from("attendance_requests").update({sent_at:new Date().toISOString()}).eq("id",r.request_id);
    if(!saved.error)sent++;
   } else console.error("Resend status",res.status);
  }catch{console.error("Delivery failed")}
  await new Promise(resolve=>setTimeout(resolve,550));
 }
 return Response.json({sent,attempted:data?.length||0});
});
