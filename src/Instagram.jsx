import React,{useState,useEffect,useRef} from "react";
import {Instagram as Icon,Play,Layers,ArrowLeft,ArrowRight,ArrowUpRight} from "lucide-react";
import {supabase as db} from "./lib/supabaseClient";
import {analytics} from "./Privacy";
import {profileURL,cleanPost,poster,socialLink} from "./social.mjs";

import "./social.css";

export function Card({p,preview=false}){
 const [broken,fail]=useState(false);
 const src=poster(p.cover);
 const video=p.kind==="VIDEO"||p.link.includes("/reel/");
 const Badge=video?Play:p.kind==="CAROUSEL_ALBUM"?Layers:Icon;
 const label=video?"Reel":p.kind==="CAROUSEL_ALBUM"?"Carrusel":"Publicación";
 function count(internal){if(!preview&&analytics())db.rpc("ig_click",{target:p.link,internal}).then(()=>{})}
 return <article className="igCard">
 <a href={cleanPost(p.link)||profileURL} target="_blank" rel="noopener noreferrer" onClick={()=>count(false)}>
 {src&&!broken&&<img loading="lazy" referrerPolicy="no-referrer" src={src} onError={()=>fail(true)} alt=""/>}
 <span><Badge aria-hidden="true" size={15}/>{label}</span>
 <strong>{p.title||"Ver en Instagram"}</strong></a>
 {socialLink(p.related)&&<a href={p.related} onClick={()=>count(true)}>{p.related.startsWith("/laboratorio")?"Probar calculadora":p.related.startsWith("/eventos")?"Ver evento":p.related.startsWith("/blog")?"Leer artículo":"Explorar en la web"} <ArrowRight size={16}/></a>}
 </article>
}
export function InstagramFeed({photo}){
 const [feed,set]=useState(null),rail=useRef(null);
 useEffect(()=>{db.rpc("ig_feed").then(({data})=>set(data))},[]);
 if(!feed?.enabled)return null;
 const move=n=>rail.current.scrollBy({left:n*(rail.current.firstElementChild.offsetWidth+16),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
 return <section className="igBlock" aria-label="Instagram de Cristian">
 <div className="igHeader"><img src={photo||"/cristian.png"} alt=""/><div><small>En Instagram</small><h2>@gestionaconcristian</h2></div>
 <a href={profileURL} rel="noopener noreferrer" target="_blank">Ver perfil <ArrowUpRight size={16}/></a>
 {feed.posts.length>1&&<div>{[-1,1].map(n=><button key={n} onClick={()=>move(n)} aria-label={n<0?"Publicación anterior":"Siguiente publicación"}>{n<0?<ArrowLeft size={18}/>:<ArrowRight size={18}/>}</button>)}</div>}</div>
 {!!feed.posts.length&&<div ref={rail} className="igRail">{feed.posts.map(p=><Card key={p.link+p.cover} p={p}/>)}</div>}
 </section>
}
