import {analytics} from "./Privacy";
import {ArrowUpRight,CalendarDays,Layers,ArrowRight,Compass,Calculator,BookOpen,Users,FolderOpen} from "lucide-react";
import Spotlight from "./Spotlight";
import Challenge from "./Challenge";
import "./vista.css";
const links=[["laboratorio","Calculadoras",Calculator],["eventos","Eventos",CalendarDays],["proyectos","Proyectos",Layers],["blog","Blog",BookOpen],["recursos","Recursos",FolderOpen],["comunidad","Comunidad",Users]];
import React,{useEffect} from "react";
import {supabase} from "./lib/supabaseClient";
export default function Cover({profile,photo,brand,items=[],events=[]}){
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
 const [kind,choose]=React.useState("");
 return <section className="vista">
 <div className="vistaIntro">
 <div id="liveSpot" aria-live="polite"/>
 <a className="vistaBy" href="/trayectoria"><img src={photo} alt=""/>{profile?.category||"Cristian Cortes"} <ArrowUpRight size={15}/></a>
 <h1>{profile?.title&&profile.title!=="Gestiona con Cristian"?profile.title:<>¿Qué decisiones<br/><em>generan más valor?</em></>}</h1>
 <p>{profile?.summary||"Te ayudo a decidir qué empezar, qué mejorar y qué dejar de hacer en tu negocio o proyecto."}</p>
 <a className="vistaSocial" href={"https://www.instagram.com/"+instagram+"/"} target="_blank" rel="noopener noreferrer">@{instagram} ↗</a>
 </div>
 <div className="vistaStart">
 <div><Compass aria-hidden="true"/><span><small>Punto de partida</small><label htmlFor="vistaKind">¿Qué quieres trabajar?</label></span></div>
 <Challenge kind={kind} choose={choose}/>
 <a href={"/punto-de-partida"+(kind?"?reto="+kind+"&desde=home#paso-2":"")}>{kind?"Continuar":"Contar mi caso"} <ArrowRight size={18}/></a>
 </div>
 <Spotlight events={events} items={items}/>
 <nav className="vistaRail" aria-label="Explorar contenidos">{links.map(([path,title,Icon])=><a key={path} href={"/"+path}><Icon size={18}/>{title}</a>)}</nav>
 </section>
}
