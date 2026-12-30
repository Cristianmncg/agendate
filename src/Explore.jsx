import {calculators} from "./calculators.mjs";
import React,{useState,useRef,useEffect} from "react";
import {Search,X,ArrowUpRight} from "lucide-react";
import {supabase as db} from "./lib/supabaseClient";
export const paths={observatory:"observatorio",tickets:"recuperar-boleto",lab:"laboratorio",book:"agenda",form:"invitaciones",start:"punto-de-partida",events:"eventos",archive:"historico",blog:"blog",projects:"proyectos",resources:"recursos",courses:"aula",community:"comunidad",reviews:"opiniones",career:"trayectoria"};
const names={observatory:"Observatorio del valor",tickets:"Recuperar mi boleto",lab:"Calculadoras del laboratorio de valor",book:"Reservar reunión",form:"Responder invitación",start:"Preparar entrevista",events:"Eventos",archive:"Histórico",blog:"Blog",projects:"Proyectos",resources:"Recursos",courses:"Aula virtual",community:"Comunidad",reviews:"Opiniones",career:"Trayectoria"};
const types={milestone:"career",post:"blog",project:"projects",resource:"resources",course:"courses",quote:"reviews"};
export const normalize=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
export function address(view,id){
 const base=paths[view]?"/"+paths[view]:"/?view="+encodeURIComponent(view);
 return !id?base:base+"?"+(view==="events"?"event":view==="form"?"topic":view==="book"?"slot":"item")+"="+encodeURIComponent(id)
}
export function Skeleton(){return <div className="loadingLines" role="status" aria-label="Cargando contenido"><i/><i/><i/></div>}
export function Missing(){return <section className="studio"><small>404 / Gestiona con Cristian</small><h1>Esta página ya no está aquí</h1><p>Busca el tema en el menú o consulta las novedades de la portada.</p><a className="pill" href="/">Volver al inicio →</a></section>}
export function Finder({groups=[]}){
 const dialog=useRef(),input=useRef(),[q,set]=useState(""),[rows,load]=useState([]),[state,mark]=useState("");
 async function open(){
 if(dialog.current.open)return;
 dialog.current.showModal();input.current.focus();mark("loading");
 const [items,events]=await Promise.all([db.from("portfolio").select("id,kind,title,summary").lte("published_at",new Date().toISOString()).order("published_at",{ascending:false}),db.from("events").select("id,title,event_date,in_history,status").in("status",["open","closed"]).order("event_date",{ascending:false})]);
 load([...(items.data||[]).filter(x=>types[x.kind]).map(x=>[x.title,address(types[x.kind],x.id),names[types[x.kind]],x.summary]),...(events.data||[]).filter(e=>e.in_history||e.event_date>=new Date().toLocaleDateString("sv-SE",{timeZone:"America/Bogota"})).map(e=>[e.title,address("events",e.id),"Evento",e.event_date])]);
 mark(items.error||events.error?"Faltan resultados. Intenta abrir la búsqueda de nuevo.":"")
 }
 useEffect(()=>{const key=e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();open()}};document.addEventListener("keydown",key);return()=>document.removeEventListener("keydown",key)},[]);
 const links=[...groups.flatMap(([title,,map])=>Object.entries(map).map(([id,label])=>[label,"/?view="+id,"Gestión · "+title])),...Object.entries(names).map(([v,label])=>[label,address(v),"Sección"]),...calculators.map(c=>[c.title,c.path,"Calculadora",c.label+" "+c.description]),...rows];
 const list=links.filter(([title,,kind,summary])=>normalize([title,kind,summary].join(" ")).includes(normalize(q.trim())));
 return <><button aria-label="Buscar en el sitio" title="Buscar · Ctrl K" onClick={open}><Search size={18}/></button>
 <dialog ref={dialog} className="finder" aria-label="Buscar en Gestiona con Cristian" onClose={()=>set("")}>
 <div><Search/><input type="search" ref={input} value={q} aria-label="Buscar contenido" placeholder="Buscar eventos, artículos, recursos…" onChange={e=>set(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&list.length)location.assign(list[0][1])}}/><button aria-label="Cerrar" onClick={()=>dialog.current.close()}><X/></button></div>
 <section>{state==="loading"?<Skeleton/>:state&&<p role="alert">{state}</p>}
 {!list.length&&state!=="loading"&&<p>Sin coincidencias. Prueba con una palabra más corta.</p>}
 {list.map(([title,href,kind])=><a key={href} href={href}><span><small>{kind}</small>{title}</span><ArrowUpRight size={16}/></a>)}</section></dialog></>
}