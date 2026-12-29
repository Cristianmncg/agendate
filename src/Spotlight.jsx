import React,{useEffect,useState,useRef} from "react";
import {Maximize2,X,ChevronLeft,ChevronRight,Pause,Play} from "lucide-react";
import {entry} from "./Gallery";
function Countdown({start}){
 const [now,set]=useState(Date.now);
 useEffect(()=>{const id=setInterval(()=>set(Date.now()),1000);return ()=>clearInterval(id)},[]);
 const s=Math.ceil((start-now)/1000);
 return s>0?"En "+(s>=86400?Math.floor(s/86400)+" d ":"")+[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,"0")).join(":"):"En curso";
}
import {analytics} from "./Privacy";
import {supabase as db} from "./lib/supabaseClient";
import {arrange} from "./carousel.mjs";
export function catalog(events,items){
 const groups=[events,...["post","resource","project","course","milestone","quote"].map(k=>items.filter(x=>x.kind===k))];
 const slides=Array.from({length:Math.max(...groups.map(g=>g.length))},(_,i)=>groups.map(g=>g[i]).filter(Boolean)).flat()
 .map(x=>({...entry(x),key:(x.event_date?"event":x.kind)+":"+x.id,badge:x.badge,start:x.starts}));
 slides.splice(Math.min(5,slides.length),0,
 {key:"lab",title:"¿Qué precio cubre tus costos?",type:"Laboratorio",href:"/laboratorio",text:"Simula precios, costos y rentabilidad antes de tomar una decisión."},
 {key:"community",title:"Comparte una pregunta con la comunidad",type:"Comunidad",href:"/comunidad",image:"/valor-2.jpg"});
 return slides;
}
export default function Spotlight({events,items,preview}){
 const [config,load]=useState(null);
 useEffect(()=>{
  if(preview)return;
  let live=true;
  async function refresh(){
   if(document.hidden)return;
   const {data}=await db.rpc("carousel_live");
   if(live)load(data||false);
  }
  refresh();
  const timer=setInterval(refresh,60000);
  document.addEventListener("visibilitychange",refresh);
  return ()=>{live=false;clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 },[preview]);
 const settings=preview||config;
 if(settings===false)return null;
 if(!settings)return <div className="spot" role="status">Cargando destacados…</div>;
 const slides=arrange(catalog(events,items),settings);
 if(!slides.length)return preview?<p>Sin tarjetas visibles en este momento.</p>:null;
 return <Deck key={slides.map(x=>x.key).join(",")} slides={slides} seconds={settings.seconds} preview={!!preview}/>;
}
function Deck({slides,seconds,preview}){
 const [index,set]=useState(0),[paused,pause]=useState(()=>!!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
 const [hidden,hide]=useState(false),[expanded,expand]=useState(null),[drag,offset]=useState(0);
 const dialog=useRef(null),pointer=useRef(null);
 useEffect(()=>{
  const sync=()=>hide(document.hidden);
  document.addEventListener("visibilitychange",sync);
  return ()=>document.removeEventListener("visibilitychange",sync);
 },[]);
 const n=slides.length,i=index%n,slide=slides[i];
 const root=useRef(null);
 function hit(clicked){
  if(!preview&&analytics())db.rpc("carousel_hit",{k:slide.key,clicked}).then(()=>{});
 }
 useEffect(()=>{
  if(preview||hidden||!analytics()||typeof IntersectionObserver==="undefined")return;
  let timer;
  const observer=new IntersectionObserver(([e])=>{
   clearTimeout(timer);
   if(e.intersectionRatio>=.5)timer=setTimeout(()=>{hit(false);observer.disconnect()},1000);
  },{threshold:.5});
  observer.observe(root.current);
  return ()=>{clearTimeout(timer);observer.disconnect()};
 },[slide.key,hidden,preview]);
 function move(delta){set((i+delta+n)%n)}
 function open(){expand(slide);dialog.current.showModal()}
 function down(e){
  if(!e.isPrimary||e.button!==0)return;
  pointer.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId);
 }
 function track(e){
  if(pointer.current!==null)offset(Math.max(-60,Math.min(60,(e.clientX-pointer.current)*.5)));
 }
 function up(e){
  if(pointer.current===null)return;
  const dx=e.clientX-pointer.current,r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width;
  pointer.current=null;offset(0);
  if(Math.abs(dx)>38)move(dx<0?1:-1);
  else if(Math.abs(dx)<8){if(x<.2||x>.8)move(x<.2?-1:1);else open()}
 }
 const steps=n>=5?[-2,-1,0,1,2]:n>=3?[-1,0,1]:[0];
 return <aside ref={root} className="spot" aria-label="Destacados" aria-roledescription="carrusel"
 data-stop={!!(paused||hidden||expanded||drag)}
 onKeyDown={e=>{
  if(!expanded&&["ArrowLeft","ArrowRight"].includes(e.key)){
   e.preventDefault();pause(true);move(e.key==="ArrowLeft"?-1:1);
  }
 }}>
 <div className="aura" key={slide.href}><Art slide={slide}/></div>
 <div className="fan" style={{transform:"translateX("+drag+"px)"}} data-drag={!!drag}
 onPointerDown={down} onPointerMove={track} onPointerUp={up} onPointerCancel={()=>{pointer.current=null;offset(0)}} aria-hidden="true">
 {steps.map(d=>{
  const item=slides[(i+d+n)%n];
  return <div className="pane" key={item.key} data-pos={d}>
  <Art slide={item}/>
  <div className="paneCopy"><span>{item.badge||item.type}</span><strong>{item.title}</strong>
  {d===0&&item.start?<em><Countdown start={item.start}/></em>:item.kind==="event"&&<em>{item.subtitle}</em>}</div>
  </div>
 })}
 </div>
 <button type="button" className="zoomCard" onClick={open} aria-label={"Ampliar "+slide.title}><Maximize2 size={16}/></button>
 <div className="dock">
 <button type="button" aria-label="Anterior" onClick={()=>move(-1)}><ChevronLeft/></button>
 <a onClick={()=>hit(true)} href={slide.href} aria-label={"Abrir "+slide.title}>{i+1} / {n} · Abrir ↗</a>
 <button type="button" aria-label={paused?"Reanudar":"Pausar"} onClick={()=>pause(!paused)}>{paused?<Play/>:<Pause/>}</button>
 <button type="button" aria-label="Siguiente" onClick={()=>move(1)}><ChevronRight/></button>
 </div>
 <div className="ticks" aria-hidden="true">{slides.map((x,j)=><i key={x.key}>{j===i&&<b style={{animationDuration:seconds+"s"}} onAnimationEnd={()=>move(1)}/>}</i>)}</div>
 <span className="spoken" aria-live={paused?"polite":"off"}>{i+1} de {n}. {slide.type}. {slide.title}</span>
 <dialog className="spotDetail" ref={dialog} aria-labelledby="spotTitle" onClose={()=>expand(null)}>
 {expanded&&<><Art slide={expanded}/><div><small>{expanded.badge||expanded.type} {expanded.subtitle!==expanded.type&&expanded.subtitle}</small>
 <h2 id="spotTitle">{expanded.title}</h2>
 {expanded.text&&<p>{String(expanded.text).slice(0,320)}{expanded.text.length>320?"…":""}</p>}
 <a onClick={()=>hit(true)} href={expanded.href}>Ver contenido ↗</a></div></>}
 <button type="button" aria-label="Cerrar" onClick={()=>dialog.current.close()}><X/></button>
 </dialog></aside>
}
function Art({slide}){
 return <img className="scene" src={slide.image||"/studio.jpg"} alt="" draggable={false} referrerPolicy="no-referrer" onError={e=>{if(e.currentTarget.getAttribute("src")!=="/studio.jpg")e.currentTarget.src="/studio.jpg"}}/>;
}
