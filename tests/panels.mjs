import {build} from "esbuild";
import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
globalThis.location=new URL("https://example.org/");
globalThis.localStorage=globalThis.sessionStorage={getItem:()=>null};
globalThis.window={location};
const result=await build({stdin:{contents:'export * from "./src/Lab";export * from "./src/calculators.mjs";export * from "./src/Reservations";export * from "./src/Gallery";export * from "./src/Contribution";export * from "./src/Front";export * from "./src/EventIdentity";export * from "./src/Planner";export * from "./src/Explore";export * from "./src/Meeting";export * from "./src/Sharing";export * from "./src/Platform";export * from "./src/Studio";export * from "./src/Navigation";export * from "./src/Metrics";',resolveDir:process.cwd()},bundle:true,format:"cjs",platform:"node",packages:"external",write:false,jsx:"automatic",loader:{".css":"empty"},plugins:[{name:"offline",setup(b){b.onResolve({filter:/supabaseClient/},()=>({namespace:"mock",path:"mock"}));b.onLoad({filter:/.*/,namespace:"mock"},()=>({contents:"export const supabase={storage:{from:()=>({})}};"}))}}]});
const {createRequire}=await import("node:module");
const mod={exports:{}};
new Function("module","require",result.outputFiles[0].text)(mod,createRequire(import.meta.url));
const api=mod.exports;
const render=(Component,props)=>renderToStaticMarkup(React.createElement(Component,props));
for(const r of ["owner","agenda","events","viewer","blog","agenda_viewer","events_viewer","blog_viewer","none"]){
 for(const panel of [...api.platformAdmin,...api.studioPages,"agenda","manage-events","analytics","admins"]){
 const allowed=api.resolvePanel(panel,r);
 if(["consulting","retention","rights","contacts","admins","health","campaigns","settings","activity","course"].includes(panel))assert.equal(!!allowed,r==="owner");
 if(r==="none")assert.ok(!allowed);
 if(!allowed)continue;
 const props={session:{user:{id:"test",email:"test@example.org"}},panel,adminRole:r,isViewer:r.endsWith("viewer"),brand:{},view:panel};
 assert.ok(render(api.Navigation,props).includes("Gestión"));
 if(api.platformAdmin.includes(panel))render(api.Platform,props);
 if(api.studioPages.includes(panel))render(api.Studio,props);
 if(panel==="analytics")render(api.Metrics,props);
 }
}
console.log("Rutas y render inicial de Gestión verificados para 9 perfiles");

for(const view of ["blog","resources","courses","reviews","projects","events","book","form"]){
 location.href="https://example.org/?token=private#secret";
 location.href=api.directLink(view,"a+b &c");
 assert.equal(api.readRoute().view,view);
 assert.equal(location.searchParams.get(({book:"slot",events:"event",form:"topic"})[view]||"item"),"a+b &c");
 assert.ok(!location.href.includes("private")&&!location.hash);
}
location.search="?topic=legacy";
assert.equal(api.readRoute().view,"form");
location.search="?event=legacy";
assert.equal(api.readRoute().view,"events");
console.log("Enlaces específicos y antiguos verificados");

const date="2035-05-07T19:35:00.000Z";
assert.equal(api.instant(api.wall(date,-5),-5),date);
assert.equal(api.wall(date,-5),"2035-05-07T14:35");
assert.ok(render(api.Countdown,{start:date,end:date}).includes("Faltan"));
assert.ok(render(api.BookingMeeting,{b:{id:"a"},s:{starts:date,minutes:30},edit:true}).includes("Revisar y confirmar cita"));
assert.ok(!render(api.BookingMeeting,{b:{id:"a"},s:{starts:date,minutes:30},edit:false}).includes("Revisar y confirmar cita"));
console.log("Zona horaria, cuenta regresiva y edición de reservas verificadas");

assert.deepEqual(api.range("2028-02-29","Semana"),["2028-02-28","2028-02-29","2028-03-01","2028-03-02","2028-03-03","2028-03-04","2028-03-05"]);
assert.equal(api.range("2027-08-30","Mes").length,42);
assert.equal(api.resolvePanel("planner","blog"),null);
for(const k in api.paths){location.href=new URL(api.address(k),location.origin).href;assert.equal(api.readRoute().view,k)}
location.href="https://example.org/inexistente";
assert.equal(api.readRoute().view,"missing");
console.log("Calendario y rutas públicas verificados");

const {credits,phase}=await import("../supabase/functions/_shared/credit.mjs");
const host={participation:{type:"host",owner:"Fundación de ejemplo",roles:["sponsor"]}};
assert.ok(credits(host)[0].includes("Fundación"));
assert.ok(!credits(host).join(" ").includes("Patrocinio"));
assert.deepEqual(credits({}),[]);
assert.equal(phase(10,20,9),"future");assert.equal(phase(10,20,10),"now");assert.equal(phase(10,20,20),"past");
const props={event:{fields_config:{participation:{stream:"https://example.org",broadcast:true}}},period:{start:new Date(10),end:new Date(20)},time:15};
assert.ok(render(api.Timing,props).includes("Ver transmisión"));
assert.ok(!render(api.Timing,{...props,time:20}).includes("Ver transmisión"));
const cover=render(api.Front,{items:["post","project","quote"].map(kind=>({id:kind,kind,title:"Título "+kind,summary:"Texto"}))});
for(const dest of ["/punto-de-partida","/blog?item=post","/proyectos?item=project","/opiniones?item=quote"])assert.ok(cover.includes(dest));
console.log("Atribución de eventos, límites horarios, transmisión y portada verificados");

assert.equal(api.calculate([20,40000,24000]).total,320000);
assert.equal(api.calculate([35,36000,29000]).total,245000);
assert.equal(api.calculate([1,0,30]).unit,-30);
assert.ok(render(api.Contribution,{}).includes("46 pedidos"));

{
 const slot={id:"demo",starts:"2035-04-04T15:00:00Z",minutes:30,label:"Entrevista",available:true,intake_form:{company:"hidden",extra1Label:"Objetivo especial",extra1:"required"}};
 const session={user:{id:"member",email:"qa@example.org"}};
 function page(panel,isViewer=false,booked=false){
  const data=[[{...slot,available:!booked}],booked?[{id:"b",slot:"demo",member:"member",email:session.user.email,intake:{name:"Ana",phone:"+573000000000"}}]:[],[],[]];
  return render(api.Reservations,{session,isViewer,panel,calendar:()=>"#",useRows:()=>[data.shift(),()=>{},"",false]})
 }
 location.search="?slot=demo";
 const form=page("book");
 assert.match(form,/Objetivo especial/);assert.match(form,/Celular o WhatsApp/);assert.doesNotMatch(form,/Empresa o institución/);
 location.search="?focus=demo";
 assert.match(page("slots",false,true),/Revisar y confirmar cita/);
 assert.match(page("slots",false,true),/wa.me\/573000000000/);
 assert.doesNotMatch(page("slots",true,true),/Revisar y confirmar cita|Abrir horario|Cancelar reserva/);
 location.search="";
 console.log("Ficha, campos personalizados y permisos de reservas verificados");
}

for(const [role,panel] of [["owner","dashboard"],["viewer","dashboard"],["blog","articles"],["agenda_viewer","slots"],["events","manage-events"],[null,null]]){
 const html=render(api.Navigation,{adminRole:role,panel,view:panel||"home"});
 const dock=html.match(/<nav class="gcDock"[^>]*>(.*?)<\/nav>/s)?.[1];
 assert.equal(dock.match(/<button/g).length,5);
 if(role?.endsWith("viewer"))assert.ok(!dock.includes("Crear"));
 if(!role)assert.ok(dock.includes("Mi espacio"));
 if(role==="blog")assert.ok(!dock.includes("Reservas"));
}
console.log("Barra móvil verificada para administración, equipos, lectura y visitantes");

assert.equal(api.resolvePanel("milestone","owner"),"milestone");
assert.equal(api.resolvePanel("milestone","blog"),null);
const deck=Array.from({length:5},(_,id)=>({kind:"milestone",id,title:"Etapa "+id}));
assert.match(render(api.Gallery,{items:deck}),/trayectoria\?item=0/);
assert.doesNotMatch(render(api.Gallery,{items:deck,preview:true}),/href=/);
assert.match(render(api.Gallery,{items:[{event_date:"2026-12-01",id:"abc"}]}),/eventos\?event=abc/);

assert.ok(api.validPhoto("https://i.imgur.com/abc123.jpg"));
assert.ok(!api.validPhoto("https://imgur.com/a/album"));
assert.ok(!api.validPhoto("data:image/png,example"));

const ecoMarkup=render(api.Ecosystem,{items:[{kind:"post",id:"sample",title:"Artículo"},{kind:"resource",id:"file",title:"Archivo"}]});
assert.match(ecoMarkup,/blog\?item=sample/);
assert.match(ecoMarkup,/Recursos/);

for(const [kind,event_date] of [["event","2027-01-01"],["project"],["milestone"]]){
 const html=renderToStaticMarkup(React.createElement(api.GalleryTheme.Provider,{value:{[kind+"_background"]:"https://i.imgur.com/example.jpg"}},React.createElement(api.Gallery,{items:[{kind,event_date,id:1,title:"Test"}]})));
 assert.match(html,/i\.imgur\.com\/example.jpg/);
}
assert.equal(api.resolvePanel("carousel","owner"),"carousel");
assert.equal(api.resolvePanel("instagram","owner"),"instagram");
for(const role of ["agenda","events","blog","viewer","none"])assert.equal(api.resolvePanel("instagram",role),null);
for(const role of ["agenda","events","blog","viewer","none"])assert.equal(api.resolvePanel("carousel",role),null);
for(const c of api.calculators){
 globalThis.location=new URL(c.path,"https://example.org/");
 assert.equal(api.readRoute().view,"lab");
 const html=render(api.Lab,{items:[],Tiles:()=>null});
 assert.ok(html.includes(c.title)&&html.includes("<input"),c.path);
 assert.ok(html.includes('class="gcPlot"')&&!html.includes("NaN"),c.path);
}
globalThis.location=new URL("https://example.org/laboratorio");
assert.match(render(api.Navigation,{view:"home",adminRole:"none"}),/href="\/laboratorio"[^>]*>Calculadoras<\/a>/);
const labPage=render(api.Lab,{items:[],Tiles:()=>null});
assert.ok(labPage.indexOf('id="simulador"')<labPage.indexOf('aria-label="Elige tu ruta"'));
for(const c of api.calculators)assert.ok(labPage.includes('href="'+c.path+'"'));
assert.equal(render(api.Lab,{items:[],Tiles:()=>null}).match(/aria-controls="calcPreview"/g).length,15);
console.log("15 calculadoras y selector del laboratorio verificados");
