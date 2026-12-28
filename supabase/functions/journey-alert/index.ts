import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import {mailFrame,primary} from "../_shared/mail.mjs";
Deno.serve(async req=>{
 const env=(k:string)=>Deno.env.get(k);
 const secret=env("AGENDATE_CRON_SECRET");
 if(req.method!=="POST"||!secret||req.headers.get("authorization")!=="Bearer "+secret)return new Response(null,{status:403});
 const db=createClient(env("SUPABASE_URL")!,env("SUPABASE_SERVICE_ROLE_KEY")!);
 let sent=0;
 async function finish(ok:boolean){
 await db.rpc("intake_store",{op:"write",tag:"journey-alert-result",val:{ok,sent,at:new Date().toISOString()},ttl:604800});
 return Response.json({sent,ok},{status:ok?200:503})
 }
 try{
 const {data,error}=await db.rpc("journey_alerts");
 if(error||!data)return finish(false);
 const titles:Record<string,string>={follow:"Hoy revisamos tu avance",survey:"¿Qué tan útil fue la asesoría?",review:"¿Qué cambió para ti?",month:"Casos del mes anterior",daily:"Tu jornada de consultoría"};
 for(const item of data.slice(0,20)){
 const s=item.stats,title=titles[item.kind];
 const body=s?(item.kind==="month"?"Expedientes abiertos el mes anterior que siguen disponibles: "+Number(s.opened):"Sin respuesta: "+Number(s.reply)+" · Seguimientos: "+Number(s.follow)+" · Solicitudes de contacto: "+Number(s.contact)+" · Entrevistas próximas: "+Number(s.meet)+" · Vencimientos en 15 días: "+Number(s.expiry)):item.kind==="follow"?"Cuéntame qué pudiste probar y qué quedó pendiente.":item.kind==="review"?"Si quieres, comparte tu experiencia. Tu opinión queda privada y no se publica automáticamente.":"Puedes valorar nuestra conversación de 1 a 5 y dejarme un comentario.";
 const url="https://gestiona.cristianmncg.tech/?view="+(s?"dashboard":"member&amp;tab=consultoria");
 const html=mailFrame(title,'<h2>'+title+'</h2><p>'+body+'</p><a style="'+primary+'" href="'+url+'">'+(s?"Abrir mi oficina":"Abrir mi consultoría")+'</a><p>'+(s?"Configura los avisos en Mi oficina.":'Para cancelar estos avisos, abre <a href="'+url+'">Mi consultoría</a>, desmarca el permiso de correo del caso y guarda.')+'</p>');
 const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+env("RESEND_API_KEY"),"Content-Type":"application/json","Idempotency-Key":"journey-"+item.key},body:JSON.stringify({from:env("NOTIFY_FROM"),to:[s?env("STARTING_POINT_TO"):item.email],subject:title,html}),signal:AbortSignal.timeout(8000)});
 if(!res.ok)return finish(false);
 const saved=await db.rpc("intake_store",{op:"write",tag:"notified:"+item.key,val:{ok:true},ttl:7776000});
 if(saved.error)return finish(false);
 sent++;await new Promise(r=>setTimeout(r,650))
 }
 return finish(true)
 }catch{return finish(false)}
});
