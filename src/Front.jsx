import React from "react";
import {ArrowUpRight,ArrowRight,BookOpen,Layers,MessagesSquare,CalendarDays,Compass} from "lucide-react";
import {address} from "./Explore";
const lanes=[
 ["post","Artículos","blog","Leer el blog",BookOpen,"¿Qué tema te gustaría leer?","Proponer un tema","community"],
 ["project","Proyectos","projects","Todos los proyectos",Layers,"Conoce mi experiencia y mi forma de trabajar.","Ver trayectoria","career"],
 ["quote","Opiniones","reviews","Más opiniones",MessagesSquare,"¿Ya trabajamos juntos? Cuéntame tu experiencia.","Abrir la conversación","community"]
];
export function Front({items}){
 return <div className="front">
 <section className="launch">
 <div><small><Compass size={18}/> Punto de partida</small>
 <h2>¿Por dónde <em>empiezo?</em></h2>
 <p>Cuéntame qué quieres resolver. Te haré preguntas según tu caso y podrás descargar una hoja de ruta para nuestra conversación.</p>
 <div><a href="/punto-de-partida">Empezar mi diagnóstico <ArrowRight size={19}/></a><a href="/agenda"><CalendarDays size={17}/> Reservar una reunión</a></div></div>
 <svg viewBox="0 0 400 270" fill="none" aria-hidden="true"><defs><pattern id="points" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.3" fill="#1b1917" opacity=".3"/></pattern></defs>
 <rect width="400" height="270" fill="url(#points)"/>
 <g stroke="#181815" strokeWidth="3"><path d="M0 238H112a41 41 0 0 0 0-82H87a43 43 0 0 1 0-86h78a42 42 0 0 1 42 42v65a40 40 0 0 0 80 0V63" strokeWidth="8"/>
 <circle cx="40" cy="238" r="15" fill="#fff6df"/><circle cx="153" cy="70" r="13" fill="#fff6df"/>
 <path d="M287 109V22l77 24-77 23" fill="#fff6df" strokeWidth="5"/>
 <circle cx="247" cy="217" r="13" fill="#181815"/><path d="M330 153h42m-21-21v42m-15-36 30 30m0-30-30 30" strokeWidth="4"/></g></svg></section>
 <div className="frontTitle"><h2>Explora <em>mi trabajo</em></h2><a href="/trayectoria">Mi trayectoria <ArrowUpRight size={17}/></a></div>
 <div className="lanes">{lanes.map(([kind,title,view,more,Icon,empty,action,go])=>{
 const rows=items?.filter(x=>x.kind===kind).slice(0,3)||[];
 return <section key={kind}><h3><Icon size={21}/>{title}</h3>
 {!items?<p>Cargando…</p>:!rows.length?<div className="prompt"><p>{empty}</p><a href={address(go)}>{action} <ArrowUpRight size={16}/></a></div>:rows.map((x,i)=><a className="peek" key={x.id} href={address(view,x.id)}>
 {!i&&/^https:\/\//i.test(x.cover)&&<img loading="lazy" src={x.cover} alt=""/>}
 {kind==="quote"?<><blockquote>“{x.summary}”</blockquote><strong>{x.title}</strong></>:<>{x.category&&<small>{x.category}</small>}<strong>{x.title}</strong>{!i&&<p>{x.summary}</p>}</>}
 </a>)}<a className="more" href={address(view)}>{more} <ArrowRight size={16}/></a></section>
 })}</div></div>
}
