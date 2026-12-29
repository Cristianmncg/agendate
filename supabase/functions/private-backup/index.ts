import postgres from "npm:postgres@3.4.7";
import {Encrypter} from "npm:age-encryption@0.4.0";
import {definition,recipient} from "./bundle.ts";
import {upload} from "./drive.ts";

Deno.serve(async req=>{
 const secret=Deno.env.get("AGENDATE_CRON_SECRET");
 if(!secret||req.method!=="POST"||req.headers.get("authorization")!=="Bearer "+secret)return new Response(null,{status:403});
 const {mode}=await req.json().catch(()=>({}));
 const dry=mode==="verify",manual=mode==="manual";
 const now=new Date(),day=now.toISOString().slice(0,10),run=Date.now();
 const sql=postgres(Deno.env.get("SUPABASE_DB_URL")!,{max:1,prepare:false,connect_timeout:10,onnotice:()=>{}});
 let phase="connection";
 try{
  const [c]=await sql`select * from public.backup_control where id=1`;
  const sunday=now.getUTCDay()===0,first=now.getUTCDate()===1;
  if(!manual&&!dry&&(!c.enabled||c.cadence==="weekly"&&!sunday||c.cadence==="monthly"&&!first))return Response.json({skipped:true});
  const kind=manual?"manual":first?"monthly":sunday?"weekly":"daily";
  if(!manual&&!dry&&(await sql`select 1 from public.backup_log where status='success' and kind='schedule' and checked>=date_trunc('day',now())`).length)return Response.json({skipped:true});
  phase="export";
  const data=await sql.begin("isolation level repeatable read",async tx=>{
   await tx`set local row_security=off`;
   await tx.unsafe(definition);
   const [r]=await tx`select pg_temp.bundle()::text as body`;
   await tx`drop function pg_temp.bundle()`;
   return r.body;
  });
  phase="validation";
  const tables=JSON.parse(data).tables;
  for(const k of ["public.events","auth.users","storage.objects","gc_private.content_snapshots"])if(!Array.isArray(tables[k]))throw Error();
  phase="encryption";
  const e=new Encrypter();e.addRecipient(recipient);
  const sealed=await e.encrypt(new TextEncoder().encode(data));
  if(dry)return Response.json({tables:Object.keys(tables).length,bytes:sealed.length});
  phase="drive";
  const file=await upload(sealed,kind,c);
  phase="history";
  await sql`insert into public.backup_log(run,status,kind,folder) values (${run},'success',${manual?"manual":"schedule"},${file})`;
  return Response.json({ok:true,bytes:sealed.length});
 }catch{
  if(!dry){
   await sql`insert into public.backup_log(run,status,kind) values (${run},'failure',${manual?"manual":"schedule"})`.catch(()=>{});
   const key=Deno.env.get("RESEND_API_KEY"),from=Deno.env.get("NOTIFY_FROM");
   if(key&&from)await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":"gc-backup-"+day+"-"+phase},body:JSON.stringify({from,to:["cortesgutierrez05@gmail.com"],subject:"Revisa la copia de seguridad de Gestiona",text:"No se verificó la copia del "+day+". Etapa: "+phase+". Revisa https://gestiona.cristianmncg.tech/?view=health"})}).catch(()=>{});
  }
  return Response.json({ok:false,phase},{status:503});
 }finally{await sql.end({timeout:1})}
});
