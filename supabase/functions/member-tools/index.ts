import { mailFrame, highlight, primary } from "../_shared/mail.mjs";
import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import QRCode from "https://esm.sh/qrcode@1.5.3";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info"};
const response=(data:unknown,status=200)=>Response.json(data,{headers,status});
const esc=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const origin="https://gestiona.cristianmncg.tech";
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 try{
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
 const token=(req.headers.get("authorization")||"").replace(/^Bearer /i,"");
 if(!token)return response({error:"Inicia sesión"},401);
 const {data:{user}}=await db.auth.getUser(token);
 if(!user?.email_confirmed_at||!user.email)return response({error:"Confirma tu correo"},401);
 const {action,id,answers,consent,form_version,diagnostic,destination}=await req.json();
 if(action==="ticket"){
 const {data:r}=await db.from("event_registrations").select("id,event_id,name,code,email,events(*)").eq("id",id).single();
 if(!r||!r.code||r.email.toLowerCase()!==user.email.toLowerCase())return response({error:"Boleto no disponible"},403);
 const secret=Deno.env.get("TICKET_SIGNING_SECRET");
 if(!secret)throw new Error();
 const payload=[r.id,r.event_id,r.code].join("|");
 const enc=new TextEncoder();
 const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const sig=Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(payload)))).map(b=>b.toString(16).padStart(2,"0")).join("");
 return response({registration:{name:r.name,code:r.code},event:r.events,qrDataUrl:await QRCode.toDataURL(payload+"|"+sig,{margin:2,width:320})});
 }
 const scoped=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:"Bearer "+token}}});
 if(action==="reserve"||action==="move"){
  const moving=action==="move";
  const {error}=moving
    ?await scoped.rpc("move_booking",{old_slot:id,new_slot:destination})
    :await scoped.rpc("reserve_with_details",{target:id,answers,consent,form_version,diagnostic:diagnostic||null});
  if(error)return response({error:error.message},400);
  try{
   const {data:b}=await scoped.from("appointments").select("id,email,office_hours(label,starts,minutes)").eq("member",user.id).eq("slot",moving?destination:id).single();
   if(!b)return response({sent:false});
   const s=b.office_hours as any;
   const when=new Date(s.starts).toLocaleString("es-CO",{timeZone:"America/Bogota",dateStyle:"full",timeStyle:"short"});
   const title=moving?"Cambio de reserva registrado":"Reserva recibida";
   const key=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("NOTIFY_FROM");
   if(!key||!from)return response({sent:false});
   const html=mailFrame(title,'<h2>'+esc(s.label)+'</h2><p style="'+highlight+'">'+when+' · Colombia · '+s.minutes+' min</p><p>Este horario quedó apartado. Cuando se confirme la cita recibirás la hora definitiva y el enlace si corresponde.</p><a style="'+primary+'" href="'+origin+'/?view=member&amp;tab=reservas">Consultar o cambiar mi reserva</a>');
   const delivery=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},body:JSON.stringify({from,to:[user.email],subject:title+" · "+s.label.replace(/[\r\n]/g," "),html})});
   return response({sent:delivery.ok});
  }catch{return response({sent:false})}
 }
 const {data:role}=await scoped.rpc("workspace_role");
 if(role!=="owner"||action!=="campaign")return response({error:"Sin permisos"},403);
 const {data:d}=await db.from("mail_drafts").select("*").eq("id",id).is("sent_at",null).single();
 if(!d)return response({error:"Campaña no disponible"},400);
 const key=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("NOTIFY_FROM");
 if(!key||!from)throw new Error();
 const started=d.started_at||new Date().toISOString();
 let audience=db.from("newsletter_subscribers").select("id,email,optout").not("confirmed_at","is",null).lte("created_at",started).order("id").limit(101);
 if(d.last_recipient)audience=audience.gt("id",d.last_recipient);
 const {data:page,error}=await audience;
 if(error||!page||(!page.length&&!d.started_at))return response({error:"Sin suscripciones disponibles."},400);
 const people=page.slice(0,100);
 if(people.length){
 const batch=people.map(p=>({from,to:[p.email],subject:d.subject.replace(/[\r\n]/g," "),html:mailFrame("Comunidad · Boletín",'<h2 style="margin:0 0 14px;font:700 26px/1.18 Arial,sans-serif;letter-spacing:-0.7px;color:#1c1a18">'+esc(d.subject)+'</h2><p>'+esc(d.body).replaceAll("\n","<br>")+'</p><p><a href="'+origin+'/?view=unsubscribe#'+p.optout+'">Cancelar suscripción</a></p>')}));
 const result=await fetch("https://api.resend.com/emails/batch",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key,"Idempotency-Key":"campaign-"+id+"-"+(d.last_recipient||"first")},body:JSON.stringify(batch)});
 if(!result.ok)return response({error:"El proveedor no aceptó el envío."},502);
 }
 const {error:saveError}=await db.from("mail_drafts").update({last_recipient:people.at(-1)?.id||d.last_recipient,accepted:(d.accepted||0)+people.length,started_at:started,sent_at:page.length<=100?new Date().toISOString():null}).eq("id",id).eq("accepted",d.accepted).select("id").single();
 if(saveError)return response({error:"Revisar el estado antes de continuar"},409);
 await db.from("staff_log").insert({actor:user.id,action:"SEND",entity:"mail_drafts"});
 return response({accepted:people.length});
 }catch{return response({error:"Error de servicio."},500)}
});
