import React,{useEffect,useState,useRef} from "react";
import {supabase as db} from "./lib/supabaseClient";
import Spotlight,{catalog} from "./Spotlight";
import {safeLink,imgur,arrange} from "./carousel.mjs";
import {phase} from "../supabase/functions/_shared/credit.mjs";
import "./carouselEditor.css";

const local=t=>t?new Date(Date.parse(t)-new Date(t).getTimezoneOffset()*60000).toISOString().slice(0,16):"";
const iso=t=>t?new Date(t).toISOString():"";
export default function CarouselEditor({eventDateTimeUTC,showToast}){
 const [data,set]=useState(null),[cfg,change]=useState(null),[msg,say]=useState(""),[busy,wait]=useState(false);
 const [mobile,size]=useState(false),[query,find]=useState(""),[editing,edit]=useState(""),drag=useRef(null);
 async function load(){
  say("");
  const [result,posts,dates]=await Promise.all([db.rpc("carousel_editor"),db.from("portfolio").select("*").lte("published_at",new Date().toISOString()).order("featured",{ascending:false}).order("published_at",{ascending:false}).order("created_at",{ascending:false}),db.from("events").select("*").in("status",["open","closed"]).order("event_date")]);
  if(result.error||posts.error||dates.error){say("No se pudo abrir el gestor. Comprueba tu acceso y conexión.");return}
  const events=dates.data.map(x=>{
   const {start,end}=eventDateTimeUTC(x),state=phase(start,end,Date.now());
   return {...x,state,starts:state==="future"?+start:null,badge:state==="now"?"En curso":state==="future"?"Próximo evento":"Histórico"};
  });
  set({...result.data,items:posts.data,events:[...events.filter(x=>x.state==="now"),...events.filter(x=>x.state==="future").sort((a,b)=>a.starts-b.starts),...events.filter(x=>x.state==="past"&&x.in_history).reverse().slice(0,4)]});
  change(result.data.config);
 }
 useEffect(()=>{load()},[]);
 const dirty=data&&data.config!==cfg;
 useEffect(()=>{
  if(!dirty)return;
  const warn=e=>{e.preventDefault();e.returnValue=""};
  window.addEventListener("beforeunload",warn);
  return ()=>window.removeEventListener("beforeunload",warn);
 },[dirty]);
 if(!data)return msg?<div role="alert">{msg} <button onClick={load}>Reintentar</button></div>:<p>Cargando carrusel…</p>;
 const source=catalog(data.events,data.items);
 const visible=arrange(source,cfg);
 const custom=k=>k.startsWith("custom:");
 const keys=[...new Set([...cfg.cards.map(c=>c.key),...source.map(c=>c.key)])];
 const rows=keys.map(key=>({...source.find(x=>x.key===key),...cfg.cards.find(x=>x.key===key),key}));
 const update=patch=>{say("");change({...cfg,...patch})};
 function patch(key,fields){
  const next=cfg.cards.slice(),idx=next.findIndex(c=>c.key===key);
  if(idx<0)next.push({key,...fields});else next[idx]={...next[idx],...fields};
  update({cards:next});
 }
 function reorder(key,target){
  if(!target||!keys.includes(key)||key===target)return;
  const order=keys.slice();
  order.splice(keys.indexOf(key),1);
  order.splice(keys.indexOf(target),0,key);
  update({mode:cfg.mode==="auto"?"mixed":cfg.mode,cards:order.map(k=>({key:k,...cfg.cards.find(c=>c.key===k),selected:cfg.mode!=="manual"||rows.find(c=>c.key===k).selected}))});
 }
 function add(){
  const key="custom:"+crypto.randomUUID();
  update({mode:cfg.mode==="auto"?"mixed":cfg.mode,cards:[{key,title:"",href:"",type:"Destacado",selected:true},...cfg.cards]});
  find("");edit(key);
 }
 async function save(){
  const invalid=cfg.cards.find(c=>!imgur(c.image)||(custom(c.key)&&(!c.title.trim()||!safeLink(c.href)))||(c.from&&c.until&&c.until<=c.from));
  if(invalid){find("");edit(invalid.key);say("Revisa el título, enlace, imagen o fechas de la tarjeta abierta.");return}
  wait(true);
  const result=await db.rpc("carousel_editor",{payload:cfg,expected:data.revision});
  wait(false);
  if(result.error){say(result.error.message.includes("stale")?"Hay cambios de otra sesión. Copia tus ajustes y recarga antes de guardar.":"No se pudo guardar. Revisa la conexión y vuelve a intentarlo.");return}
  set({...data,...result.data});change(result.data.config);showToast("Carrusel guardado");
 }
 return <section className="curate">
 <h2>Gestor de carrusel</h2>
 <p>Los cambios se aplican solo a la portada. Ocultar una tarjeta conserva su publicación.</p>
 <fieldset disabled={busy}>
 <div className="curateTools">
 <label>Modalidad<select value={cfg.mode} onChange={e=>update({mode:e.target.value})}>
 <option value="mixed">Mixta</option><option value="manual">Manual</option><option value="auto">Automática</option></select></label>
 <label>Tiempo por tarjeta · {cfg.seconds} s<input type="range" min="4" max="60" value={cfg.seconds} onChange={e=>update({seconds:+e.target.value})}/></label>
 <button onClick={add}>+ Nueva tarjeta</button>
 <button disabled={!dirty} onClick={save}>{busy?"Guardando…":"Guardar cambios"}</button>
 </div>
 <p>{{mixed:"Primero tu selección, luego las novedades. Al ordenar, la lista actual queda seleccionada.",manual:"Solo se muestran las tarjetas seleccionadas y visibles.",auto:"Se alternan novedades por sección. Las personalizadas se reservan para la modalidad mixta o manual."}[cfg.mode]}</p>
 {msg&&<p role="alert">{msg}</p>}
 <div className="curateGrid"><div>
 <label>Buscar en el catálogo<input type="search" value={query} onChange={e=>find(e.target.value)}/></label>
 <p>Vistas y clics acumulados con consentimiento. Horario de {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p>
 {rows.map((row,j)=>{
 const k=row.key,r=cfg.cards.find(c=>c.key===k)||{},rank=visible.findIndex(c=>c.key===k),counts=data.counts?.[k]||[0,0];
 if(query&&!(row.title+" "+row.type).toLowerCase().includes(query.toLowerCase()))return null;
 const field=(name,label,type="text")=><label>{label}<input type={type} maxLength={name==="title"?100:500} value={r[name]||""} onChange={e=>patch(k,{[name]:e.target.value})}/></label>;
 return <article className="paper" key={k} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();reorder(drag.current,k)}}>
 <small>{rank<0?"Fuera del carrusel":"Posición "+(rank+1)} · {row.type} · {counts[0]} vistas · {counts[1]} clics</small>
 <h3>{row.title||(custom(k)?"Nueva tarjeta":"Contenido no disponible")}</h3>
 <div className="curateActions">
 <span draggable onDragStart={e=>{drag.current=k;e.dataTransfer.setData("text/plain",k)}} onDragEnd={()=>drag.current=null} title="Arrastra para ordenar">⠿</span>
 <button aria-label="Subir" disabled={!j} onClick={()=>reorder(k,keys[j-1])}>↑</button>
 <button aria-label="Bajar" disabled={j===keys.length-1} onClick={()=>reorder(k,keys[j+1])}>↓</button>
 <button onClick={()=>patch(k,{hidden:!r.hidden})}>{r.hidden?"Mostrar":"Ocultar"}</button>
 <button disabled={cfg.mode==="auto"&&custom(k)} onClick={()=>update(cfg.pin===k?{pin:null}:{pin:k,cards:[{...r,key:k,selected:true,hidden:false},...cfg.cards.filter(c=>c.key!==k)]})}>{cfg.pin===k?"Desfijar":"Fijar"}</button>
 <button aria-expanded={editing===k} onClick={()=>edit(editing===k?"":k)}>Editar</button>
 </div>
 {cfg.mode!=="auto"&&<label><input type="checkbox" checked={!!r.selected} onChange={e=>patch(k,{selected:e.target.checked})}/> {cfg.mode==="manual"?"Incluir":"Dar prioridad"}</label>}
 {editing===k&&<div>
 {custom(k)&&<>{field("title","Título")}{field("href","Destino · /blog o https://…")}{field("text","Descripción breve")}</>}
 {field("image","Portada opcional · https://i.imgur.com/…jpg","url")}
 {!imgur(r.image)&&<p role="alert">Usa un enlace directo de Imgur.</p>}
 {["from","until"].map((f,m)=><label key={f}>{m?"Retirar el":"Mostrar desde"}<input type="datetime-local" value={local(r[f])} onChange={e=>patch(k,{[f]:iso(e.target.value)})}/></label>)}
 {custom(k)&&<button onClick={()=>{if(confirm("¿Quitar esta tarjeta personalizada al guardar?"))update({cards:cfg.cards.filter(c=>c.key!==k),pin:cfg.pin===k?null:cfg.pin})}}>Quitar tarjeta</button>}
 </div>}
 </article>
 })}
 </div><aside><h3>Vista previa · {visible.length} tarjetas</h3>
 <button onClick={()=>size(!mobile)}>{mobile?"Ver en computador":"Ver en móvil"}</button>
 <div className="vista simulation" data-mobile={mobile}><Spotlight key={visible.map(x=>x.key).join(",")} preview={cfg} items={data.items} events={data.events}/></div>
 {dirty&&<p role="status">Cambios sin guardar</p>}
 </aside></div>
 <button disabled={!dirty} onClick={save}>Guardar cambios</button>{msg&&<p role="alert">{msg}</p>}
 </fieldset></section>
}
