import * as styles from "../supabase/functions/_shared/mail.mjs";
import {transform} from 'esbuild';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=readFileSync("supabase/functions/close-topic-email/index.ts","utf8").replace(/^import .*$/gm,"");
let handler,role="agenda",saved,mail=[],accept=true;
const table={topics:{id:"t",name:"Reunión",base_country:"CO",duration_hours:1},responses:[{name:"QA",email:"qa@example.org",slots:["L_2"]}],invitees:[],admin_settings:{notify_email:"admin@example.org"}};
const client={auth:{getUser:()=>({data:{user:{}}})},from(name){return {select(){return this},eq(){return this},single(){return this},data:table[name]}},
 rpc(name,args){if(name==="workspace_role")return {data:role};saved=args;return {data:args.b?{email:"qa@example.org",title:"QA",minutes:30}:table.topics}}};
new Function("Deno","createClient","fetch",...Object.keys(styles),(await transform(src,{loader:"ts"})).code)(
 {env:{get:()=>"test"},serve:fn=>handler=fn},()=>client,async(url,opts)=>{mail.push(JSON.parse(opts.body));return new Response("mock",{status:accept?200:429})},...Object.values(styles));
const req={topic_id:"t",starts:"2035-05-07T19:35:00.000Z",room:"https://example.org/room",notify_emails:["qa@example.org"]};
const send=async opts=>await handler(new Request("https://example.org",{method:"POST",body:JSON.stringify({...req,...opts})}));
role="agenda_viewer";assert.equal((await send()).status,403);role="owner";
for(const opts of [{starts:"2020-01-01"},{room:"javascript:test"},{notify_emails:["unknown@example.org"]}])assert.equal((await send(opts)).status,400);
assert.equal(saved,undefined);
let data=await (await send()).json();assert.equal(data.sent,1,JSON.stringify(data));
assert.equal(saved.at_time,req.starts);assert.equal(mail.length,2);
for(const msg of mail){assert.match(msg.html,/<!doctype html>/);assert.ok(msg.html.includes(req.room));assert.match(msg.html,/2035/);assert.match(msg.html,/:35/);assert.ok(!msg.html.includes("undefined"))}
assert.match(mail[1].html,/result=t/);
accept=false;data=await (await send({booking:"b",expected:req.starts})).json();assert.equal(data.sent,0);
assert.equal(mail[2].to[0],"qa@example.org");
console.log("Permisos, fecha, destinatarios, enlaces y fallo de entrega verificados con correo simulado");
