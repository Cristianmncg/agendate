import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
import {mailFrame,primary} from "../_shared/mail.mjs";
Deno.serve(async req=>{
 const secret=Deno.env.get("AGENDATE_CRON_SECRET");
 if(req.method!=="POST"||!secret||req.headers.get("authorization")!=="Bearer "+secret)return new Response(null,{status:403});
 const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
 try{
  const {data,error}=await db.rpc("retention_digest");
  if(error)throw error;
  if(!data)return Response.json({sent:false});
  const from=Deno.env.get("NOTIFY_FROM"),key=Deno.env.get("RESEND_API_KEY");
  if(!from||!key)throw Error();
  const html=mailFrame("Privacidad · Conservación",'<h2>Revisa los plazos de conservación</h2><p>Plazo cumplido: <strong>'+Number(data.expired)+'</strong><br>Próximos a vencer: <strong>'+Number(data.soon)+'</strong></p><p>Revisa si corresponde eliminar, anonimizar o conservar con motivo. No se han eliminado datos automáticamente.</p><a style="'+primary+'" href="https://gestiona.cristianmncg.tech/?view=retention">Abrir revisiones</a><p>Puedes desactivar este resumen en Conservación.</p>');
  const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"retention-"+data.day},body:JSON.stringify({from,to:[data.recipient],subject:"Revisión de datos · "+data.day,html}),signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error();
  const saved=await db.from("retention_settings").update({last_sent:data.day,failed_at:null}).eq("id",true);
  if(saved.error)throw saved.error;
  return Response.json({sent:true})
 }catch{
  await db.from("retention_settings").update({failed_at:new Date().toISOString()}).eq("id",true);
  return new Response(null,{status:503})
 }
});