import {draft,emailOK,invalid,grade} from "../_shared/intake.mjs";
import {formatMail,messages,base} from "../_shared/intakeMail.mjs";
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
const day=86400;
const enc=new TextEncoder();
const key=crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
const hash=async(v:string)=>Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",await key,enc.encode(v))),b=>b.toString(16).padStart(2,"0")).join("");
const uuid=(v:unknown)=>typeof v==="string"&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
const send=async(to:string,mail:object,id:string,contact?:string)=>{
 const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+env("RESEND_API_KEY"),"Content-Type":"application/json","Idempotency-Key":"point12-"+id},body:JSON.stringify({from:env("NOTIFY_FROM"),to:[to],...mail,reply_to:contact})});
 await res.text();return res.ok
};
const failed={error:"No se pudo completar. Revisa los datos e inténtalo de nuevo."};
const slow={error:"Has alcanzado el límite. Espera 15 minutos antes de volver a intentarlo."};
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST"||req.headers.get("origin")!==base)return reply(failed);
 try{
 const raw=await req.text();if(raw.length>10500)return reply(failed);
 const b=JSON.parse(raw),{action,id,purpose,code}=b;
 if(!uuid(id))return reply(failed);
 const ip=await hash("ip:"+((req.headers.get("x-forwarded-for")||"").split(",")[0].trim()||"unknown"));
 if(!await limit("all"+ip,160,60))return reply(slow);
 const now=new Date().toISOString();
 if(action==="measure"){
  if(!Number.isInteger(b.steps)||b.steps<0||b.steps>7||!Number.isInteger(b.seconds)||b.seconds<0||b.seconds>86400||!["instagram","directo","busqueda","referido"].includes(b.source))return reply(failed);
  const tag="view:"+await hash(id);
  if(!await store("read",tag)&&!await limit("views"+ip,40))return reply(slow);
  await store("funnel",tag,{entry:uuid(b.entry)?b.entry:null,source:b.source,steps:b.steps,seconds:b.seconds,pdf:b.pdf===true,last:now,created:now},30*day);
  return reply({ok:true});
 }
 if(action==="recover"||action==="erase"){
  const tag="draft:"+await hash(id);
  if(action==="erase"){await store("drop",tag);return reply({ok:true})}
  const v=await store("take",tag);
  return reply(v?{ok:true,...v}:{error:"El enlace caducó o ya se usó. Puedes empezar de nuevo."})
 }
 const email=String(b.email||"").toLowerCase().trim();
 if(!emailOK(email)||!["resume","share"].includes(purpose))return reply(failed);
 const address=await hash(email),bind=await hash(id+":"+address+":"+purpose),challenge="otp:"+address+purpose;
 if(action==="request"){
  if(b.permission!==true||typeof b.token!=="string"||!b.token||b.token.length>2048)return reply(failed);
  const res=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret:env("TURNSTILE_SECRET_KEY"),response:b.token})});
  const proof=await res.json();
  if(!proof.success||proof.hostname!=="gestiona.cristianmncg.tech"||proof.action!=="starting_point")return reply({error:"Completa otra vez la verificación de seguridad."});
  if(await store("read","lock:"+address)||!await limit("request"+ip,10)||!await limit("minute"+address,1,60)||!await limit("address"+address,3))return reply(slow);
  const pin=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0");
  await store("write",challenge,{digest:await hash(bind+pin)});
  const ok=await send(email,formatMail("Verifica tu correo · Gestiona con Cristian",[["Código para "+(purpose==="share"?"compartir tu caso":"guardar el avance"),pin],["Válido por 10 minutos","No lo compartas. Si no lo solicitaste, ignora este mensaje."]]),crypto.randomUUID());
  return reply(ok?{ok:true}:failed)
 }
 if(action!=="confirm"||!/^\d{6}$/.test(String(code)))return reply(failed);
 const data=draft(b.answers||{});
 if(Object.keys(data).some(k=>k==="loss"?!Array.isArray(data[k])||data[k].length>8||data[k].some((v:unknown)=>typeof v!=="string"||v.length>60):typeof data[k]!=="string"||data[k].length>600))return reply(failed);
 const d={...data,name:b.answers?.name,email,phone:b.answers?.phone||"",wa:b.answers?.wa===true,consent:b.answers?.consent===true};
 if(!d.consent||typeof d.phone!=="string"||purpose==="share"&&(Object.keys(invalid(d)).length||d.profile!=="Empresa"&&d.size))return reply(failed);
 const digest=await hash(bind+code),stamp=await hash(JSON.stringify([digest,d,b.notice])),auth="verified:"+bind;
 let allowed=await store("read",auth);
 if(!allowed||allowed.stamp!==stamp){
  if(await store("read","lock:"+address))return reply(slow);
  if(!await store("verify",challenge,{digest})){
   if(!await limit("bad"+address,4)){await store("write","lock:"+address,{},900);await store("drop",challenge);return reply(slow)}
   return reply({error:"Código incorrecto, usado o vencido. Revisa el correo o solicita otro."})
  }
  allowed={stamp,link:crypto.randomUUID()};await store("write",auth,allowed,600);
 }
 if(allowed.complete)return reply({ok:true,ref:id.slice(0,8),next:allowed.next,copy:true});
 if(purpose==="resume"){
  if(!Number.isInteger(b.step)||b.step<1||b.step>5)return reply(failed);
  const link=allowed.link,tag="draft:"+await hash(link);
  if(!await store("read",tag)){
   if(!await limit("save"+address,3)||!await store("write",tag,{answers:data,step:Math.min(6,Math.max(1,Number(b.step)||1)),saved:now},day))return reply(failed);
  }
  if(!await send(email,formatMail("Retoma tu caso · Gestiona con Cristian",[["Tu copia está lista","El enlace es personal, de un solo uso y vence en 24 horas. No lo compartas."]],base+"/punto-de-partida#retomar="+link,"Continuar mi caso"),"resume-"+link))return reply(failed);
  if(uuid(b.old)&&b.old!==link)await store("drop","draft:"+await hash(b.old));
  await store("drop",auth);return reply({ok:true,link})
 }
 const ref=id.slice(0,8),tag="case:"+ref;
 const existing=await store("read",tag);
 if(existing&&existing.hash!==stamp)return reply(failed);
 const g=grade(d);
 let resource=existing?.resource||"/recursos";
 if(!existing){
  if(!await limit("share"+address,3))return reply(slow);
  const rows=await rest("portfolio?select=id,category,tags&kind=eq.resource&trashed_at=is.null&published_at=lte."+encodeURIComponent(now)+"&order=featured.desc,published_at.desc&limit=50").catch(()=>[]);
  const best=rows.find((r:any)=>d.loss.some((x:string)=>x!=="No lo sé"&&(r.category+" "+r.tags).toLowerCase().includes(x.toLowerCase())))||rows[0];
  if(best)resource+="?item="+best.id;
 }
 const mail=messages(d,ref,resource);
 if(!existing){
  if(!await send(env("STARTING_POINT_TO"),mail.owner,"owner-"+id,email))return reply(failed);
  const measured=b.measure===true;
  const view=measured&&uuid(b.view)?await store("read","view:"+await hash(b.view)).catch(()=>null):null;
  const brief=b.notice==="1.3"?{brief:{name:d.name,email,story:d.story,goal:d.goal,profile:d.profile,stage:d.stage,kind:d.kind,loss:d.loss}}:{};
  await store("once",tag,{...brief,version:"1.2",created:now,band:g.band,measure:measured,resource,hash:stamp,proof:{address,wa:!!d.phone,version:b.notice==="1.3"?"1.3":"1.2"},follow:g.band==="Tibio",source:view?.source||"sin medición"},90*day);
 }
 if(uuid(b.old))await store("drop","draft:"+await hash(b.old));
 const copy=await send(email,mail.visitor,"visitor-"+id).catch(()=>false);
 if(copy)await store("write",auth,{...allowed,next:mail.next,complete:true},600);
 return reply({ok:true,ref,next:mail.next,copy});
 }catch{return reply(failed)}
});