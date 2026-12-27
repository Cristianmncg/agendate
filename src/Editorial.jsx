import React,{useEffect,useRef} from "react";
import {CalendarDays,CalendarPlus,BookOpen,Users,ShieldCheck,Compass,ArrowUpRight,Ticket,Bookmark,GraduationCap,FileText} from "lucide-react";
export function Desk({role}){
 const all=["owner","viewer"].includes(role);
 const actions=[
 ["agenda","Reservas","slots",CalendarDays],["agenda","Abrir horario","slots&new=1",CalendarPlus,true],
 ["events","Programación","manage-events",Ticket],["events","Control de ingreso","checkin",Users,true],
 ["blog","Publicaciones","articles",BookOpen],["blog","Nuevo artículo","articles&new=1",FileText,true],
 ["owner","Privacidad y bajas","rights",ShieldCheck],["owner","Directorio","contacts",Users]];
 return <section className="gcDesk"><h2>Accesos rápidos</h2><div>{actions.filter(([team,,,,edit])=>(team==="owner"?role==="owner":all||role.startsWith(team))&&(!edit||!role.endsWith("viewer"))).map(([,name,url,Icon])=><a href={"/?view="+url} key={url}><Icon size={19}/>{name}<ArrowUpRight size={14}/></a>)}</div></section>
}
export function Progress(){
 const bar=useRef(null);
 useEffect(()=>{
 const el=bar.current;
 function draw(){const rect=el.closest("article").getBoundingClientRect();el.style.transform="scaleX("+Math.max(0,Math.min(1,(innerHeight-rect.top)/rect.height))+")"}
 draw();window.addEventListener("scroll",draw,{passive:true});window.addEventListener("resize",draw);
 return()=>{window.removeEventListener("scroll",draw);window.removeEventListener("resize",draw)}
 },[]);
 return <div className="gcRead" ref={bar} aria-hidden="true"/>
}
export function CourseCard({item,progress}){
 const total=(item.body||"").split(/\r?\n---\r?\n/).length;
 const done=Math.min(total,progress.filter(p=>p.item===item.id).length);
 return <div className="gcCourse"><GraduationCap size={28}/><span>{done===total?"Completado":done?done+" de "+total+" lecciones":"Empezar curso"}</span><progress max={total} value={done}/></div>
}
export function EventStamp({value}){
 const d=new Date(value+"T12:00:00");
 if(isNaN(d))return null;
 return <div className="gcStamp"><b>{d.getDate()}</b><span>{d.toLocaleString("es-CO",{month:"long",year:"numeric"})}</span><Ticket size={21}/></div>
}
export function EmptyCourses(){
 return <div className="gcAlternatives"><a href="/laboratorio?ruta=idea"><Compass/> Practica con tu idea <ArrowUpRight/></a><a href="/laboratorio?ruta=negocio"><GraduationCap/> Reto de siete días <ArrowUpRight/></a><a href="/recursos"><Bookmark/> Biblioteca de recursos <ArrowUpRight/></a></div>
}