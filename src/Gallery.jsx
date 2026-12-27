import {credits} from "../supabase/functions/_shared/credit.mjs";
import React,{useRef,useState} from "react";
import {ArrowLeft,ArrowRight,ArrowUpRight,CalendarDays,Compass,Layers,GraduationCap} from "lucide-react";
const picture=x=>/^https:\/\//i.test(x||"")?x:null;
const entry=x=>{
 const event=!!x.event_date;
 const type=event?"Evento":x.kind==="project"?"Proyecto":"Trayectoria";
 const href=event?"/eventos?event=":x.kind==="project"?"/proyectos?item=":"/trayectoria?item=";
 return {title:x.title||type,subtitle:event?new Date(x.event_date+"T12:00:00").toLocaleDateString("es-CO",{dateStyle:"long"}):x.category||type,
 text:event?[...credits(x.fields_config),x.location||x.description].filter(Boolean).join(" · "):x.summary,image:picture(event?x.media_type!=="video"&&x.media_url:x.cover),href:href+encodeURIComponent(x.id),type};
};
export function Gallery({items,label,preview=false}){
 const [index,set]=useState(0),start=useRef(null);
 const n=items.length;
 if(!n)return null;
 const pos=index%n;
 const move=delta=>set((pos+delta+n)%n);
 const featured=entry(items[pos]);
 const visible=Array.from({length:Math.min(5,n)},(_,i)=>i-Math.floor((Math.min(5,n)-1)/2));
 return <section className="gcGallery3" aria-label={label} aria-roledescription="carrusel" tabIndex={0}
 onKeyDown={e=>{if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();move(e.key==="ArrowLeft"?-1:1)}}}
 onTouchStart={e=>start.current=e.touches[0]} onTouchEnd={e=>{const a=start.current,b=e.changedTouches[0];if(a&&Math.abs(b.clientX-a.clientX)>Math.max(45,Math.abs(b.clientY-a.clientY)))move(b.clientX<a.clientX?1:-1);start.current=null}}>
 <img className="gcBlur" alt="" loading="lazy" src="/studio.jpg"/>
 <div className="gcStack">{visible.map(offset=>{
 const i=(pos+offset+n)%n,x=entry(items[i]);
 const Tag=offset?"button":preview?"div":"a";
 const Icon=x.type==="Evento"?CalendarDays:x.type==="Proyecto"?Layers:GraduationCap;
 return <Tag key={items[i].id||i} data-side={Math.sign(offset)} className="gcFloat" style={{"--off":offset,"--abs":Math.abs(offset),"--tilt":(Math.sign(offset)*34)+"deg",zIndex:4-Math.abs(offset)}} {...(offset?{type:"button",onClick:()=>set(i),"aria-label":"Mostrar "+x.title}:preview?{}:{href:x.href})}>
 {x.image?<img src={x.image} alt=""/>:<div className="gcMonogram"><Icon size={84} strokeWidth={1}/></div>}
 <span className="gcKind"><Icon size={15}/>{x.type}</span>
 <div>{x.subtitle!==x.type&&<small>{x.subtitle}</small>}{!offset&&n>1&&<b className="gcCount">{pos+1} / {n}</b>}<strong>{x.title}</strong>{!offset&&<><p>{x.text}</p>{!preview&&<span>Ver detalles <ArrowUpRight size={17}/></span>}</>}</div>
 </Tag>
 })}</div>
 {n>1&&<div className="gcPager"><button aria-label="Anterior" onClick={()=>move(-1)}><ArrowLeft size={18}/></button>{featured.image&&<img alt="" src={featured.image}/>}<span aria-live="polite">{featured.title}<br/><small>{label} · {pos+1} / {n}</small></span><button aria-label="Siguiente" onClick={()=>move(1)}><ArrowRight size={18}/></button></div>}
 {n>1&&n<=12&&<div className="gcDots" aria-hidden="true">{items.map((_,i)=><i key={i} data-active={pos===i}/>)}</div>}
 </section>
}
export function Features({items=[]}){
 const [idx,set]=useState(0);
 const rows=(items||[]).filter(x=>["post","project","resource"].includes(x.kind));
 const x=rows[idx%rows.length];
 if(!x)return null;
 return <section className="gcFeatures" aria-label="Recomendados">
 <div><a href={"/"+({post:"blog",resource:"recursos",project:"proyectos"})[x.kind]+"?item="+x.id}>
 {picture(x.cover)?<img src={x.cover} alt=""/>:<Compass size={45}/>}<span><small>{x.category||"Para explorar"}</small><strong>{x.title}</strong></span></a>
 <div><button aria-label="Recomendación anterior" onClick={()=>set((idx+rows.length-1)%rows.length)}><ArrowLeft size={17}/></button><button aria-label="Siguiente recomendación" onClick={()=>set((idx+1)%rows.length)}><ArrowRight size={17}/></button></div></div>
 <a href="/trayectoria"><GraduationCap/><span>Quién soy<small>Mi trayectoria</small></span><ArrowUpRight/></a>
 <a href="/agenda"><CalendarDays/><span>Conversemos<small>Reservar una cita</small></span><ArrowUpRight/></a></section>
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
