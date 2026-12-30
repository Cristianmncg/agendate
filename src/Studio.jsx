import {InstagramFeed} from "./Instagram";
import {useChoices,ChoiceStatus} from "./Choices";
import {Poll} from "./Operations";
import {Observatory,usePreference} from "./ValueSuite";
import {HomeEvents,Gallery,PhotoPreview,validPhoto} from "./Gallery";
import {CourseCard,Progress,EmptyCourses} from "./Editorial";
import {analytics} from "./Privacy";
import {Lab,Weekly} from "./Lab";
import {Contribution} from "./Contribution";

import {address,Skeleton} from "./Explore";
import {Share} from "./Sharing";
import {EmptyLibrary,TileMeta} from "./PageIntro";
import {CourseTools,Assessment,Versions,ContentStats} from "./Learning";
import Cover from "./Cover";
import {Favorite} from "./Platform";
import {useState,useEffect,useRef} from "react";
import {lazy,Suspense} from "react";
const Body=lazy(()=>import("./ArticleBody"));
function Markdown({children}){return <Suspense fallback={<p>Cargando lectura…</p>}><Body>{children}</Body></Suspense>}
import {ArrowUpRight,Download,MessageCircle,BookOpen,Instagram,FolderOpen,Layers,ChevronRight} from "lucide-react";
import {supabase as db} from "./lib/supabaseClient";
import "./studio.css";

const kinds={milestone:"Mi trayectoria",course:"Aula virtual",post:"Blog",project:"Proyectos",quote:"Opiniones",resource:"Recursos",profile:"Quién soy y portada"};
const singular={milestone:"Hito",course:"Curso",post:"Artículo",project:"Proyecto",quote:"Opinión",resource:"Recurso",profile:"Perfil"};
const storage=db.storage.from("community-files");
const today=()=>new Date().toISOString();
const date=x=>new Date(x).toLocaleDateString("es-CO",{day:"numeric",month:"short",year:"numeric"});
const local=x=>new Date(new Date(x).getTime()-new Date(x).getTimezoneOffset()*60000).toISOString().slice(0,16);
const live=x=>x.published_at && new Date(x.published_at)<=new Date();
const url=x=>/^https:\/\//i.test(x||"") ? x : "";
const routes={milestone:"career",course:"courses",post:"blog",project:"projects",quote:"reviews",resource:"resources"};
const href=x=>address(routes[x.kind],x.id);
const visibleFields="id,post_id,author,message,reply,approved,created_at,featured,solved,category,parent_id";
export const publicPages=["observatory","lab","career","courses","blog","projects","reviews","resources","community"];
export const studioPages=["milestone","course","articles","comments","profile","project","quote","resource","moderation"];

function useItems(kind,admin=false){
 const [items,set]=useState(null),[error,fail]=useState(""),[revision,refresh]=useState(0);
 useEffect(()=>{
  let active=true;
  if(kind==="disabled")return;
  let q=db.from("portfolio").select("*").order("featured",{ascending:false}).order("published_at",{ascending:false,nullsFirst:false}).order("created_at",{ascending:false});
  if(kind) q=q.eq("kind",kind);
  if(!admin) q=q.lte("published_at",today());
  q.then(({data,error})=>{if(active){set(data||[]);fail(error?"No pudimos cargar el contenido.":"")}});
  return ()=>{active=false};
 },[kind,admin,revision]);
 return [items,()=>refresh(v=>v+1),error];
}

function Picture({item}){
 return url(item.cover)?<img loading="lazy" className="cover" src={item.cover} alt="" />:null;
}
function DownloadFile({item}){
 const [user,identify]=useState(null),[share,toggle]=useState(false);
 useEffect(()=>{db.auth.getSession().then(({data})=>identify(data.session?.user.id))},[]);
 const [error,set]=useState("");
 async function download(){
  const {data,error}=await storage.createSignedUrl(item.file_path,90,{download:item.file_name});
  if(error)return set("No se pudo descargar el archivo.");
  if(share&&user){const {error}=await db.from("shared_downloads").insert({member:user,item:item.id});if(error&&error.code!=="23505")return set("No se pudo compartir el registro. Desmarca la opción para descargar de forma privada.")}
  if(analytics())await db.rpc("record_content",{target:item.id,download:true});location.assign(data.signedUrl);
 }
 return <>{user&&<label><input type="checkbox" checked={share} onChange={e=>toggle(e.target.checked)}/> Compartir esta descarga con Cristian para seguimiento. Puedes retirarla en Mi espacio → Guardados.</label>}<button onClick={download}><Download size={16}/>Descargar {item.file_name}</button>{error}</>;
}
function Lessons({item,preview}){
 const lessons=(item.body||"").split(/\r?\n---\r?\n/);
 const [done,set]=useState([]),[active,open]=useState(-1);
 useEffect(()=>{if(!preview)db.auth.getSession().then(({data})=>{if(data.session)db.from("saved_content").select("lesson").eq("item",item.id).gte("lesson",0).then(({data})=>set((data||[]).map(r=>r.lesson)))})},[item.id,preview]);
 const next=lessons.findIndex((_,i)=>!done.includes(i));
 return <><p>{done.length} de {lessons.length} lecciones · {Math.round(100*done.length/lessons.length)} %</p>
 <progress max={lessons.length} value={done.length}/> {next>=0&&<button onClick={()=>open(next)}>{done.length?"Continuar":"Empezar"}</button>}
 {lessons.map((body,i)=><div className="paper" key={i}><button className="light" aria-expanded={i===active} onClick={()=>open(active===i?-1:i)}>{done.includes(i)?"✓ ":""}Lección {i+1}</button>
 {active===i&&<><Markdown>{body}</Markdown>{!preview&&<Favorite item={item.id} lesson={i} changed={checked=>set(x=>checked?[...new Set([...x,i])]:x.filter(v=>v!==i))}/>}</>}</div>)}{!preview&&next<0&&<Assessment item={item}/>}</>
}
function ProjectRelation({item}){
 const [rows,set]=useState([]);
 useEffect(()=>{let active=true;const q=db.from("portfolio").select("id,title,kind,summary").lte("published_at",today());
 (item.kind==="quote"?q.eq("kind","project").eq("id",item.project_ref):q.eq("kind","quote").eq("project_ref",item.id)).then(({data})=>{if(active)set(data||[])});
 return ()=>{active=false}},[item.id,item.project_ref]);
 return rows.length?<section><h3>{item.kind==="quote"?"Proyecto relacionado":"Opiniones de este proyecto"}</h3><Tiles items={rows}/></section>:null
}
function Reading({item,preview=false}){
 const counted=useRef("");useEffect(()=>{if(analytics()&&!preview&&counted.current!==item.id){counted.current=item.id;db.rpc("record_content",{target:item.id,download:false}).then(()=>{})}},[item.id,preview]);
 return <article className="paper reading">{item.kind==="post"&&!preview&&<Progress/>}
  <small>{item.category || singular[item.kind]} {item.published_at && " · "+date(item.published_at)}</small>
  <h1>{item.title}</h1>{item.kind==="post"&&<small>{Math.max(1,Math.ceil((item.body||"").split(/\s+/).length/210))} min de lectura</small>}<p className="lead">{item.summary}</p><Picture item={item}/>
  {!preview&&(item.kind==="project"||item.kind==="quote"&&item.project_ref)&&<ProjectRelation item={item}/>}
  {!preview&&<div className="actions"><Favorite item={item.id}/><Mark target={item.id} kind="helpful" label="Me resultó útil"/></div>}
  {item.kind==="course"?<Lessons item={item} preview={preview}/>:<Markdown>{item.body}</Markdown>}
  {item.id==="c9a80402-d024-4828-8569-f08278434206"&&<Contribution/>}
  {item.kind==="post"&&!preview&&<div className="valueNext"><b>Actúa sobre lo que acabas de leer</b><a href="/observatorio">Ver casos prácticos</a><a href="/laboratorio#caja">Simular una decisión</a><a href="/punto-de-partida">Revisar mi caso</a></div>}
  {item.tags && <small>{item.tags}</small>}
  <div className="actions">{url(item.link)&&<a className="pill" href={item.link} target="_blank" rel="noopener noreferrer">{item.link.endsWith("/mapa-del-valor.pdf")?"Descargar ficha PDF ↗":"Visitar enlace ↗"}</a>}
  {item.file_path && !preview && <DownloadFile item={item}/>}
  {!preview&&<Share view={routes[item.kind]} id={item.id} title={item.title}/>}</div>
 </article>
}
function Tiles({items,progress=[]}){
 return <div className="tiles contentTiles" data-kind={items[0]?.kind}>{items.map(x=><a className="paper tile" href={href(x)} key={x.id}>
  {x.kind==="course"&&<CourseCard item={x} progress={progress}/>}<Picture item={x}/><small>{x.case_study&&"Caso de éxito · "}{x.category||singular[x.kind]} {x.kind==="post" && " · "+date(x.published_at)}</small>
  {x.kind==="quote" && <blockquote>“{x.summary}”</blockquote>}
  <h3>{x.title} <ArrowUpRight size={16}/></h3>
  {x.kind!=="quote" && <p>{x.summary}</p>}
  {x.file_name && <small>{x.file_name}</small>}<TileMeta item={x}/>
 </a>)}</div>
}
export function BrandHome({brand,children}){
 const [events,setEvents]=useState([]);
 const [items,,error]=useItems();
 const profile=items?.find(x=>x.kind==="profile");
 return <div className="studio">
  <Cover items={items||[]} events={events} profile={profile} photo={url(profile?.cover)||"/cristian.png"} brand={brand}/>
  {error&&<p role="alert">{error}</p>}
  <InstagramFeed photo={url(profile?.cover)||"/cristian.png"}/>
  <div className="homeOutro">
   <HomeEvents.Provider value={setEvents}>{children}</HomeEvents.Provider>
   <aside className="gcClose" id="primera-conversacion"><div><small>Videollamada · 30 minutos</small><h2>¿Lo pensamos <em>juntos?</em></h2><p>Cuéntame qué te preocupa y elegimos qué probar primero.</p></div><a href="/agenda">Agendar sin costo <span aria-hidden="true">↗</span></a></aside>
  </div>
 </div>
}
export function Library({view,session,showToast,adminRole}){
 const kind=Object.keys(routes).find(k=>routes[k]===view);
 const id=new URLSearchParams(location.search).get("item");
 const [items,,error]=useItems(view==="observatory"?"post":view==="career"?undefined:kind);
 const [progress,setProgress]=useState([]);
 useEffect(()=>{if(session&&kind==="course")db.from("saved_content").select("item,lesson").gte("lesson",0).then(({data})=>setProgress(data||[]))},[kind,session?.user.id]);
 const [cards,switchCards]=useState(true);
 const [term,search]=useState(""),[category,choose]=useState(""),[order,sort]=useState("featured");
 if(view==="community")return <div className="studio"><Weekly/><Poll/><Conversation session={session} showToast={showToast}/></div>;
 if(view==="lab")return <Lab items={items||[]} Tiles={Tiles}/>;
 if(!items)return <Skeleton/>;if(error)return <p role="alert">{error} <button onClick={()=>location.reload()}>Reintentar</button></p>;
 if(view==="observatory")return <Observatory items={items} Tiles={Tiles}/>;
 if(view==="career"&&!id){
  const bio=items.find(i=>i.kind==="profile"),steps=items.filter(i=>i.kind==="milestone"),projects=items.filter(i=>i.kind==="project");
  return <div className="studio"><section className="whoGlass"><img src={url(bio?.cover)||"/cristian.png"} alt={bio?.category||"Cristian Cortes"}/><div><small>QUIÉN SOY</small><h1>{bio?.category||"Cristian Cortes"}</h1><Markdown>{bio?.body||bio?.summary||"En Gestiona con Cristian comparto herramientas para entender dónde se crea, se pierde y se comunica el valor de una idea o un negocio."}</Markdown>{url(bio?.link)&&<a href={bio.link}>Más sobre mí ↗</a>}</div></section>
  {steps.length>0&&<><h2>Mi trayectoria</h2><Gallery items={steps} label="Mi trayectoria"/></>}
  {projects.length>0&&<><h2>Proyectos</h2><Gallery items={projects} label="Proyectos"/></>}
  <div className="actions"><a href="/proyectos">Ver proyectos →</a><a href="/opiniones">Opiniones →</a></div></div>
 }
 const item=items.find(i=>i.id===id&&i.kind===kind);
 const track=kind==="course"&&item?.category?items.filter(x=>x.category===item.category).sort((a,b)=>a.published_at.localeCompare(b.published_at)):[];
 if(id)return <div className="studio"><a href={"?view="+view}>← {kinds[kind]}</a>{item?<>{track.length>1&&<details className="paper"><summary>Ruta de aprendizaje · {item.category} · Curso {track.findIndex(x=>x.id===id)+1} de {track.length}</summary><ol>{track.map(x=><li key={x.id}><a href={href(x)} aria-current={x.id===id?"page":undefined}>{x.title}</a></li>)}</ol></details>}<Reading key={item.id} item={item}/>{["post","resource"].includes(kind)&&<a className="paper tile" href={"/punto-de-partida?desde="+encodeURIComponent(item.id)}>Aplicar esto a mi caso →</a>}{kind==="post"&&items.some(x=>x.id!==id&&x.category===item.category)&&<><h3>Más sobre este tema</h3><Tiles items={items.filter(x=>x.id!==id&&x.category===item.category).slice(0,3)}/></>}{kind==="post"&&<Conversation session={session} post={id} showToast={showToast}/>}</>:<p>Esta publicación no está disponible.</p>}</div>;
 if(!items.length)return <div className="studio"><EmptyLibrary kind={kind} role={adminRole}/>{kind==="course"&&<EmptyCourses/>}</div>;
 const filtered=items.filter(i=>(!category||category===i.category)&&[i.title,i.summary,i.tags,i.body].join(" ").toLowerCase().includes(term.toLowerCase()));
 const current=kind==="course"&&items.find(x=>{const n=progress.filter(p=>p.item===x.id).length;return n&&n<(x.body||"").split(/\r?\n---\r?\n/).length});
 return <div className="studio library">{current&&<a href={href(current)} className="resumeCourse"><small>CONTINUAR CURSO</small><h2>{current.title} →</h2><progress value={progress.filter(p=>p.item===current.id).length} max={current.body.split(/\r?\n---\r?\n/).length}/></a>}<div className="between"><h2>{{post:"Últimas lecturas",course:"Catálogo de cursos",project:"En desarrollo",quote:"Testimonios",resource:"Archivos y enlaces"}[kind]}</h2><small role="status">{filtered.length} de {items.length}</small></div>
 <div className="actions filtersBar"><input type="search" aria-label="Buscar" value={term} onChange={e=>search(e.target.value)} placeholder="Buscar por título, tema o etiqueta…"/>
 <select aria-label="Ordenar" value={order} onChange={e=>sort(e.target.value)}><option value="featured">Destacados</option><option value="date">Más recientes</option><option value="title">Título A–Z</option></select>
 <select aria-label="Categoría" value={category} onChange={e=>choose(e.target.value)}><option value="">Todas las categorías</option>{[...new Set(items.map(i=>i.category).filter(Boolean))].map(c=><option key={c}>{c}</option>)}</select></div>
 {kind==="project"&&<button className="light" onClick={()=>switchCards(!cards)}>{cards?"Ver en lista":"Ver galería"}</button>}{filtered.length?kind==="project"&&cards?<Gallery items={order==="featured"?filtered:filtered.slice().sort((a,b)=>order==="date"?Date.parse(b.published_at)-Date.parse(a.published_at):a.title.localeCompare(b.title,"es"))} label="Proyectos"/>:<Tiles progress={progress} items={order==="featured"?filtered:filtered.slice().sort((a,b)=>order==="date"?Date.parse(b.published_at)-Date.parse(a.published_at):a.title.localeCompare(b.title,"es"))}/>:<div className="paper"><p>No encontramos coincidencias. Prueba otra palabra o categoría.</p><button className="light" onClick={()=>{search("");choose("")}}>Limpiar filtros</button></div>}</div>
}

export function Account(){
 const [signup,toggle]=useState(true),[status,set]=useState(""),[busy,wait]=useState(false);
 async function submit(e){
  e.preventDefault();wait(true);
  const {email,password}=Object.fromEntries(new FormData(e.currentTarget));
  const {error}=signup?await db.auth.signUp({email,password,options:{emailRedirectTo:location.href,data:{privacy_version:"2026-12-27"}}}):await db.auth.signInWithPassword({email,password});
  set(error?(signup?"No se pudo crear la cuenta. Comprueba el correo y la contraseña o intenta iniciar sesión.":"Revisa tus credenciales y confirma tu correo."):"Revisa tu correo para confirmar el registro.");wait(false)
 }
 return <form className="paper" onSubmit={submit}><h3>{signup?"Regístrate para participar":"Entrar a la comunidad"}</h3>
 <label>Correo<input name="email" type="email" autoComplete="email" required/></label>
 <label>Contraseña<input name="password" type="password" minLength={8} autoComplete={signup?"new-password":"current-password"} placeholder="Mínimo 8 caracteres" required/></label>
 {signup&&<label><input type="checkbox" required/> Autorizo el uso de mis datos para gestionar la cuenta y los servicios que solicite. <a target="_blank" rel="noreferrer" href="/?view=privacy">Política de privacidad</a></label>}<div className="actions"><button disabled={busy}>{signup?"Crear cuenta":"Entrar"}</button><button type="button" className="light" onClick={()=>{toggle(!signup);set("")}}>{signup?"Ya tengo cuenta":"Registrarme"}</button></div><p role="status">{status}</p></form>
}
function Mark({target,kind,label}){
 const [state,mark]=useState("");
 async function send(){
 const {data}=await db.auth.getUser();
 if(!data.user)return mark("Inicia sesión para participar.");
 if(kind==="report"&&!confirm("¿Enviar este mensaje a revisión del equipo?"))return;
 const {error}=await db.from("feedback_marks").insert({target,kind});
 mark(error?.code==="23505"?"Ya registrado":error?"Inténtalo de nuevo":kind==="report"?"Reporte recibido":"Gracias por tu valoración")
 }
 return <button className="light" onClick={send} disabled={!!state}>{state||label}</button>
}
function Message({row,children,respond}){
 return <article className="paper"><small>{row.featured&&"★ Destacada · "}{row.solved&&"✓ Resuelta · "}{row.category} · {row.author} · {date(row.created_at)}</small><p style={{whiteSpace:"pre-wrap"}}>{row.message}</p>
 {row.reply&&<blockquote><b>Respuesta del equipo</b><p style={{whiteSpace:"pre-wrap"}}>{row.reply}</p></blockquote>}{children||<div className="actions">{respond&&<button onClick={()=>respond(row)}>Responder</button>}<Mark target={row.id} kind="like" label="Me gusta"/><Mark target={row.id} kind="report" label="Reportar"/></div>}</article>
}
function Conversation({session,post=null,showToast}){
 const [follow,saveFollow,pref]=useChoices("topics",v=>typeof v==="string");
 const [mine,filterMine]=useState(false);
 const [parent,reply]=useState(null),formRef=useRef(null);
 const [rows,set]=useState([]),[busy,wait]=useState(false),[info,notify]=useState("");
 useEffect(()=>{
 let q=db.from("conversations").select(visibleFields).eq("approved",true).order("created_at",{ascending:false});
 (post?q.eq("post_id",post):q.is("post_id",null)).then(({data,error})=>error?showToast(error.message,"error"):set(data));
 },[post]);
 async function submit(e){
  e.preventDefault();wait(true);const form=e.currentTarget;
  const {error}=await db.rpc(parent?"submit_reply":"submit_message",{...Object.fromEntries(new FormData(form)),...(parent?{parent:parent.parent_id||parent.id}:{article:post})});
  if(!error){form.reset();reply(null)}notify(error?.message||"Mensaje recibido. Lo revisaremos antes de publicarlo.");wait(false)
 }
 return <section className={post?"":"talkGrid"}><div><h2>{post?"Comentarios":"Haz una pregunta"}</h2>
 <p>Tu nombre y mensaje serán públicos después de la aprobación. Evita publicar datos privados.</p>
 {session?<form ref={formRef} className="paper" onSubmit={submit}>{parent&&<button type="button" className="light" onClick={()=>{reply(null);formRef.current.elements.content.value=""}}>Cancelar respuesta a {parent.author}</button>}<label>Nombre público<input name="display_name" maxLength={70} required/></label><label>Mensaje<textarea rows={4} name="content" minLength={2} maxLength={1500} required/></label><button disabled={busy}>Enviar a revisión</button><p role="status">{info}</p></form>:<Account/>}
 </div><div>{!post&&<h2>Conversaciones</h2>}{!post&&!rows.length?<div className="firstTalk"><span>“</span><h3>¿Qué te gustaría resolver esta semana?</h3><p>Abre la primera conversación. Cuenta qué intentaste y en qué punto necesitas otra perspectiva.</p></div>:<Thread rows={rows} respond={session?r=>{const el=formRef.current.elements.content;if(el.value&&!confirm("¿Reemplazar el mensaje que estás escribiendo?"))return;reply(r);el.value="@"+r.author+" ";el.focus()}:null}/>}</div></section>
}

function Thread({rows,respond}){
 const [q,search]=useState(""),[answered,toggle]=useState(false),[topic,chooseTopic]=useState("");
 const matches=r=>[r.message,r.author,r.reply,r.category].join(" ").toLowerCase().includes(q.toLowerCase());
 const children=id=>rows.filter(x=>x.parent_id===id);
 const visible=rows.filter(r=>(!mine||follow.includes(r.category))&&!r.parent_id&&(!topic||r.category===topic)&&(!answered||r.reply||children(r.id).length)&&(matches(r)||children(r.id).some(matches)));
 return <>{!post&&<div className="actions">{!!follow.length&&<button className="light" aria-pressed={mine} onClick={()=>{chooseTopic("");filterMine(!mine)}}>{mine?"Mostrar todos":"Mis temas · "+follow.length}</button>}
 {topic&&<button disabled={pref.busy} onClick={()=>saveFollow(follow.includes(topic)?follow.filter(t=>t!==topic):[...follow,topic])}>{follow.includes(topic)?"Dejar de seguir":"Seguir"} · {topic}</button>}
 {topic&&<ChoiceStatus state={pref}/>}</div>}<div className="gcTopics">{["",...new Set(rows.filter(r=>!r.parent_id).map(r=>r.category).filter(Boolean))].map(t=><button key={t} aria-pressed={topic===t} onClick={()=>{filterMine(false);chooseTopic(t)}}>{t||"Todas"}</button>)}</div><div className="actions"><input type="search" aria-label="Buscar en la conversación" placeholder="Buscar preguntas y respuestas" value={q} onChange={e=>search(e.target.value)}/><button className={answered?"":"light"} aria-pressed={answered} onClick={()=>toggle(!answered)}>Con respuesta</button></div>
 {visible.map(r=><section key={r.id}><Message row={r} respond={respond}/><div style={{marginLeft:"6%",borderLeft:"2px solid #ff7624",paddingLeft:8}}>{children(r.id).reverse().map(c=><Message key={c.id} row={c} respond={respond}/>)}</div></section>)}{!visible.length&&<p>Todavía no hay conversaciones en esta vista.</p>}</>
}
function Moderation({comments,showToast}){
 const [rows,set]=useState(null),[filter,choose]=useState("pending");
 async function load(){
  let q=db.from("conversations").select(visibleFields+",portfolio(title)").order("created_at",{ascending:false});
  q=comments?q.not("post_id","is",null):q.is("post_id",null);
  const {data,error}=await q;
  if(error)showToast(error.message,"error");set(data||[])
 }
 useEffect(()=>{load()},[comments]);
 async function change(r,patch){
  if(!patch&&!confirm("¿Eliminar definitivamente este mensaje y todas sus respuestas?"))return;
  const q=db.from("conversations");
  const {error}=await (patch?q.update(patch):q.delete()).eq("id",r.id);
  if(error)return showToast(error.message,"error");load()
 }
 const [reports,report]=useState([]);
 useEffect(()=>{if(!comments)db.from("feedback_marks").select("target").eq("kind","report").then(({data})=>report(data||[]))},[comments,rows]);
 const shown=rows?.filter(r=>filter==="reports"?reports.some(x=>x.target===r.id):filter==="all"||r.approved===(filter==="public"));
 return <div className="studio"><div className="between"><h2>{comments?"Comentarios del blog":"Mensajes de la comunidad"}</h2><button className="light" onClick={load}>Actualizar</button></div>
 <select aria-label="Estado" value={filter} onChange={e=>choose(e.target.value)}>{!comments&&<option value="reports">Reportados</option>}<option value="pending">En revisión y ocultos</option><option value="public">Publicados</option><option value="all">Todos</option></select>
 {!shown?<p>Cargando…</p>:!shown.length?<p className="paper">No hay mensajes en esta vista.</p>:shown.map(r=><Message key={r.id} row={r}>
 <small>{r.parent_id&&"Respuesta · "}{r.approved?"Publicado":"Oculto"} {r.portfolio?.title}</small>
 <form onSubmit={e=>{e.preventDefault();change(r,{category:e.currentTarget.elements.category.value.trim()||"General",reply:e.currentTarget.elements.reply.value.trim()})}}>
 <label>Categoría<input name="category" defaultValue={r.category} maxLength={50}/></label><label>Tu respuesta<textarea name="reply" defaultValue={r.reply} maxLength={3000}/></label>
 <div className="actions"><button>Guardar respuesta</button><button type="button" className="light" onClick={e=>change(r,{approved:!r.approved,reply:e.currentTarget.form.elements.reply.value.trim()})}>{r.approved?"Ocultar":"Aprobar y publicar"}</button>
 <button type="button" className="light" onClick={()=>change(r,{featured:!r.featured})}>{r.featured?"Quitar destacado":"Destacar"}</button><button type="button" className="light" onClick={()=>change(r,{solved:!r.solved})}>{r.solved?"Reabrir":"Marcar solución"}</button>{!comments&&[true,false].map(blocked=><button key={String(blocked)} type="button" className="light" onClick={async()=>{if(confirm(blocked?"¿Bloquear nuevas publicaciones de esta cuenta?":"¿Permitir publicar de nuevo?")){const {error}=await db.rpc("block_author",{target:r.id,blocked});showToast(error?"No se pudo cambiar el acceso.":"Acceso actualizado.")}}}>{blocked?"Bloquear autor":"Desbloquear"}</button>)}<button type="button" className="danger" onClick={()=>change(r,null)}>Eliminar</button></div></form></Message>)}</div>
}

function Editor({uid,initial,close,showToast}){
 const [x,set]=useState(initial),[preview,see]=useState(false),[busy,wait]=useState(false),[file,pick]=useState(null);
 const key="gc-editor-"+uid+"-"+(initial.id||initial.kind);
 const [restore,offer]=useState(()=>{try{return JSON.parse(sessionStorage.getItem(key))}catch{return null}});
 useEffect(()=>{
 if(x===initial||restore)return;
 try{sessionStorage.setItem(key,JSON.stringify({title:x.title,body:x.body,summary:x.summary,tags:x.tags,category:x.category}))}catch{}
 },[x,restore]);
 const text=useRef();
 const [split,splitView]=useState(false);
 const update=(key,v)=>set(prev=>({...prev,[key]:v}));
 const field=(key,label,type="text",extra={})=><label>{label}<input type={type} value={x[key]||""} onChange={e=>update(key,e.target.value)} {...extra}/></label>;
 function format(mark,end=mark){
  const el=text.current, a=el.selectionStart,b=el.selectionEnd;
  update("body",el.value.slice(0,a)+mark+(el.value.slice(a,b)||"texto")+end+el.value.slice(b));
  requestAnimationFrame(()=>{el.focus();el.setSelectionRange(a+mark.length,a+mark.length+(b-a||5))})
 }
 async function save(mode){
  if(!x.title?.trim())return showToast("Escribe un título.","error");
  if(!validPhoto(x.cover))return showToast("Usa el enlace directo de la imagen.","error");
  if([x.cover,x.link].some(v=>v&&!url(v)))return showToast("Usa enlaces https://","error");
  if(x.kind==="resource"&&!file&&!x.file_path&&!x.link)return showToast("Adjunta un archivo o escribe un enlace.","error");
  if(mode==="schedule"&&!(new Date(x.published_at)>new Date()))return showToast("Elige una fecha futura.","error");
  const data={...x,cover:x.cover?.trim()||"",title:x.title.trim(),updated_at:today(),published_at:mode==="draft"?null:mode==="now"?today():x.published_at};
  if(file&&file.size>20971520)return showToast("El archivo supera 20 MB.","error");
  wait(true);
  if(file){
    const path=crypto.randomUUID()+"."+file.name.split(".").pop().replace(/[^a-z0-9]/gi,"");
    const {error}=await storage.upload(path,file);
    if(error){wait(false);return showToast(error.message,"error")}
    data.file_path=path;data.file_name=file.name;
  }
  const table=db.from("portfolio");
  const {error}=await (x.id?table.update(data).eq("id",x.id):table.insert(data)).select("id").single();
  if(error){if(file)await storage.remove([data.file_path]);wait(false);return showToast(error.message,"error")}

  sessionStorage.removeItem(key);showToast("Cambios guardados.");close()
 }
 const profile=x.kind==="profile",quote=x.kind==="quote";
 const [projects]=useItems(quote?"project":"disabled");
 return <section className="studio">
 <div className="between"><h2>{singular[x.kind]}</h2><div className="actions"><button className="light" onClick={()=>see(!preview)}>{preview?"Editar":"Vista previa"}</button><button className="light" disabled={busy} onClick={()=>{if(!confirm("¿Salir sin guardar los cambios?"))return;close()}}>Salir</button></div></div>
 <p>{restore?<><button onClick={()=>{set({...x,...restore});offer(null)}}>Recuperar texto de esta pestaña</button> <button className="light" onClick={()=>{sessionStorage.removeItem(key);offer(null)}}>Descartar copia local</button></>:"Respaldo temporal del texto en esta pestaña. Guarda el borrador antes de cerrarla."}</p>
 {x.id&&x.kind==="post"&&<Versions item={x} restore={fields=>set({...x,...fields})}/>}
 {x.id&&x.kind==="course"&&<CourseTools item={x} toast={showToast}/>}
 {preview?<>{["milestone","project"].includes(x.kind)&&<Gallery items={[x]} label="Vista previa" preview/>}<Reading item={x} preview/></>:<div className="paper">
 {profile&&field("category","Nombre visible en Quién soy y en la portada","text",{maxLength:90})}
 {field("title",profile?"Titular de portada (Gestiona con Cristian usa el diseño original)":quote?"Nombre del cliente":"Título","text",{maxLength:180})}
 <label>{quote?"Testimonio autorizado":profile?"Introducción breve de portada":"Resumen"}<textarea rows={3} value={x.summary||""} onChange={e=>update("summary",e.target.value)}/></label>
 {x.kind==="project"&&<label><input type="checkbox" checked={!!x.case_study} onChange={e=>update("case_study",e.target.checked)}/> Mostrar como caso de éxito</label>}
 {quote&&<label>Proyecto publicado relacionado<select value={x.project_ref||""} onChange={e=>update("project_ref",e.target.value||null)}><option value="">Sin vincular</option>{projects?.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>}
 {x.kind==="post"&&<p>Usa la categoría «Observatorio» para incluir este artículo en el Observatorio del valor.</p>}{!profile&&<div className="tiles">{field("category",quote?"Cargo o empresa":x.kind==="project"?"Estado del proyecto":x.kind==="milestone"?"Fecha o periodo · institución":"Categoría")}{field("tags","Etiquetas separadas por comas")}</div>}
 <div className="tiles">{field("cover","Portada · Imgur o URL https","url")}{field("link","Enlace externo · URL https","url")}</div><PhotoPreview value={x.cover}/>
 {x.kind==="post"&&<details><summary>Vista previa para redes</summary><article className="paper"><Picture item={x}/><small>GESTIONA CON CRISTIAN</small><h3>{x.title}</h3><p>{x.summary}</p></article></details>}
 {x.kind==="resource"&&<label>Archivo · PDF, Office, imagen o texto · máx. 20 MB {file?.name||x.file_name}<input type="file" accept=".pdf,.docx,.pptx,.xlsx,.jpg,.jpeg,.webp,.png,.txt" onChange={e=>pick(e.target.files[0])}/></label>}
 <div className="actions">{[["Título","\n## ",""],["Negrita","**"],["Cursiva","*"],["Lista","\n- ",""],["Cita","\n> ",""],["Enlace","[","](https://)"],["Imagen","![","](https://)"]].map(([label,a,b])=><button className="light" key={label} onClick={()=>format(a,b)}>{label}</button>)}</div>
 {x.kind==="post"&&<button className="light" onClick={()=>splitView(!split)} aria-pressed={split}>{split?"Ocultar lectura en vivo":"Mostrar lectura en vivo"}</button>}
 <div className={split?"splitEdit":""}><label>{profile?"Quién soy · biografía":x.kind==="milestone"?"Historia y aprendizajes":"Contenido · Markdown"} {x.kind==="course"&&" · Separa lecciones con --- en una línea propia. Usa ## para módulos y enlaces HTTPS para videos o archivos."}<textarea rows={x.kind==="post"?16:5} ref={text} value={x.body||""} onChange={e=>update("body",e.target.value)}/></label>{split&&<div className="reading"><Markdown>{x.body||""}</Markdown></div>}</div>
 {!profile&&<label><input type="checkbox" checked={!!x.featured} onChange={e=>update("featured",e.target.checked)}/> Destacar en portada</label>}
 <label>Fecha de publicación · hora local<input type="datetime-local" value={x.published_at?local(x.published_at):""} onChange={e=>update("published_at",e.target.value?new Date(e.target.value).toISOString():null)}/></label>
 </div>}
 <div className="actions"><button disabled={busy} onClick={()=>save(live(x)?"keep":"now")}>{live(x)?"Guardar publicación":"Publicar ahora"}</button><button disabled={busy} className="light" onClick={()=>save("schedule")}>Programar</button><button disabled={busy} className="light" onClick={()=>save("draft")}>{live(initial)?"Retirar a borrador":"Guardar borrador"}</button></div>
 </section>
}
export function Studio({session,panel,showToast,isViewer}){
 if(["comments","moderation"].includes(panel))return <Moderation key={panel} comments={panel==="comments"} showToast={showToast}/>;
 return <Desk uid={session.user.id} key={panel} kind={panel==="articles"?"post":panel} showToast={showToast} isViewer={isViewer}/>
}
function FileHistory({item,showToast,reload}){
 const [rows,set]=useState([]);
 useEffect(()=>{db.from("resource_revisions").select("*").eq("resource",item.id).order("created_at",{ascending:false}).then(({data})=>set(data||[]))},[item.file_path]);
 if(!rows.length)return null;
 return <details><summary>Versiones anteriores · {rows.length}</summary>{rows.map(x=><p key={x.id}>{date(x.created_at)} · {x.file_name} <button onClick={async()=>{
 if(!confirm("¿Sustituir el archivo actual por esta versión?"))return;
 const {error}=await db.from("portfolio").update({file_name:x.file_name,file_path:x.file_path,updated_at:today()}).eq("id",item.id).select("id").single();
 if(error)return showToast(error.message,"error");reload()
 }}>Restaurar archivo</button></p>)}</details>
}
function Desk({uid,kind,showToast,isViewer}){
 const [items,reload,error]=useItems(kind,true);
 const [editing,edit]=useState(()=>!isViewer&&kind!=="profile"&&new URLSearchParams(location.search).has("new")?{kind,title:""}:null),[term,search]=useState("");
 const [totals,mark]=useState([]);
 useEffect(()=>{db.rpc("mark_totals").then(({data})=>mark(data||[]))},[kind]);
 const [trash,toggleTrash]=useState(false);
 async function moveTrash(x){const {error}=await db.from("portfolio").update({published_at:null,trashed_at:x.trashed_at?null:today()}).eq("id",x.id).select("id").single();if(error)return showToast(error.message,"error");reload()}
 async function remove(x){
  if(!confirm("¿Eliminar definitivamente «"+x.title+"» con sus comentarios y todas las versiones de archivos asociadas?"))return;
  const {data:history,error:err}=await db.from("resource_revisions").select("file_path").eq("resource",x.id);if(err)return showToast(err.message,"error");
  const {error}=await db.from("portfolio").delete().eq("id",x.id).select("id").single();
  if(error)return showToast(error.message,"error");
  const files=[...new Set([x.file_path,...history.map(r=>r.file_path)].filter(Boolean))];if(files.length){const {error}=await storage.remove(files);if(error)showToast("Algunos archivos siguen en almacenamiento.","error")}reload()
 }
 if(editing)return <Editor uid={uid} initial={editing} showToast={showToast} close={()=>{edit(null);reload()}}/>;
 return <div className="studio">{["profile","milestone","project"].includes(kind)&&<div className="storyLinks"><a href="/?view=profile">Quién soy</a><a href="/?view=milestone">Trayectoria</a><a href="/?view=project">Proyectos</a><a href="/trayectoria">Ver página ↗</a></div>}{kind==="milestone"&&<p>Crea una tarjeta por etapa. Añade el periodo, un resumen y una imagen. Las destacadas aparecen primero.</p>}<div className="between"><h2>{kinds[kind]}</h2>
 {!isViewer && items && !(kind==="profile"&&items.length>0)&&<button onClick={()=>edit({kind,title:kind==="profile"?"Gestiona con Cristian":""})}>+ Crear {singular[kind].toLowerCase()}</button>}</div>
 {error||(!items?"Cargando…":!items.length?<p className="paper">Aún no hay contenido. Crea tu primera publicación aquí.</p>:<>
 { !trash&&["milestone","project"].includes(kind)&&items.some(x=>!x.trashed_at)&&<details className="paper"><summary>Previsualizar galería · incluye borradores</summary><Gallery items={items.filter(x=>!x.trashed_at)} label="Vista previa" preview/></details>}
  <input type="search" value={term} onChange={e=>search(e.target.value)} placeholder="Buscar por título"/>
 {!isViewer&&<button className="light" onClick={()=>toggleTrash(!trash)}>{trash?"Volver al contenido":"Papelera · "+items.filter(x=>x.trashed_at).length}</button>} {items.filter(x=>!!x.trashed_at===trash&&x.title.toLowerCase().includes(term.toLowerCase())).map(x=><div className="paper between" key={x.id}><div><small>{live(x)?"Publicado":x.published_at?"Programado":"Borrador"} {x.published_at&&new Date(x.published_at).toLocaleString("es-CO")}</small><h3>{x.title}</h3><ContentStats item={x}/><small> · {totals.find(t=>t.item===x.id)?.total||0} valoraciones útiles</small>{kind==="resource"&&<FileHistory item={x} {...{showToast,reload}}/>}</div>
 <div className="actions">{live(x)&&<><a href={kind==="profile"?"./":href(x)}>Ver ↗</a><Share view={routes[kind]||"home"} id={x.id} title={x.title}/></>}{!isViewer&&(trash?<><button onClick={()=>moveTrash(x)}>Restaurar como borrador</button><button className="danger" onClick={()=>remove(x)}>Eliminar definitivamente</button></>:<><button onClick={()=>edit(x)}>Editar</button><button className="light" onClick={()=>moveTrash(x)}>Mover a papelera</button></>)}</div></div>)}</>)}</div>
}
