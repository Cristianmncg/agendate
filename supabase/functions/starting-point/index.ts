import {report,validate} from "../_shared/starting.mjs";
const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Cache-Control":"no-store"};
const reply=(status:number)=>Response.json({ok:status===200},{status,headers});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return reply(405);
 try{
  const raw=await req.text();
  if(raw.length>12000)return reply(413);
  const {answers,token,id}=JSON.parse(raw);
  if(!validate(answers)||typeof token!=="string"||!token||token.length>2048||!/^\w{8}-[a-f0-9-]{27}$/.test(id))return reply(400);
  const env=(k:string)=>Deno.env.get(k);
  const secret=env("TURNSTILE_SECRET_KEY"),to=env("STARTING_POINT_TO"),key=env("RESEND_API_KEY"),from=env("NOTIFY_FROM");
  if(!secret||!to||!key||!from)return reply(503);
  const check=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret,response:token})});
  const proof=await check.json();
  if(!proof.success||proof.action!=="starting_point"||!["gestiona.cristianmncg.tech","agendate.cristianmncg.tech"].includes(proof.hostname))return reply(403);
  const safe=report(answers).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const message={from,to:[to],reply_to:answers.email,subject:"Punto de partida · Guía de entrevista · "+id.slice(0,8),text:report(answers),html:'<div style="max-width:600px;margin:auto;font:16px/1.6 Arial;color:#23252a"><b style="color:#a13e00">GESTIONA CON CRISTIAN</b><h1>Guía de entrevista · '+id.slice(0,8)+'</h1><div style="white-space:pre-wrap;border-left:4px solid #f87508;padding:16px">'+safe+'</div></div>'};
  const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"starting-"+id},body:JSON.stringify(message)});
  return reply(sent.ok?200:502);
 }catch{return reply(400)}
});
