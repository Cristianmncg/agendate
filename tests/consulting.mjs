import {build} from "esbuild";
import {jsPDF} from "jspdf";
import {publicPlan,planError,roadmapPdf,planMail} from "../supabase/functions/_shared/roadmap.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
const secret="PRIVATE-MEMO-987";
const step={action:"Comparar las últimas diez compras y distinguir las primeras compras de las recompras.",who:"Equipo comercial",date:"2027-02-20",evidence:"Listado sin datos personales y motivos de compra agrupados.",private:secret};
const work={notes:secret,assessment:secret,questions:secret,plan:{notes:secret,title:"Entender la recompra",goal:"Identificar qué valoran los clientes cuando vuelven a comprar.",message:"Gracias por compartir tu experiencia. Vamos a contrastar las razones que anotamos en nuestra conversación.",steps:[step,{...step,action:"Entrevistar a tres clientes que volvieron y a tres que no repitieron.",who:"Responsable de atención",date:"2027-02-25",evidence:"Seis testimonios anónimos organizados por tema."},{...step,action:"Escoger una mejora de la oferta y acordar cuándo revisar el resultado.",who:"Dirección",date:"2027-03-01",evidence:"Una decisión documentada con indicador y fecha de revisión."}],closing:"Revisaremos los hallazgos juntos antes de decidir si conviene modificar el precio."}};
const plan=publicPlan(work.plan);
assert.ok(!planError(plan));
assert.ok(planError({...plan,steps:[{...step,date:"2027-02-30"}]}));
assert.ok(!JSON.stringify(plan).includes(secret));
assert.ok(!JSON.stringify(planMail(plan,"abc12345")).includes(secret));
const doc=roadmapPdf(jsPDF,plan,"abc12345");
assert.ok(!doc.output().includes(secret));if(process.argv.includes("--sample"))fs.writeFileSync("supabase/.temp/hoja-ejemplo.pdf",Buffer.from(doc.output("arraybuffer")));
const long=roadmapPdf(jsPDF,{...plan,steps:Array(10).fill({...step,action:"T".repeat(280),who:"X".repeat(90),evidence:"E".repeat(200)})},"ejemplo");
assert.ok(long.getNumberOfPages()>1);
const {outputFiles}=await build({entryPoints:["supabase/functions/consulting-mail/index.ts"],plugins:[{name:"local",setup(b){b.onResolve({filter:/^npm:jspdf/},()=>({path:"jspdf",external:true}))}}],bundle:true,format:"cjs",write:false});
let serve,owner=false,sent,receipt;
const env={env:{get:()=> "mock"},serve:f=>serve=f};
const mock=async (url,opts)=>{
 const args=JSON.parse(opts.body);
 if(url.endsWith("/consultations")){
  assert.equal(opts.headers.Authorization,"Bearer test");
  if(!owner)return new Response(null,{status:403});
  return Response.json({work,client:{email:"cliente@example.org"},rev:1,sent:receipt,expires:new Date(Date.now()+86400000).toISOString()});
 }
 if(url.endsWith("/intake_store")){if(args.op==="write")receipt=args.val;return Response.json(true)}
 assert.equal(url,"https://api.resend.com/emails");assert.ok(!sent);sent=args;return Response.json({id:"1"})
};
new Function("Deno","require","fetch",outputFiles[0].text)(env,()=>({jsPDF}),mock);
const send=async(revision,approve=true,verifyOnly=false)=>(await serve(new Request("https://example.org",{method:"POST",headers:{authorization:"Bearer test",origin:"https://gestiona.cristianmncg.tech"},body:JSON.stringify({ref:"abc12345",revision,approve,verifyOnly,email:"wrong@example.org",plan:{goal:secret}})}))).json();
assert.ok((await send(1)).error);owner=true;assert.ok((await send(2)).error);assert.ok((await send(1,false)).error);
assert.equal((await send(1,true,true)).verified,false);assert.equal(sent,undefined);
assert.ok((await send(1)).ok);delete receipt.plan;assert.equal((await send(1,true,true)).verified,true);assert.deepEqual(receipt.plan,plan);assert.ok((await send(1)).duplicate);
assert.deepEqual(sent.to,["cliente@example.org"]);assert.ok(!JSON.stringify(sent).includes(secret));
assert.ok(!Buffer.from(sent.attachments[0].content,"base64").toString("latin1").includes(secret));
console.log("PDF, versión, destinatario, autorización, exclusión de notas y duplicados verificados con transporte simulado");
