import React,{useState} from "react";
import {Copy,Check,Mail,MessageCircle,Share2} from "lucide-react";

export function directLink(view,id){
 const url=new URL("/",location.origin);
 if(view==="home")return url.href;
 url.searchParams.set("view",view);
 if(id)url.searchParams.set(view==="events"?"event":view==="form"?"topic":view==="book"?"slot":"item",id);
 return url.href;
}
export function Share({title,view,id}){
 const [open,toggle]=useState(false),[copied,mark]=useState(false);
 const url=directLink(view,id),text=(view==="form"?"Comparte tu disponibilidad para ":view==="events"?"Inscríbete en ":"Te comparto ")+title;
 const body=encodeURIComponent(text+"\n"+url);
 return <div className="directShare"><button type="button" className="light" aria-expanded={open} onClick={()=>toggle(!open)}><Share2 size={16}/> Compartir</button>
 {open&&<div className="shareBox">
 <label>Enlace directo<input readOnly onFocus={e=>e.target.select()} value={url}/></label>
 <div className="shareTools"><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(url);mark(true)}catch{mark("manual")}}}>{copied===true?<Check size={16}/>:<Copy size={16}/>}{copied===true?"Copiado":copied==="manual"?"Selecciona el enlace y cópialo":"Copiar enlace"}</button>
 <a href={"mailto:?subject="+encodeURIComponent(title)+"&body="+body}><Mail size={16}/> Correo</a>
 <a target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text="+body}><MessageCircle size={16}/> WhatsApp</a></div></div>}</div>
}
export function TopicList({topics}){
 return <section className="topicList"><h2>Elige el asunto de tu invitación</h2>
 {topics.map(t=><a key={t.id} href={directLink("form",t.id)}><div><small>{t.specific_date||"Disponibilidad semanal"} · {t.duration_hours||1} h</small><h3>{t.name}</h3>{t.description&&<p>{t.description}</p>}</div><b>Responder ↗</b></a>)}
 {!topics.length&&<p>No hay invitaciones abiertas. Si buscas una cita individual, elige «Reservar reunión».</p>}</section>
}
const stamp=i=>String(i+6).padStart(2,"0")+":00";
export function DayPicker({days,slots,toggle,duration,labels,disabled,single}){
 const [chosen,pick]=useState(days[0]?.key);
 const current=days.find(d=>d.key===chosen)||days[0];
 if(!current)return null;
 return <div className="dayPicker"><div className="pickDays">{days.map(d=>{
 const n=[...slots].filter(x=>x.startsWith(d.key+"_")).length;
 return <button type="button" key={d.key} aria-pressed={d===current} onClick={()=>pick(d.key)}>{d.label}{n?" ✓":""}</button>
 })}</div>
 <div className="pickHours">{Array.from({length:Math.max(0,18-duration)},(_,i)=>{
 const k=current.key+"_"+i,on=Array.from({length:duration},(_,j)=>slots.has(current.key+"_"+(i+j))).every(Boolean);
 return <button key={k} disabled={!on&&disabled?.has(k)} aria-pressed={on} onClick={()=>toggle(current.key,i)}>{stamp(i)} – {stamp(i+duration)}{single&&<small>{labels?.[k]||labels?.get?.(k)}</small>}</button>})}</div></div>
}
export function Summary({slots,days}){
 return <div className="chosenTimes" aria-live="polite">{days.map(d=>{
 const idx=[...slots].filter(k=>k.startsWith(d.key+"_")).map(k=>Number(k.split("_")[1])).sort((a,b)=>a-b);
 if(!idx.length)return null;
 const ranges=[];for(const i of idx){const last=ranges.at(-1);if(last&&last[1]===i)last[1]++;else ranges.push([i,i+1])}
 return <p key={d.key}><b>{d.label}</b> {ranges.map(([a,b])=>stamp(a)+" – "+stamp(b)).join(" · ")}</p>
 })}</div>
}
