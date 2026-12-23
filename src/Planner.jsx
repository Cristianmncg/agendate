import React,{useState,useEffect} from "react";
import {supabase as db} from "./lib/supabaseClient";
import {Skeleton} from "./Explore";
const names={agenda:"Reunión",slots:"Reserva", "manage-events":"Evento"};
const bogota={timeZone:"America/Bogota"};
const key=d=>new Date(d).toLocaleDateString("sv-SE",bogota);
const clock=d=>new Date(d).toLocaleTimeString("es-CO",{...bogota,hour:"2-digit",minute:"2-digit"});
export function range(date,mode){
 const at=new Date(date+"T12:00Z");
 if(mode==="Mes")at.setUTCDate(1);
 const left=mode==="Día"?0:(at.getUTCDay()+6)%7;
 const n=mode==="Mes"?Math.ceil((left+new Date(Date.UTC(at.getUTCFullYear(),at.getUTCMonth()+1,0)).getUTCDate())/7)*7:mode==="Semana"?7:1;
 return Array.from({length:n},(_,i)=>key(+at+(i-left)*86400000));
}
export function Planner({adminRole,isViewer,showToast}){
 const [entries,put]=useState(null),[notes,set]=useState([]),[selected,pick]=useState(key(Date.now())),[mode,choose]=useState("Mes"),[query,search]=useState(""),[error,fail]=useState(false),[overlap,filter]=useState(false);
 const edit=["owner","events","agenda"].includes(adminRole)&&!isViewer;
 async function load(){
 const [a,b]=await Promise.all([db.rpc("planner_entries"),edit?db.from("work_log").select("*"):{data:[]}]);
 fail(!!(a.error||b.error));put(a.data||[]);set(b.data||[])
 }
 useEffect(()=>{load();const id=setInterval(load,60000);return()=>clearInterval(id)},[adminRole]);
 if(error)return <button onClick={load}>No pudimos cargar la agenda. Reintentar</button>;
 if(!entries)return <Skeleton/>;
 const at=new Date(selected+"T12:00Z"),days=range(selected,mode);
 function move(step){if(mode==="Mes"){at.setUTCDate(1);at.setUTCMonth(at.getUTCMonth()+step)}else at.setUTCDate(at.getUTCDate()+step*(mode==="Semana"?7:1));pick(key(at))}
 const hits=entries.filter(x=>(!overlap||x.conflict)&&x.title.toLowerCase().includes(query.toLowerCase()));
 const on=d=>hits.filter(x=>key(x.starts)<=d&&key(Date.parse(x.ends)-1)>=d);
 const pending=notes.filter(x=>x.due&&!x.done).sort((a,b)=>a.due.localeCompare(b.due));
 async function save(e,row){
 e.preventDefault();const f=new FormData(e.target);
 const {error}=await db.from("work_log").upsert({ref:row.ref,kind:row.kind,notes:f.get("notes"),responsible:f.get("responsible"),due:f.get("due")||null,done:f.has("done")});
 if(error)return showToast("No se pudo guardar el seguimiento.","error");showToast("Seguimiento guardado.");load()
 }
 return <section className="planner"><div className="between"><h1>Calendario</h1><button className="light" onClick={()=>pick(key(Date.now()))}>Hoy</button></div>
 <p>Hora de Bogotá · Las reservas incluyen el descanso. Un cruce también puede corresponder a otro equipo.</p>
 <div className="actions">{["Mes","Semana","Día"].map(x=><button key={x} aria-pressed={mode===x} className={mode===x?"":"light"} onClick={()=>choose(x)}>{x}</button>)}<button className="light" aria-pressed={overlap} onClick={()=>filter(!overlap)}>{overlap?"Ver todas":"Solo cruces"}</button></div>
 <input type="search" aria-label="Filtrar calendario" value={query} placeholder="Filtrar por título" onChange={e=>search(e.target.value)}/>
 <div className="between"><button className="light" aria-label="Anterior" onClick={()=>move(-1)}>←</button><strong>{at.toLocaleDateString("es-CO",{month:"long",year:"numeric"})}</strong><button className="light" aria-label="Siguiente" onClick={()=>move(1)}>→</button></div>
 {mode!=="Día"&&<div className="dateGrid">{["Lu","Ma","Mi","Ju","Vi","Sá","Do"].map(x=><small key={x}>{x}</small>)}{days.map(d=>{
 const items=on(d);return <button key={d} aria-pressed={selected===d} aria-label={d+" · "+items.length+" actividades"} onClick={()=>pick(d)}>{+d.slice(-2)}<span>{items.length||""}{items.some(x=>x.conflict)?" !":""}</span></button>})}</div>}
 <h2>{at.toLocaleDateString("es-CO",{dateStyle:"full"})}</h2>
 {!on(selected).length&&<p>Sin actividades para esta selección.</p>}
 {on(selected).map(x=>{
 const note=notes.find(y=>y.ref===x.ref);
 return <article key={x.ref} className="paper"><small>{names[x.kind]} · {clock(x.starts)} – {clock(x.ends)} {x.conflict&&" · ⚠ Cruce de horarios"}</small><h3>{x.title}</h3>
 <a href={"/?view="+x.kind+"&focus="+x.ref}>Abrir en Gestión ↗</a>
 {edit&&<details><summary>{x.kind==="manage-events"?"Incidencias":"Acta"} y seguimiento</summary>
 <form onSubmit={e=>save(e,x)}><label>Acuerdos o incidencias<textarea name="notes" defaultValue={note?.notes} maxLength={4000}/></label><label>Responsable<input name="responsible" defaultValue={note?.responsible} maxLength={100}/></label><label>Próximo seguimiento<input name="due" type="date" defaultValue={note?.due}/></label><label><input type="checkbox" name="done" defaultChecked={note?.done}/> Completado</label><button>Guardar</button></form></details>}</article>})}
 {edit&&<><h2>Seguimientos pendientes · {pending.length}</h2>{pending.map(n=>{const x=entries.find(x=>x.ref===n.ref);return x&&<button key={n.ref} className="light" onClick={()=>{search("");filter(false);pick(key(x.starts))}}>{n.due} · {x.title} · {n.responsible}</button>})}</>}</section>
}