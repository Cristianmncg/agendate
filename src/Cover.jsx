import React,{useState,useEffect} from "react";
import {supabase} from "./lib/supabaseClient";
const groups={
 Conectar:[["Punto de partida","Cuéntame en qué punto está tu idea, proceso o proyecto. Prepararemos una guía para nuestra conversación.","Preparar mi entrevista","start"],["Agenda","Elige un horario para hablar conmigo o coordina la disponibilidad de un grupo.","Ver horarios","book","Coordinar en grupo","form"],["Eventos","Consulta los próximos encuentros y revisa los anteriores.","Ver eventos","events","Histórico","archive"],["Comunidad","Lee las conversaciones y comparte tu pregunta.","Participar","community"]],
 Aprender:[["Recursos","Encuentra materiales para tu proyecto.","Ver archivos","resources"],["Blog","Lee los últimos artículos.","Leer el blog","blog"],["Aula","Avanza a tu ritmo, lección por lección.","Ver cursos","courses"]],
 Conocer:[["Proyectos","Descubre en qué estoy trabajando.","Explorar","projects"],["Opiniones","Conoce las experiencias de mis clientes.","Leer opiniones","reviews"],["Mi espacio","Tus reservas, boletos y certificados.","Entrar","member"]]
};
export default function Cover({profile,photo,brand}){
 const [group,select]=useState("Conectar"),[active,show]=useState(0);
 useEffect(()=>{
 try{
 const month=new Date().toISOString().slice(0,7);
 if(localStorage.getItem("gc-month")!==month){
 localStorage.setItem("gc-month",month);
 supabase.rpc("count_browser").then(({error})=>{if(error)localStorage.removeItem("gc-month")})
 }
 }catch{}
 },[]);
 const instagram=brand.instagram||"gestionaconcristian";
 return <div className="gcCover">
 <div className="lead"><div><span className="eyebrow">Hola, soy Cristian</span>
 <h1>{profile?.title&&profile.title!=="Gestiona con Cristian"?profile.title:<>Gestiona<br/><em>con Cristian.</em></>}</h1>
 <p>{profile?.summary||"Un espacio para organizar tus ideas, aprender con otros y poner en marcha tus proyectos."}</p>
 <div className="ctas"><a href="?view=start">Preparar mi entrevista ↗</a><a href="?view=book">Agendar reunión →</a></div></div>
 <div className="photo"><img src={photo} alt="Cristian" fetchPriority="high"/><a href={"https://www.instagram.com/"+instagram+"/"} target="_blank" rel="noopener noreferrer">@{instagram} ↗</a></div></div>
 <div className="ribbon">{[["resources","Recursos"],["events","Eventos"],["blog","Blog"],["courses","Aula"],["community","Comunidad"]].map(([k,t])=><a key={k} href={"?view="+k}>{t}</a>)}</div>
 <div className="index"><div><span className="eyebrow">Explora a tu ritmo</span><h2>¿Qué quieres<br/>hacer hoy?</h2><div className="filters">{Object.keys(groups).map(k=><button key={k} aria-pressed={group===k} onClick={()=>{select(k);show(0)}}>{k}</button>)}</div></div>
 <div>{groups[group].map(([title,p,t,url,t2,u2],i)=><div className="entry" key={title}><button aria-expanded={active===i} onClick={()=>show(active===i?-1:i)}><span>0{i+1}</span>{title}<b>{active===i?"−":"+"}</b></button>
 {active===i&&<div><p>{p}</p><a href={"?view="+url}>{t} ↗</a>{u2&&<a href={"?view="+u2}>{t2} ↗</a>}</div>}</div>)}</div></div>
 </div>
}
