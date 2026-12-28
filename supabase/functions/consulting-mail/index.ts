import {jsPDF} from "npm:jspdf@4.2.1";
import {publicPlan,planError,planMail,roadmapPdf} from "../_shared/roadmap.mjs";
import {emailOK} from "../_shared/intake.mjs";
const origin="https://gestiona.cristianmncg.tech";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Cache-Control":"no-store"};
const reply=(data:unknown)=>Response.json(data,{headers});
const env=(k:string)=>Deno.env.get(k)||"";
async function rpc(name:string,body:object,auth?:string){
 const key=env(auth?"SUPABASE_ANON_KEY":"SUPABASE_SERVICE_ROLE_KEY");
 const r=await fetch(env("SUPABASE_URL")+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:key,Authorization:auth||"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(body)});
 if(!r.ok)throw Error("RPC");return r.json()
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 const auth=req.headers.get("authorization");
 if(req.method!=="POST"||!auth?.startsWith("Bearer ")||req.headers.get("origin")!==origin)return reply({error:"Acceso restringido."});
 try{
  const {ref,revision,approve,resend,verifyOnly}=await req.json();
  if(approve!==true||!Number.isInteger(revision)||typeof ref!=="string"||!/^(m-)?[a-f0-9]{8}$/.test(ref))return reply({error:"Confirma la versión y el destinatario."});
  const file=await rpc("consultations",{op:"read",ref},auth);
  if(file.rev!==revision||!emailOK(file.client.email))return reply({error:"El expediente cambió. Vuelve a revisar la vista previa."});
  const plan=publicPlan(file.work?.plan),error=planError(plan);
  if(error)return reply({error});
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(plan)))),v=>v.toString(16).padStart(2,"0")).join("");
  const repeat=file.sent?.digest===digest;
  if(verifyOnly===true){
   const seconds=Math.floor((Date.parse(file.expires)-Date.now())/1000);
   if(!repeat||seconds<60)return reply({verified:false});
   if(!file.sent.plan)await rpc("intake_store",{op:"write",tag:"roadmail:"+ref,val:{...file.sent,plan},ttl:seconds});
   return reply({verified:true});
  }
  if(repeat&&(!resend||resend!==file.sent.id))return reply({ok:true,duplicate:true});
  if(repeat&&Date.now()-Date.parse(file.sent.at)<60000)return reply({error:"Espera un minuto antes de reenviar."});
  const ttl=Math.floor((Date.parse(file.expires)-Date.now())/1000);
  if(ttl<60)return reply({error:"El expediente está a punto de vencer."});
  if(!await rpc("intake_store",{op:"limit",tag:"limit:road:"+ref,ttl:3600,ceiling:4}))return reply({error:"Espera antes de volver a enviar esta hoja de ruta."});
  const content=roadmapPdf(jsPDF,plan,ref).output("datauristring").split(",")[1];
  const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+env("RESEND_API_KEY"),"Content-Type":"application/json","Idempotency-Key":"road-"+ref+"-"+digest+(repeat?"-"+file.sent.id:"")},body:JSON.stringify({from:env("NOTIFY_FROM"),to:[file.client.email],reply_to:env("STARTING_POINT_TO"),...planMail(plan,ref),attachments:[{filename:"Hoja-de-ruta-"+ref+".pdf",content}]})});
  if(!res.ok)return reply({error:"El servicio de correo no aceptó el envío. Conserva tu borrador."});
  const {id}=await res.json();
  await rpc("intake_store",{op:"write",tag:"roadmail:"+ref,val:{digest,revision,id,plan,at:new Date().toISOString()},ttl});
  return reply({ok:true});
 }catch{return reply({error:"No se pudo confirmar el envío. Revisa la sesión y el último envío antes de reintentar."})}
});