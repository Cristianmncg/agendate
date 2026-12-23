import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const origin="https://gestiona.cristianmncg.tech";
const result=(ok:boolean)=>Response.json({ok},{status:ok?200:503,headers:{"Cache-Control":"no-store"}});
async function request(url:string,headers:Record<string,string>={}){
 return fetch(url,{headers,redirect:"error",signal:AbortSignal.timeout(6500)});
}
async function website(){
 let tls=false;
 try{
  const r=await request(origin+"/");
  tls=true;
  const html=await r.text();
  const js=html.match(/src="(\/assets\/index-[\w-]+\.js)"/)?.[1];
  if(r.ok && html.includes("Gestiona con Cristian") && js){
   const asset=await request(origin+js);
   await asset.body?.cancel();
   return {tls,site:asset.ok && !!asset.headers.get("content-type")?.includes("javascript")};
  }
 }catch{}
 return {tls,site:false};
}
async function email(){
 const key=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("NOTIFY_FROM");
 if(!key||!from)return "missing";
 try{
  const r=await request("https://api.resend.com/domains",{Authorization:"Bearer "+key});
  if(!r.ok){const reason=await r.json().catch(()=>({}));if(reason.name==="restricted_api_key"||reason.message?.toLowerCase().includes("restricted"))return "restricted";return "http_"+r.status;}

  const domain=from.split("@").pop()?.split(">")[0].trim().toLowerCase();
  const entry=(await r.json()).data?.find((d:{name:string})=>d.name===domain);
  return entry?.status==="verified"?"verified":"unknown";
 }catch{return "network"}
}
async function registry(previous:{registry_at?:string,expiry?:string}|null){
 const cached={expiry:previous?.expiry??null,registry_at:previous?.registry_at??null};
 if(cached.registry_at&&Date.now()-Date.parse(cached.registry_at)<86400000)return cached;
 try{
  const r=await request("https://rdap.radix.host/rdap/domain/cristianmncg.tech");
  const expiry=(await r.json()).events.find((e:{eventAction:string})=>e.eventAction==="expiration").eventDate;
  return {expiry:new Date(expiry).toISOString(),registry_at:new Date().toISOString()};
 }catch{return cached}
}
Deno.serve(async req=>{
 if(req.method!=="GET")return new Response(null,{status:405});
 try{
  const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const {data,error}=await db.rpc("health_probe");
  if(error||!data?.brand)return result(false);
  const last=data.previous;
  if(last && last.mail!=="error" && Date.now()-Date.parse(last.checked_at)<10*60000)return result(last.site&&last.tls);
  const [web,mail,dates]=await Promise.all([website(),email(),registry(last)]);
  const saved=await db.from("health_checks").insert({...web,mail,...dates,backup:data.backup});
  if(saved.error)return result(false);
  await db.from("health_checks").delete().lt("checked_at",new Date(Date.now()-30*86400000).toISOString());
  return result(web.site&&web.tls);
 }catch{return result(false)}
});
