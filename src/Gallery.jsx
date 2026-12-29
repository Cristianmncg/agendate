import {credits} from "../supabase/functions/_shared/credit.mjs";
import React,{useRef,useState} from "react";
import {Pause,Play,ArrowLeft,ArrowRight,ArrowUpRight,CalendarDays,Compass,Layers,GraduationCap} from "lucide-react";
const picture=x=>/^https:\/\//i.test(x||"")?x:null;

export const GalleryTheme=React.createContext({});
export const HomeEvents=React.createContext(null);
const sections={event:["Eventos","eventos"],project:["Proyectos","proyectos"],milestone:["Trayectoria","trayectoria"],post:["Blog","blog"],resource:["Recursos","recursos"],course:["Aula","aula"],quote:["Opiniones","opiniones"],guide:["Herramientas y comunidad",""]};
const kindOf=x=>x.event_date?"event":x.kind;
export const entry=x=>{
 const kind=kindOf(x),event=kind==="event";
 const [type,path]=sections[kind]||["Explorar",""];
 const href=kind==="guide"?"/"+x.id:"/"+path+(event?"?event=":"?item=")+encodeURIComponent(x.id);
 return {title:x.title||type,subtitle:event?new Date(x.event_date+"T12:00:00").toLocaleDateString("es-CO",{dateStyle:"long"}):x.category||type,
 text:event?[...credits(x.fields_config),x.location||x.description].filter(Boolean).join(" · "):x.summary||x.body,image:kind==="guide"?x.cover:picture(event?x.media_type!=="video"&&x.media_url:x.cover),href,type,kind};
};
const guides=[
 ["laboratorio","Laboratorio de valor","Simula precios, costos y rentabilidad antes de tomar una decisión."],
 ["punto-de-partida","Punto de partida","Organiza tu caso y prepara una conversación con Cristian."],
 ["comunidad","Comunidad","Comparte una pregunta y conversa con otras personas."],
 ["agenda","Agenda","Busca un horario y solicita una reunión."]
].map(([id,title,summary],i)=>({kind:"guide",id,title,summary,cover:"/valor-"+(i+1)+".jpg"}));
export function Ecosystem({items=[],events=[]}){
 const [filter,select]=useState("");
 const groups=Object.entries(sections).map(([key,[name]])=>({key,name,rows:key==="event"?events:key==="guide"?guides:items.filter(i=>i.kind===key)})).filter(g=>g.rows.length);
 if(!groups.length)return null;
 const active=groups.find(g=>g.key===filter);
 const rows=active?.rows||[0,1,2,3].flatMap(idx=>groups.map(g=>g.rows[idx]).filter(Boolean)).slice(0,9);
 return <section className="gcEco"><div className="gcExploreTitle"><h2>Para <em>explorar</em></h2>
 <select aria-label="Filtrar contenidos" value={active?.key||""} onChange={e=>select(e.target.value)}><option value="">Todas las secciones</option>{groups.map(g=><option key={g.key} value={g.key}>{g.name}</option>)}</select></div>
 <Gallery key={active?.key||"all"} items={rows} label={active?.name||"Explorar"}/></section>
}
export function Gallery({items,label,preview=false}){
 const [index,set]=useState(0),start=useRef(null);
 const theme=React.useContext(GalleryTheme);
 const n=items.length;
 const root=useRef(null);
 const [paused,pause]=useState(()=>preview||!!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
 const [hover,hold]=useState(false),[visibleNow,show]=useState(false);
 React.useEffect(()=>{
  if(!n)return;
  const node=root.current;
  let inside=false;
  function sync(){show(inside&&!document.hidden)}
  const observer=new IntersectionObserver(([e])=>{inside=e.intersectionRatio>=.3;sync()},{threshold:[0,.3]});
  observer.observe(node);document.addEventListener("visibilitychange",sync);
  return()=>{observer.disconnect();document.removeEventListener("visibilitychange",sync)};
 },[!!n]);
 const playing=n>1&&visibleNow&&!paused&&!hover;
 React.useEffect(()=>{
  if(!playing)return;
  const id=setTimeout(()=>set(i=>(i+1)%n),7000);
  return()=>clearTimeout(id);
 },[playing,index,n]);
 if(!n)return null;
 const pos=index%n;
 const move=delta=>{pause(true);set((pos+delta+n)%n)};
 const featured=entry(items[pos]);
 const visible=Array.from({length:Math.min(5,n)},(_,i)=>i-Math.floor((Math.min(5,n)-1)/2));
 return <section ref={root} onPointerEnter={e=>{if(e.pointerType==="mouse")hold(true)}} onPointerLeave={()=>hold(false)} onFocus={e=>{if(e.target.matches(":focus-visible")&&!e.target.closest(".gcPlay"))pause(true)}} className="gcGallery3" aria-label={label} aria-roledescription="carrusel" tabIndex={0}
 onKeyDown={e=>{if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();move(e.key==="ArrowLeft"?-1:1)}}}
 onTouchStart={e=>start.current=e.touches[0]} onTouchEnd={e=>{const a=start.current,b=e.changedTouches[0];if(a&&Math.abs(b.clientX-a.clientX)>Math.max(45,Math.abs(b.clientY-a.clientY)))move(b.clientX<a.clientX?1:-1);start.current=null}}>
 <img className="gcBlur" alt="" loading="lazy" referrerPolicy="no-referrer" key={theme[featured.kind+"_background"]||"default"} src={theme[featured.kind+"_background"]||"/studio.jpg"} onError={e=>{if(e.currentTarget.getAttribute("src")!=="/studio.jpg")e.currentTarget.src="/studio.jpg"}}/>
 <div className="gcStack">{visible.map(offset=>{
 const i=(pos+offset+n)%n,x=entry(items[i]);
 const Tag=preview?"button":"a";
 const Icon=x.kind==="event"?CalendarDays:x.kind==="project"?Layers:GraduationCap;
 return <Tag key={x.kind+":"+items[i].id} data-side={Math.sign(offset)} className="gcFloat" style={{"--off":offset,"--abs":Math.abs(offset),"--tilt":(Math.sign(offset)*34)+"deg",zIndex:4-Math.abs(offset)}} {...(offset?{role:"button",tabIndex:0,onKeyDown:e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();move(offset)}},onClick:()=>move(offset),"aria-label":"Mostrar "+x.title}:preview?{type:"button",tabIndex:-1}:{href:x.href})}>
 {x.image?<img src={x.image} alt=""/>:<div className="gcMonogram"><Icon size={84} strokeWidth={1}/></div>}
 <span className="gcKind"><Icon size={15}/>{x.type}</span>
 <div>{x.subtitle!==x.type&&<small>{x.subtitle}</small>}{!offset&&n>1&&<b className="gcCount">{pos+1} / {n}</b>}<strong>{x.title}</strong>{!offset&&<><p>{x.text}</p>{!preview&&<span>Ver detalles <ArrowUpRight size={17}/></span>}</>}</div>
 </Tag>
 })}</div>
 {n>1&&<div className="gcPager"><button aria-label="Anterior" onClick={()=>move(-1)}><ArrowLeft size={18}/></button><button className="gcPlay" aria-label={paused?"Reproducir carrusel":"Pausar carrusel"} onClick={()=>{pause(!paused);hold(false)}}>{paused?<Play size={16}/>:<Pause size={16}/>}</button><span aria-live={playing?"off":"polite"}>{pos+1} / {n}</span><button aria-label="Siguiente" onClick={()=>move(1)}><ArrowRight size={18}/></button></div>}
 {n>1&&n<=12&&<div className="gcDots" aria-hidden="true">{items.map((_,i)=><i key={i} data-active={pos===i}/>)}</div>}
 </section>
}
export function Graph({rows,field,title}){
 const points=rows.slice().sort((a,b)=>a.month.localeCompare(b.month)).filter(r=>r[field]!=null);
 if(!points.length)return null;
 const max=Math.max(...points.map(r=>+r[field]),1);
 const xy=points.map((r,i)=>[25+i*350/Math.max(points.length-1,1),108-80*r[field]/max]);
 return <svg className="gcGraph" role="img" aria-label={title+" · "+points.map(r=>r.month.slice(0,7)+" "+r[field]).join(", ")} viewBox="0 0 400 140">
 {[28,68,108].map(y=><path key={y} stroke="currentColor" opacity=".14" d={"M12 "+y+"h376"}/>)}
 <polyline points={xy.map(p=>p.join(",")).join(" ")} stroke="#ff973e" strokeWidth="3" fill="none" strokeLinejoin="round"/>
 {points.map((r,i)=><g key={r.month} transform={"translate("+xy[i].join(" ")+")"}><circle r="4" fill="#ff973e"/><text y="-10" textAnchor="middle" fill="currentColor" fontSize="11">{r[field]}</text><text y={130-xy[i][1]} textAnchor="middle" fill="currentColor" fontSize="11">{r.month.slice(0,7)}</text></g>)}</svg>
}
export function validPhoto(value){
 if(!value?.trim())return true;
 try{
 const u=new URL(value);
 return u.protocol==="https:"&&(!/(^|\.)imgur\.com$/i.test(u.hostname)||(u.hostname==="i.imgur.com"&&/^\/[a-z0-9]+\.(jpe?g|png|webp|gif|avif)$/i.test(u.pathname)));
 }catch{return false}
}
export function PhotoPreview({value}){
 const [failed,setFailed]=useState(null);
 return <div style={{marginBlock:10}}><small>Pega el enlace directo de Imgur (https://i.imgur.com/…jpg). Solo se guarda la URL.</small>
 {value?.trim()&&(!validPhoto(value)||failed===value?<p role="alert">No se pudo mostrar la foto. Copia la dirección de la imagen, no la del álbum.</p>:<img key={value} referrerPolicy="no-referrer" alt="Vista previa de portada" src={value.trim()} onError={()=>setFailed(value)} style={{display:"block",maxWidth:"100%",height:145,borderRadius:16,marginTop:8}}/>)}</div>
}
