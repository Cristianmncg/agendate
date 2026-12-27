import {Features} from "./Gallery";
import {analytics} from "./Privacy";
import {FolderOpen,CalendarDays,BookOpen,GraduationCap,MessagesSquare} from "lucide-react";
import React,{useEffect} from "react";
import {supabase} from "./lib/supabaseClient";
export default function Cover({items,profile,photo,brand}){
 useEffect(()=>{
 try{
 if(!analytics())return;
 const month=new Date().toISOString().slice(0,7);
 if(localStorage.getItem("gc-month")!==month){
 localStorage.setItem("gc-month",month);
 supabase.rpc("count_browser").then(({error})=>{if(error)localStorage.removeItem("gc-month")})
 }
 }catch{}
 },[]);
 const instagram=brand.instagram||"gestionaconcristian";
 return <div className="gcCover">
 <div className="lead"><div><div id="liveSpot" aria-live="polite"/><span className="eyebrow">{profile?.category||"Cristian Cortés"}</span>
 <h1>{profile?.title&&profile.title!=="Gestiona con Cristian"?profile.title:<>Valor, estrategia<br/><em>y mercadeo.</em></>}</h1>
 <p>{profile?.summary||"¿Tienes una idea y no sabes por dónde empezar? ¿Tu negocio trabaja cada vez más y consigue cada vez menos? Aquí aprenderás a identificar dónde se crea el valor, dónde se pierde y cómo aprovecharlo."}</p>
 <div className="ctas"><a href="/laboratorio?ruta=idea">Tengo una idea ↗</a><a href="/laboratorio?ruta=negocio">Ya tengo un negocio →</a></div><a className="gcStartLink" href="/punto-de-partida">Preparar mi entrevista · Punto de partida ↗</a></div>
 <div className="photo"><span aria-hidden="true" className="gcOrbit"/><img src={photo} alt="Cristian" fetchPriority="high"/><a href={"https://www.instagram.com/"+instagram+"/"} target="_blank" rel="noopener noreferrer">@{instagram} ↗</a></div></div>
 <Features items={items}/>
 <nav className="ribbon" aria-label="Accesos rápidos">
  {[
   ["/laboratorio","Laboratorio",FolderOpen],
   ["/eventos","Eventos",CalendarDays],
   ["/blog","Blog",BookOpen],
   ["/aula","Aula",GraduationCap],
   ["/comunidad","Comunidad",MessagesSquare]
  ].map(([path,title,Icon])=><a key={path} href={path}><Icon aria-hidden="true" size={22} strokeWidth={1.8}/>{title}</a>)}
 </nav>
 </div>
}
