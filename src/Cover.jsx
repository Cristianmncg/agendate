import {analytics} from "./Privacy";
import {BookOpen,FolderOpen,Calculator,Users} from "lucide-react";
const shortcuts=[
 ["/blog","Blog",BookOpen],
 ["/recursos","Recursos",FolderOpen],
 ["/laboratorio","Laboratorio",Calculator],
 ["/comunidad","Comunidad",Users]
];
import React,{useEffect} from "react";
import {supabase} from "./lib/supabaseClient";
export default function Cover({profile,photo,brand}){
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
 <nav className="coverExplore" aria-label="Explorar contenidos">
 {shortcuts.map(([href,label,Icon])=><a key={href} href={href}><Icon size={18} strokeWidth={1.7} aria-hidden="true"/>{label}</a>)}
 </nav>
 <div className="lead"><div><div id="liveSpot" aria-live="polite"/><span className="eyebrow">{profile?.category||"Cristian Cortes"}</span>
 <h1>{profile?.title&&profile.title!=="Gestiona con Cristian"?profile.title:<>¿Qué decisiones<br/><em>generan más valor?</em></>}</h1>
 <p>{profile?.summary||"Ideas y herramientas para elegir qué empezar, qué mejorar y qué dejar de hacer."}</p>
 <div className="ctas"><a href="/punto-de-partida">Punto de partida ↗</a></div></div>
 <div className="photo"><span aria-hidden="true" className="gcOrbit"/><img src={photo} alt="Cristian" fetchPriority="high"/><a href={"https://www.instagram.com/"+instagram+"/"} target="_blank" rel="noopener noreferrer">@{instagram} ↗</a></div></div>
 </div>
}
