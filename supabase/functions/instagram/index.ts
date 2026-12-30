import postgres from "npm:postgres@3.4.7";
const env=(key:string)=>Deno.env.get(key)||"";
const app=env("IG_APP_ID"),secret=env("IG_APP_SECRET");
const callback=env("SUPABASE_URL")+"/functions/v1/instagram";
const home="https://gestiona.cristianmncg.tech/?view=instagram";
const cors={"Access-Control-Allow-Origin":"https://gestiona.cristianmncg.tech","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info"};
const redirect=(msg:string)=>new Response(null,{status:303,headers:{Location:home+"&ig="+msg,"Referrer-Policy":"no-referrer","Cache-Control":"no-store"}});
async function json(url:string,init:RequestInit={}){
 const r=await fetch(url,{...init,signal:AbortSignal.timeout(12000),redirect:"error"});
 if(!r.ok)throw Error("meta");
 return r.json()
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 const u=new URL(req.url),scheduled=req.method==="POST"&&!!env("AGENDATE_CRON_SECRET")&&req.headers.get("authorization")==="Bearer "+env("AGENDATE_CRON_SECRET");
 if(!scheduled&&req.method==="POST"){
  if(!app||!secret)return Response.json({ready:false},{headers:cors});
  const {state}=await req.json().catch(()=>({}));
  if(!/^[a-f0-9-]{36}$/.test(state))return new Response(null,{status:400});
  const params=new URLSearchParams({client_id:app,redirect_uri:callback,scope:"instagram_business_basic",response_type:"code",state});
  return Response.json({url:"https://www.instagram.com/oauth/authorize?"+params},{headers:cors})
 }
 if(!scheduled&&req.method!=="GET")return new Response(null,{status:405});
 if(!app||!secret)return redirect("setup");
 const sql=postgres(env("SUPABASE_DB_URL"),{max:1,prepare:false,onnotice:()=>{}});
 try{
  const state=u.searchParams.get("state"),code=u.searchParams.get("code");
  let token="",rotate=false;
  if(!scheduled){
   if(!state||!code||!/^[a-f0-9-]{36}$/.test(state))return redirect("cancel");
   const [active]=await sql`select id from gc_private.ig_settings where nonce=${state} and expires>now()`;
   if(!active)return redirect("expired");
   const tmp=await json("https://api.instagram.com/oauth/access_token",{method:"POST",body:new URLSearchParams({client_id:app,client_secret:secret,grant_type:"authorization_code",redirect_uri:callback,code})});
   token=(await json("https://graph.instagram.com/access_token?"+new URLSearchParams({grant_type:"ig_exchange_token",client_secret:secret,access_token:tmp.access_token}))).access_token;
   rotate=true;
  }else{
   const [stored]=await sql`select decrypted_secret,refreshed<now()-interval '30 days' as renew from vault.decrypted_secrets cross join gc_private.ig_settings where name='gc_ig_token' and refreshed is not null`;
   if(!stored)return new Response(null,{status:204});
   token=stored.decrypted_secret;
   if(stored.renew){token=(await json("https://graph.instagram.com/refresh_access_token?"+new URLSearchParams({grant_type:"ig_refresh_token",access_token:token}))).access_token;rotate=true}
  }
  if(!token)throw Error("token");
  const get=(path:string)=>json("https://graph.instagram.com/v24.0/"+path,{headers:{Authorization:"Bearer "+token}});
  const info=await get("me?fields=id,username");
  if(info.username?.toLowerCase()!=="gestionaconcristian")return redirect("account");
  const {data}=await get("me/media?fields=caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=24");
  await sql.begin(async tx=>{
   const [settings]=await tx`select refreshed,nonce from gc_private.ig_settings for update`;
   if(scheduled?!settings.refreshed:settings.nonce!==state)throw Error("expired");
   if(rotate){
    await tx`delete from vault.secrets where name='gc_ig_token'`;
    await tx`select vault.create_secret(${token},'gc_ig_token')`;
    await tx`update gc_private.ig_settings set refreshed=now(),nonce=null`;
   }
   const links:string[]=[];
   for(const row of data){
    const m=row.permalink?.match(/^https:\/\/(?:www\.)?instagram\.com\/(?:gestionaconcristian\/)?(reel|p)\/([\w-]+)\/?$/);
    if(!m)continue;
    const link="https://www.instagram.com/"+m[1]+"/"+m[2]+"/";
    links.push(link);
    const poster=(row.media_type==="VIDEO"?row.thumbnail_url:row.media_url)||"";
    await tx`insert into gc_private.ig_posts(link,caption,poster,kind,added,imported) values(${link},${(row.caption||"").slice(0,500)},${poster},${row.media_type},${row.timestamp},true) on conflict(link) do update set caption=excluded.caption,poster=excluded.poster,kind=excluded.kind,added=excluded.added,imported=true`;
   }
   await tx`update gc_private.ig_posts set imported=false,poster='',caption='',selected=false where imported and not(link=any(${links}::text[]))`;
   await tx`update gc_private.ig_settings set synced=now(),issue=null`;
  });
  return scheduled?Response.json({ok:true}):redirect("ok")
 }catch{
  if(scheduled)await sql`update gc_private.ig_settings set issue='Revisa la conexión con Instagram.'`.catch(()=>{});
  return scheduled?Response.json({ok:false},{status:502}):redirect("error")
 }finally{await sql.end({timeout:1})}
})
