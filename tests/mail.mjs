import {build,transform} from "esbuild";
import {readFileSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import * as styles from "../supabase/functions/_shared/mail.mjs";
const names=["subscribe-newsletter","attendance-mail","close-topic-email","register-event","remind-event-attendees","send-event-invites","send-event-reminder","send-event-report","send-reminders","submit-response","starting-point","member-tools"];
for(const name of names){
 const file="supabase/functions/"+name+"/index.ts";
 const src=readFileSync(file,"utf8");
 assert.match(name==="starting-point"?readFileSync("supabase/functions/_shared/intakeMail.mjs","utf8"):src,/(?:mailFrame|renderOptional)\(/);
 await build({entryPoints:[file],bundle:true,format:"esm",external:["https://*","npm:*","jsr:*"],write:false});
}
let serve,payload;
const db={rpc:name=>name==="delivery_token"?{data:"test-token"}:({data:[{starts_at:"2035-04-18T20:00:00Z",country:"Colombia",utc_offset:-5,place:"Sala 2",request_id:"demo",title:"Taller de estrategia & valor",email:"demo@example.org"}]}),from:()=>({update:()=>({eq:()=>({})})})};
const src=readFileSync("supabase/functions/attendance-mail/index.ts","utf8").replace(/^import .*$/gm,"");
new Function("Deno","createClient","fetch",...Object.keys(styles),(await transform(src,{loader:"ts"})).code)(
 {env:{get:k=>k==="PUBLIC_SITE_URL"?"https://example.org":"test"},serve:f=>serve=f},()=>db,async(url,opts)=>{payload=JSON.parse(opts.body);return new Response("ok")},...Object.values(styles));
await serve(new Request("https://example.org",{method:"POST",headers:{authorization:"Bearer test"}}));
for(const part of ["kind=reminders#test-token","demo/yes","demo/no","&amp;","UTC-5","</html>","Gestiona con Cristian"])assert.ok(payload.html.includes(part));
if(process.argv[2])writeFileSync(process.argv[2],payload.html.replace(/href="[^"]+"/g,'href="#"'));
console.log("12 funciones compiladas y recordatorio simulado verificado");
