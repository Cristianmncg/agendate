import assert from "node:assert/strict";
import {build} from "esbuild";
import {routes,grade,invalid,options,brief,draft,stages} from "../supabase/functions/_shared/intake.mjs";
import {messages,base} from "../supabase/functions/_shared/intakeMail.mjs";
import {casePdf} from "../src/CasePdf.mjs";
const d={kind:"explorar",stage:"Quiero explorar",profile:"Empresa",size:"1 a 9",story:"<script>ejemplo</script>",goal:"Aprender",decision:options.decision[1],term:options.term[1],loss:["Tiempo"],name:"Prueba",email:"test@example.org",consent:true};
for(let bits=0;bits<32;bits++){
 const a={...d,urgency:bits&1?"Alta":"Baja",impact:bits&2?"Alto":"Bajo",decision:options.decision[bits&4?1:2],term:options.term[bits&8?1:2],budget:options.budget[bits&16?2:1]};
 const expected=bits.toString(2).split("1").length*2-2;
 assert.equal(grade(a).min,expected);assert.equal(grade(a).max,expected);
 assert.equal(grade(a).band,expected>=8?"Caliente":expected>=4?"Tibio":"Frío");
}
for(const kind in routes)for(const profile of options.profile)for(const stage of stages({kind})){
 const sample={...d,kind,profile,stage};
 assert.deepEqual(invalid(sample),{});assert.equal(casePdf(brief(sample),"caso").getNumberOfPages(),2)
}
assert.equal(grade(d).band,"Por confirmar");assert.equal(grade({...d,impact:"Alto",urgency:"Alta"}).band,"Caliente");
assert.equal(grade({...d,decision:options.decision[0]}).min,4);
assert.equal(grade({...d,budget:options.budget[3]}).min,6);
assert.ok(!draft(d).email&&!draft(d).name);
for(const change of [{consent:false},{email:"a@"},{loss:["No lo sé","Tiempo"]},{story:"a".repeat(401)},{phone:"+573000000001"},{kind:"__proto__"}])assert.ok(Object.keys(invalid({...d,...change})).length);
const m=messages(d,"sample","/recursos");assert.ok(!m.visitor.html.includes("Por confirmar")&&!m.owner.html.includes("<script>"));
const {outputFiles}=await build({entryPoints:["supabase/functions/starting-point/index.ts"],bundle:true,format:"iife",write:false});
let handler,clock=0,cache=new Map(),sent=[],failCopy=false;
const json=x=>Response.json(x);
const fetchMock=async(url,config)=>{
 if(url.includes("siteverify"))return json({success:config.body.get("response")==="ok",hostname:"gestiona.cristianmncg.tech",action:"starting_point"});
 if(url.includes("resend.com")){
  const msg=JSON.parse(config.body);
  if(failCopy&&msg.subject.startsWith("Tu caso"))return new Response("",{status:500});
  sent.push(msg);return json({ok:true})
 }
 if(url.includes("portfolio?"))return json([]);
 assert.ok(url.endsWith("/rpc/intake_store"));
 const {op,tag,val,ttl,ceiling}=JSON.parse(config.body);let r=cache.get(tag);
 if(r&&r.end<=clock){cache.delete(tag);r=null}
 if(op==="read")return json(r?.value??null);
 if(op==="drop"||op==="take"){cache.delete(tag);return json(r?.value??null)}
 if(op==="verify"){if(r?.value?.digest!==val.digest)return json(false);cache.delete(tag);return json(true)}
 if(op==="once"&&r||op==="limit"&&r?.value>=ceiling)return json(false);
 cache.set(tag,{value:op==="limit"?(r?.value||0)+1:val,end:clock+ttl});return json(true)
};
new Function("Deno","fetch",outputFiles[0].text)({env:{get:k=>k==="SUPABASE_URL"?"https://example.org":"testing"},serve:h=>handler=h},fetchMock);
let input={email:d.email,id:crypto.randomUUID(),purpose:"share",permission:true,token:"ok",action:"request"};
const call=async b=>(await handler(new Request(base,{method:"POST",headers:{origin:base},body:JSON.stringify({...input,...b})}))).json();
const pin=()=>sent.at(-1).text.match(/\b\d{6}\b/)[0];
assert.ok(!(await call({token:"bad"})).ok);assert.equal(sent.length,0);
assert.ok((await call({})).ok);assert.ok(!(await call({})).ok);
let confirm={action:"confirm",code:pin(),answers:d};
clock=601;assert.ok(!(await call(confirm)).ok);
clock=1000;assert.ok((await call({})).ok);confirm.code=pin();
for(let i=0;i<5;i++)assert.ok(!(await call({...confirm,code:confirm.code==="111111"?"222222":"111111"})).ok);
assert.ok(!(await call(confirm)).ok);
clock=2100;assert.ok((await call({})).ok);confirm.code=pin();
failCopy=true;assert.equal((await call(confirm)).copy,false);failCopy=false;assert.ok((await call(confirm)).copy);const count=sent.length;assert.ok((await call(confirm)).ok);assert.equal(sent.length,count);
clock=3200;input.purpose="resume";input.id=crypto.randomUUID();assert.ok((await call({})).ok);
const saved=await call({...confirm,code:pin(),step:4});assert.ok(saved.link);
let read={action:"recover",id:saved.link};assert.deepEqual((await call(read)).answers,draft(d));assert.ok(!(await call(read)).ok);
console.log("32 combinaciones, cinco rutas y perfiles, PDF, permisos, reintentos, verificación, límites y recuperación simulados correctamente");
