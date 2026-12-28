import React,{useEffect,useState} from "react";
import {supabase as db} from "./lib/supabaseClient";
import {publicPlan,roadmapPdf} from "../supabase/functions/_shared/roadmap.mjs";
import "./journey.css";
const day=86400000;
const stamp=v=>new Date(v).toLocaleString("es-CO",{timeZone:"America/Bogota",dateStyle:"medium",timeStyle:"short"});
const now=()=>new Date(Date.now()-18000000).toISOString().slice(0,10);
const url=id=>"/?view=consulting&case="+encodeURIComponent(id);
async function call(op,params={}){
 const {data,error}=await db.rpc("journey",{op,...params});
 if(error)throw Error(error.message);
 return data
}
function useFeed(op){
 const [list,set]=useState(null),[error,fail]=useState("");
 useEffect(()=>{let live=true;call(op).then(x=>live&&set(x)).catch(e=>live&&fail(e.message));return()=>{live=false}},[op]);
 return [list,error]
}
export function reminders(r){
 const flags=[];
 if(r.ask)flags.push("Solicita contacto");
 if(r.status!=="Cerrado"){
 if(!r.answered&&r.source!=="Manual"&&r.created){
 const start=new Date(Date.parse(r.created)-18000000);
 let days=0;while(days<3){start.setUTCDate(start.getUTCDate()+1);if(start.getUTCDay()%6)days++}
 const left=start.getTime()+18000000-Date.now();
 flags.push(left<0?"Revisar plazo":left<day?"Responder hoy":"Primera respuesta")
 }
 if(r.due&&r.due<=now())flags.push(r.due<now()?"Seguimiento vencido":"Seguimiento hoy");
 if(r.meeting&&Date.parse(r.meeting)<Date.now()+day)flags.push("Preparar entrevista");
 }
 if(Date.parse(r.expires)-Date.now()<15*day)flags.push("Próximo a vencer");
 return flags
}
export function Briefing(){
 const [rows,err]=useFeed("office");
 if(!rows)return <p role="status">{err||"Organizando tu jornada…"}</p>;
 const tasks=rows.map(r=>({...r,flags:reminders(r)})).filter(r=>r.flags.length).sort((a,b)=>a.created.localeCompare(b.created));
 const count=k=>rows.filter(r=>r[k]).length,ratings=rows.filter(r=>Number(r.rating));
 const loss=rows.flatMap(r=>Array.isArray(r.loss)?r.loss:[]);
 return <section className="paper jc"><small>MI OFICINA · BOGOTÁ</small><h2>{tasks.length?tasks.length+" casos por revisar":"Al día en consultoría"}</h2>
 {tasks.slice(0,6).map(r=><a className="jTask" key={r.id} href={url(r.id)}><b>{r.id}</b> {r.flags.join(" · ")} {r.meeting&&stamp(r.meeting)} ↗</a>)}
 <div className="actions"><a href="/?view=consulting">Abrir tablero →</a><a href="/?view=slots">Reservas</a><a href="/?view=health">Estado del sistema</a></div>
 <details><summary>Resultados de los expedientes vigentes</summary>
 <p>Incluye casos manuales y de prueba. Plazos orientativos de lunes a viernes, sin descontar festivos.</p>
 <div className="jGrid">{[["Expedientes",rows.length],["Hojas enviadas",count("sent")],["Próximas entrevistas",count("meeting")],["Cerrados",rows.filter(r=>r.status==="Cerrado").length],["Objetivos logrados",rows.filter(r=>r.result==="Logrado").length],["Satisfacción",ratings.length?(ratings.reduce((a,r)=>a+Number(r.rating),0)/ratings.length).toFixed(1)+" / 5 · "+ratings.length+" respuestas":"Sin respuestas"],["Datos de fichas",Math.ceil(rows.reduce((n,x)=>n+x.size,0)/1024)+" KB"]].map(([k,v])=><div key={k}>{k}<strong>{v}</strong></div>)}</div>
 {Array.from(new Set(loss)).map(x=><p key={x}>{x} · {loss.filter(v=>v===x).length}</p>)}</details><Automation/></section>
}
function Automation(){
 const [prefs,set]=useState(null),[note,tell]=useState("");
 useEffect(()=>{call("settings").then(set).catch(e=>tell(e.message))},[]);
 return <details><summary>Automatizaciones de consultoría</summary>
 <p>Resumen privado a las 8 a. m. de Bogotá si hay pendientes. Los clientes pueden desactivar sus avisos en Mi espacio.</p>
 {prefs&&<form onSubmit={async e=>{e.preventDefault();try{set(await call("settings",{body:{...prefs,save:true}}));tell("Preferencias guardadas")}catch(e){tell(e.message)}}}>
 {Object.entries({daily:"Resumen de pendientes",month:"Balance del mes anterior",follow:"Recordatorio en la fecha de seguimiento",survey:"Encuesta al cerrar",review:"Invitación a compartir un testimonio tras valorar con 4 o 5"}).map(([k,t])=><label key={k}><input type="checkbox" checked={!!prefs[k]} onChange={e=>set({...prefs,[k]:e.target.checked})}/> {t}</label>)}<button>Guardar preferencias</button></form>}<p role="status">{note}</p></details>
}
export function Board({rows,states,open,move}){
 const [extra]=useFeed("office");
 const board=React.useRef(null);
 const go=i=>{const el=board.current,child=el?.children[i];if(child)el.scrollLeft=child.offsetLeft-el.children[0].offsetLeft};
 const first=states.findIndex(stage=>rows.some(x=>x.status===stage));
 useEffect(()=>{go(first)},[first]);
 return <><div className="jStages" aria-label="Ir a etapa">{states.map((s,i)=><button key={s} className="light" onClick={()=>go(i)}>{s} · {rows.filter(r=>r.status===s).length}</button>)}</div>
 <div className="jBoard" ref={board} tabIndex={0} aria-label="Etapas del expediente">{states.map(stage=>{
 const list=rows.filter(r=>r.status===stage);
 return <section key={stage} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const r=rows.find(x=>x.id===e.dataTransfer.getData("text/plain"));if(r&&r.status!==stage)move(r,stage)}}><h3>{stage} · {list.length}</h3>
 {list.map(r=><article key={r.id} draggable onDragStart={e=>e.dataTransfer.setData("text/plain",r.id)}>
 <button className="light" onClick={()=>open(r.id)}>{r.name} ↗</button><p>{r.goal}</p><a className="mapLink" href={url(r.id)+"&tab=mapa"}>Ver mapa de valor ↗</a>
 {(()=>{const flags=reminders(extra?.find(x=>x.id===r.id)||r);return <small className={flags.some(f=>/vencido|plazo/.test(f))?"jLate":flags.length?"jSoon":"jOk"}>{flags.join(" · ")||r.due||"Sin pendientes"}</small>})()}
 <select aria-label={"Mover a otra etapa a "+r.name} value={stage} onChange={e=>move(r,e.target.value)}>{states.map(x=><option key={x}>{x}</option>)}</select></article>)}</section>
 })}</div></>
}
import {dims,priority,reading,valuePdf} from "./valueMap.mjs";
const questions=["¿Qué necesidad resolvemos?","¿Cómo reconoce el cliente la diferencia?","¿Dónde se incumple la promesa?","¿Qué queda después de cubrir los costos?","¿Qué desperdicio podemos evitar?","¿Qué hace posible repetir el resultado?"];
const xy=(i,n)=>[100+80*n/5*Math.sin(i*Math.PI/3),100-80*n/5*Math.cos(i*Math.PI/3)];
const poly=arr=>arr.map((n,i)=>xy(i,n).join(",")).join(" ");
export function ValueMap({w,change}){
 const items=w.opps||[],metrics=w.scores||[[],[]];
 const ready=metrics.map(a=>dims.every((_,i)=>Number(a[i])>0));
 async function report(){
 const {jsPDF}=await import("jspdf");
 valuePdf(jsPDF,w).save("Mapa-de-valor.pdf")
 }
 return <><h3>Mapa de valor</h3><label>Nombre del caso en el PDF<input maxLength={80} value={w.mapTitle||""} placeholder="Nombre del proyecto" onChange={e=>change({mapTitle:e.target.value})}/></label>
 <section className="vm"><div>
 <small>GESTIÓN DEL VALOR · ESCALA DE 1 A 5</small>
 <svg viewBox="0 0 200 200" role="img" aria-label="Radar de las seis dimensiones numeradas en la comparación">
 {[1,2,3,4,5].map(n=><polygon key={n} points={poly(dims.map(()=>n))} stroke="#C7C9BD" strokeWidth=".6" fill="none"/>)}
 {dims.map((d,i)=><g key={d}><line x1="100" y1="100" x2={xy(i,5)[0]} y2={xy(i,5)[1]} stroke="#C7C9BD" strokeWidth=".6"/><text x={xy(i,5.7)[0]} y={xy(i,5.7)[1]+3} fill="#262924" textAnchor="middle" fontSize="9">0{i+1}</text></g>)}
 {[1,0].map(k=><g key={k} fill={k?"#006C62":"#AD4100"}>{ready[k]&&<polygon points={poly(metrics[k])} fill={k?"#007F7015":"none"} stroke={k?"#006C62":"#AD4100"} strokeDasharray={k?"none":"4 3"} strokeWidth="2"/>}{metrics[k].map((v,i)=>+v>0&&<circle key={i} cx={xy(i,v)[0]} cy={xy(i,v)[1]} r={k?3.5:2}/>)}</g>)}
 </svg><b>Inicio · naranja discontinuo</b><br/><b>Revisión · verde continuo</b>
 </div><div>{dims.map((d,i)=><div key={d}><strong>0{i+1} · {d}</strong>{[0,1].map(k=><div key={k} className="vmScale"><span>{k?"Revisión":"Inicial"}</span><div><i style={{width:(Number(metrics[k][i])||0)*20+"%",background:k?"#086B61":"#B94E0C"}}/></div><span>{metrics[k][i]||"—"}</span></div>)}</div>)}</div></section>
 <p>Del centro hacia afuera, 1 requiere atención y 5 indica una práctica consolidada. En pérdidas, más puntos indican mejor control. Los puntos aparecen al valorar cada dimensión. La línea se cierra con las seis.</p>
 {ready.some(Boolean)&&<div className="csStep"><strong>{reading(metrics)}</strong><p>{w.mapConclusion}</p>{w.mapDecision&&<p>Próxima decisión · {w.mapDecision}</p>}</div>}
 <h3>Tu interpretación para el PDF</h3><p>Solo se incluyen el título, estos textos, las puntuaciones y las oportunidades. Las notas del expediente siguen siendo privadas.</p>
 {[["mapIntro","Contexto y período de la comparación",180],["mapConclusion","Conclusión · ¿qué cambió y qué evidencia falta?",440],["mapDecision","Próxima decisión · ¿qué revisarás y cuándo?",260]].map(([k,t,n])=><label key={k}>{t}<textarea rows={3} maxLength={n} value={w[k]||""} onChange={e=>change({[k]:e.target.value})}/></label>)}
 <h3>Evaluar las seis dimensiones</h3><div className="vmInputs">{dims.map((d,i)=><div className="csStep" key={d}><strong>0{i+1} · {d}</strong><p>{questions[i]}</p><div className="actions">{["Inicial","Revisión"].map((l,j)=><label key={j}>{l}<select value={metrics[j][i]||""} onChange={e=>change({scores:metrics.map((a,k)=>k===j?dims.map((_,h)=>h===i?e.target.value:a[h]||""):a)})}><option value="">—</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>)}</div></div>)}</div>
 <h3>Impacto y esfuerzo</h3>{items.map((v,i)=><div key={i} className="csStep"><label>Oportunidad {i+1}<input maxLength={80} value={v.text} onChange={e=>change({opps:items.map((a,k)=>i===k?{...a,text:e.target.value}:a)})}/></label>{["impact","effort"].map(k=><label key={k}>{k==="impact"?"Impacto":"Esfuerzo"}<select value={v[k]} onChange={e=>change({opps:items.map((a,h)=>i===h?{...a,[k]:e.target.value}:a)})}><option>Alto</option><option>Bajo</option></select></label>)}<b>{priority(v)}</b> <button className="light" onClick={()=>change({opps:items.filter((_,j)=>j!==i)})}>Quitar</button></div>)}
 <div className="actions"><button disabled={items.length>=5} onClick={()=>change({opps:[...items,{text:"",impact:"Alto",effort:"Bajo"}]})}>Añadir oportunidad</button><button className="light" disabled={!ready.some(Boolean)} onClick={report}>Descargar mapa PDF</button></div></>
}
export function History({file,rev,dirty,plan,restore,refresh}){
 const [msg,tell]=useState(""),[busy,set]=useState(false);
 async function share(op){
 if(!confirm(op==="share"?"¿Publicar la última hoja enviada y la meta original en la cuenta verificada de "+file.client.email+"? Una hoja distinta sustituirá el progreso anterior.":"¿Retirar el acceso en Mi espacio?"))return;
 set(true);try{
 if(op==="share"&&!file.sent?.plan){
 const {data,error}=await db.functions.invoke("consulting-mail",{body:{ref:file.id,revision:rev,approve:true,verifyOnly:true}});
 if(error||!data?.verified)throw Error("No pude verificar que el contenido coincida con el envío anterior. Revisa la hoja.");
 }
 await call(op,{ref:file.id,rev,body:{plan}});await refresh(file.id);tell(op==="share"?"Publicada":"Acceso retirado")}catch(e){tell(e.message)}finally{set(false)}
 }
 const r=file.reply;
 return <><h3>Mi espacio · {file.member?"Publicado":"Sin publicar"}</h3>
 <p>El cliente debe registrarse con el correo de la ficha y confirmarlo. Encontrará su hoja en Mi espacio → Consultoría.</p><p>Comparte solo la hoja enviada, la meta inicial y la etapa. Las observaciones y el mapa de trabajo son privados.</p>
 <div className="actions"><button disabled={busy||dirty||!file.sent} onClick={()=>share("share")}>Publicar en Mi espacio</button>{file.member&&<button className="light" disabled={busy||dirty} onClick={()=>share("withdraw")}>Retirar acceso</button>}</div><p role="status">{msg}</p>
 {r&&<div className="csStep"><b>{r.ask?"Solicita seguimiento":"Avance del cliente"} · {stamp(r.at)}</b><p>{r.done.filter(Boolean).length} acciones completadas · {r.rating||"—"} / 5</p><p>{r.comment}</p><p>{r.lab}</p>{r.testimonial&&<p>Opinión privada · {r.testimonial}</p>}</div>}
 <h3>Actividad reciente</h3>
 {file.sent&&<p>{stamp(file.sent.at)} · Correo aceptado · v{file.sent.revision}</p>}
 {file.events?.map(e=><p key={e.rev}>{stamp(e.at)} · {e.stage} · v{e.rev}</p>)}
 <p>{stamp(file.created)} · Apertura</p>
 <h3>Últimas tres hojas anteriores</h3>{file.versions?.map(v=><details key={v.rev}><summary>v{v.rev} · {v.plan.title} · {stamp(v.at)}</summary><p>{v.plan.goal}</p>{v.plan.steps.map((x,i)=><p key={i}>{x.action}</p>)}<button onClick={()=>restore(publicPlan(v.plan))}>Copiar al borrador</button></details>)}</>
}
export function Portal(){
 const [rows,error]=useFeed("mine");
 return <section className="jc"><h2>Mi consultoría</h2><p role="status">{error||(!rows?"Consultando…":!rows.length?"Aquí verás las hojas que Cristian publique para tu cuenta.":"")}</p><a href="/?view=member&tab=reservas">Mis próximas reuniones →</a>{rows?.map(f=><Progress key={f.id} f={f}/>)}</section>
}
function Progress({f}){
 const p=publicPlan(f.plan);
 const [r,set]=useState(f.reply||{}),[note,tell]=useState(""),[busy,wait]=useState(false);
 const done=p.steps.map((_,i)=>!!r.done?.[i]);
 async function save(){
 wait(true);try{set(await call("reply",{ref:f.id,rev:f.rev,body:{...r,done}}));tell("Avance guardado.")}catch(e){tell(e.message)}finally{wait(false)}
 }
 return <article className="paper"><small>{f.status} · Disponible hasta {stamp(f.expires)}</small><h2>{p.title}</h2><p>{f.goal}</p><p>{p.message}</p><strong>{p.goal}</strong>
 <fieldset disabled={busy}><legend>{done.filter(Boolean).length} de {done.length} compromisos</legend>
 {p.steps.map((s,i)=><div key={i}><label><input type="checkbox" checked={done[i]} onChange={e=>set({...r,done:done.map((v,j)=>i===j?e.target.checked:v)})}/> {s.action}</label><p>{s.date} · {s.who} · {s.evidence}</p></div>)}<p>{p.closing}</p>
 <button className="light" onClick={async()=>{const {jsPDF}=await import("jspdf");roadmapPdf(jsPDF,p,f.id).save("Hoja-de-ruta.pdf")}}>Descargar PDF</button>
 <label>Comenta tu avance sin datos sensibles<textarea maxLength={400} value={r.comment||""} onChange={e=>set({...r,comment:e.target.value})}/></label>
 <label><input type="checkbox" checked={!!r.ask} onChange={e=>set({...r,ask:e.target.checked})}/> Quiero que Cristian me contacte para revisar mi caso</label>
 <label><input type="checkbox" checked={!!r.notify} onChange={e=>set({...r,notify:e.target.checked})}/> Recibir por correo avisos de seguimiento, encuesta de cierre y solicitud de opinión de este caso</label>
 <label>¿Qué tan útil te resultó? <select value={r.rating||""} onChange={e=>set({...r,rating:e.target.value})}><option value="">Sin valorar</option>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
 {Number(r.rating)>=4&&<label>Opinión para Cristian (privada)<textarea maxLength={350} value={r.testimonial||""} onChange={e=>set({...r,testimonial:e.target.value})}/></label>}
 <label>Análisis del laboratorio que quieres compartir<textarea maxLength={500} value={r.lab||""} onChange={e=>set({...r,lab:e.target.value})}/></label>
 <button className="light" onClick={()=>{const t=sessionStorage.getItem("gc-lab");if(t){set({...r,lab:t});sessionStorage.removeItem("gc-lab")}else tell("Primero prepara el análisis en el laboratorio.")}}>Traer análisis de esta pestaña</button>
 <p>Solo Cristian y tú pueden consultar tus respuestas en el portal. Para cancelar avisos, desmarca la casilla y guarda.</p>
 <button onClick={save}>Guardar y compartir con Cristian</button><p role="status">{note}</p></fieldset></article>
}
