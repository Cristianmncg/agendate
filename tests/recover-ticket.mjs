import {build} from "esbuild";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {createRequire} from "node:module";
import QRCode from "qrcode";
let handler,pin,reads=0;
const cache=new Map(),origin="https://gestiona.cristianmncg.tech";
const id=crypto.randomUUID(),email="sample@example.org";
globalThis.Deno={env:{get:()=>"test-only"},serve:f=>handler=f};
globalThis.mockClient=()=>({from:()=>({select(){return this},ilike(){return this},in(){return this},order(){reads++;return {data:[{email,id:"r",event_id:"e",code:"ABC",name:"Test",events:{title:"Demo"}}]}}})});
globalThis.fetch=async(url,{body})=>{
 if(url.includes("turnstile"))return Response.json({success:true,hostname:new URL(origin).hostname,action:"recover_ticket"});
 if(url.includes("resend")){pin=JSON.parse(body).text.match(/\b\d{6}\b/)[0];return Response.json({})}
 const {op,tag,val,ttl}=JSON.parse(body);
 if(op==="limit")return Response.json(true);
 if(op==="write"){assert.equal(ttl,600);cache.set(tag,val.digest);return Response.json(true)}
 if(op==="verify"){const ok=cache.get(tag)===val.digest;if(ok)cache.delete(tag);return Response.json(ok)}
 throw Error("unexpected request");
};
const result=await build({entryPoints:["supabase/functions/recover-ticket/index.ts"],bundle:true,platform:"node",format:"cjs",write:false,plugins:[{name:"mock",setup(b){b.onResolve({filter:/^https:/},()=>({path:"db",namespace:"mock"}));b.onLoad({filter:/.*/,namespace:"mock"},()=>({contents:"export const createClient=globalThis.mockClient"}))}}]});
new Function("require",result.outputFiles[0].text)(createRequire(import.meta.url));
const call=async params=>(await handler(new Request(origin,{method:"POST",headers:{origin},body:JSON.stringify({id,email,...params})}))).json();
const request=()=>call({action:"request",token:"mock"});
const confirm=code=>call({action:"confirm",code});
assert.ok((await request()).ok);
assert.ok((await confirm(pin==="123456"?"987654":"123456")).error);
assert.ok((await call({action:"confirm",code:pin,id:crypto.randomUUID()})).error);
cache.clear();
assert.ok((await confirm(pin)).error);
assert.equal(reads,0);
assert.ok((await request()).ok);
const r=await confirm(pin);
const token="r|e|ABC|"+createHmac("sha256","test-only").update("r|e|ABC").digest("hex");
assert.equal(r.tickets[0].token,token);
assert.match(await QRCode.toDataURL(token),/^data:image/);
assert.ok((await confirm(pin)).error);
assert.equal(reads,1);
console.log("Recuperación sin cuenta: código, sesión, vencimiento simulado, firma y uso único correctos");
