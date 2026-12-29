import {GoalReview,DecisionPair} from "./ValueSuite";
import {Board,History,ValueMap} from "./Journey";
import React,{useState,useEffect,useRef} from "react";
import {ArrowLeft,ArrowRight,ArrowUp,ArrowDown,Plus,LockKeyhole,Send,Trash2,Download,CalendarDays} from "lucide-react";
import {supabase as db} from "./lib/supabaseClient";
import {blankStep,publicPlan,planError,roadmapPdf} from "../supabase/functions/_shared/roadmap.mjs";
import {brief} from "../supabase/functions/_shared/intake.mjs";
import "./consulting.css";
const states=["Recibido","En estudio","Entrevista","Diagnóstico","Hoja de ruta","Seguimiento","Cerrado"];
const sections=["Caso","Observaciones","Entrevista","Hoja de ruta","Revisar y enviar","Mapa de valor","Portal e historial","Cierre"];
const date=v=>v?new Date(v).toLocaleString("es-CO",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Bogota"}):"";
const today=()=>new Date(Date.now()-18000000).toISOString().slice(0,10);
const soon=v=>Date.parse(v)-Date.now()<15*86400000;
const nextDue=r=>r.due&&r.due<=today()&&r.status!=="Cerrado";
const plain=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
async function request(op,args={}){
 const {data,error}=await db.rpc("consultations",{op,...args});
 if(error)throw Error(error.message);return data
}
function NewFile({close,created}){
 const [busy,set]=useState(false),[error,fail]=useState("");
 async function submit(e){
  e.preventDefault();const form=Object.fromEntries(new FormData(e.currentTarget));
  if(form.email.trim().toLowerCase()!==form.repeat.trim().toLowerCase())return fail("Los correos no coinciden.");
  set(true);try{const id=await request("create",{payload:{name:form.name,email:form.email,story:form.story,goal:form.goal,permission:true}});created(id)}catch(e){fail(e.message)}finally{set(false)}
 }
 return <form className="paper" onSubmit={submit}><h2>Abrir expediente manual</h2>
 <p>Para casos anteriores, consulta el informe de tu correo y transcribe solo lo necesario. Comprueba la dirección con el cliente. El destinatario quedará fijo.</p>
 <label>Nombre<input name="name" required maxLength={80}/></label>
 <div className="csPair"><label>Correo del cliente<input name="email" type="email" required maxLength={254}/></label><label>Confirmar correo<input name="repeat" type="email" required/></label></div>
 <label>Situación<textarea rows={3} name="story" maxLength={1000}/></label>
 <label>Meta del cliente<textarea rows={2} name="goal" maxLength={400} required/></label>
 <label><input name="permission" type="checkbox" required/> Cuento con autorización para gestionar este caso y contactar a esta persona en el correo indicado.</label>
 {error&&<p role="alert">{error}</p>}
 <div className="actions"><button disabled={busy}>Crear expediente</button><button type="button" className="light" onClick={close}>Cancelar</button></div></form>
}
function Editor({file,back,refresh}){
 const c=file.client;
 const [w,set]=useState(()=>file.work||{status:states[0],due:"",plan:{title:"Hoja de ruta",goal:"",message:"",steps:[blankStep()],closing:""}});
 const [tab,choose]=useState(()=>new URLSearchParams(location.search).get("tab")==="mapa"?5:0),[busy,wait]=useState(false),[dirty,mark]=useState(false),[error,fail]=useState(""),[note,tell]=useState(""),[rev,version]=useState(file.rev),[agree,check]=useState(false);
 const p=w.plan,plan=publicPlan(p),problem=planError(plan);
 const weight=new TextEncoder().encode(JSON.stringify(w)).length;
 const nav=useRef(null);
 useEffect(()=>{if(!dirty)return;const warn=e=>{e.preventDefault();e.returnValue=true};
 function intercept(e){if(e.target.closest(".csApp"))return;if(e.target.closest("a,button")&&!confirm("Tienes cambios sin guardar. ¿Salir igualmente?")){e.preventDefault();e.stopPropagation()}}
 window.addEventListener("beforeunload",warn);document.addEventListener("click",intercept,true);
 return()=>{window.removeEventListener("beforeunload",warn);document.removeEventListener("click",intercept,true)}},[dirty]);
 function change(patch){set({...w,...patch});mark(true);check(false);fail("");tell("")}
 function update(patch){change({plan:{...p,...patch}})}
 function jump(i){check(false);choose(i);fail("");tell("");nav.current?.scrollIntoView({block:"nearest"})}
 async function save(){
  wait(true);try{
   const next=await request("save",{ref:file.id,payload:w,revision:rev});
   version(next);mark(false);await refresh(file.id);tell("Guardado · versión "+next);fail("");
  }catch(e){fail(e.message)}finally{wait(false)}
 }
 async function download(){
  wait(true);try{const {jsPDF}=await import("jspdf");roadmapPdf(jsPDF,plan,file.id).save("Hoja-de-ruta-"+file.id+".pdf")}catch{fail("No pude generar el PDF. Vuelve a intentar.")}finally{wait(false)}
 }
 async function send(repeat=false){
  if(dirty||busy||problem||!agree||!confirm("¿Enviar ahora el PDF y la hoja de ruta a "+c.email+"?"))return;
  wait(true);fail("");
  try{
   const {data,error}=await db.functions.invoke("consulting-mail",{body:{ref:file.id,revision:rev,approve:true,resend:repeat?file.sent?.id:undefined}});
   if(error||!data?.ok)throw Error(data?.error||"No pude confirmar el envío. Revisa el último registro antes de reintentar.");
   tell(data.duplicate?"Esta hoja ya fue aceptada. No envié otra copia.":"El proveedor de correo aceptó la hoja de ruta para "+c.email+".");
   check(false);refresh(file.id)
  }catch(e){fail(e.message)}finally{wait(false)}
 }
 async function erase(){
  if(prompt("Se eliminarán ficha, notas y plan del HK. Los correos, la reserva y la constancia original de autorización se conservan por separado. Escribe "+file.id+" para eliminar.")!==file.id)return;
  wait(true);try{await request("delete",{ref:file.id,revision:rev});back()}catch(e){fail(e.message)}finally{wait(false)}
 }
 function field(k,title,n=1800,rows=4,client=false){return <label>{title}<textarea maxLength={n} rows={rows} value={(client?p:w)[k]||""} onChange={e=>(client?update:change)({[k]:e.target.value})}/></label>}
 function reorder(i,j){const steps=[...p.steps];[steps[i],steps[j]]=[steps[j],steps[i]];update({steps})}
 function editStep(i,key,value){update({steps:p.steps.map((s,j)=>i===j?{...s,[key]:value}:s)})}
 const suggestions=c.kind?brief(c):{question:"¿Qué ocurrió la última vez?",people:"¿A quién afecta y de qué manera?",decision:"¿Qué necesitas decidir?"};
 return <div><button className="light" disabled={busy} onClick={()=>{if(!dirty||confirm("¿Volver sin guardar los cambios?"))back()}}><ArrowLeft size={16}/> Expedientes</button>
 <div className="csHead"><div><small>{file.id} · {file.source}</small><h2>{c.name}</h2><span>{c.email}</span> <button className="light" onClick={()=>jump(5)}>Ver gráficas y mapa</button></div><div><small>{soon(file.expires)?"Vencimiento próximo · Bogotá":"Vence en hora de Bogotá"}</small><strong>{date(file.expires)}</strong></div></div>
 <fieldset disabled={busy} className="csField">
 <div className="csPair"><label>Estado<select value={w.status} onChange={e=>change({status:e.target.value})}>{states.map(x=><option disabled={x==="Cerrado"&&(!w.resultType||!w.lessons?.trim())} key={x}>{x}</option>)}</select></label>
 <label>Próximo seguimiento<input type="date" value={w.due} onChange={e=>change({due:e.target.value})}/></label></div>
 <nav ref={nav} aria-label="Secciones del expediente">{sections.map((label,i)=><button key={label} aria-pressed={tab===i} onClick={()=>jump(i)}>{label}</button>)}</nav>
 <div className="paper csSheet">
 {tab===0&&<><small>{[c.profile,c.stage,file.band].filter(Boolean).join(" · ")}</small><h3>Lo que quiere conseguir</h3><p>{c.goal}</p><h3>Su situación</h3><p>{c.story||"Sin descripción."}</p>
 {c.loss&&<><h3>Valor en juego</h3><p>{c.loss.join(" · ")}</p></>}
 {file.appointments?.map((a,i)=><p key={i}><CalendarDays size={16}/> <a href={"/?view=slots&focus="+encodeURIComponent(a.slot||"")}>{a.label} ↗</a> · {new Date(a.starts).toLocaleString("es-CO")}</p>)}
 <p>Creado el {date(file.created)}. Consulta el correo original para el contexto completo.</p>
 <div className="actions"><button onClick={()=>jump(1)}>Estudiar caso <ArrowRight size={16}/></button>
 <button className="light" onClick={erase}><Trash2 size={16}/> Eliminar expediente</button></div></>}
 {tab===1&&<><small><LockKeyhole size={16}/> SOLO PARA TI</small><h3>Lectura del caso</h3>
 {field("facts","Hechos y evidencia disponible")}{field("notes","Observaciones privadas e hipótesis")}{field("gaps","Información pendiente y riesgos",1200,3)}{field("next","Siguiente gestión interna",600,2)}
 <button onClick={()=>jump(2)}>Preparar entrevista →</button></>}
 {tab===2&&<><small><LockKeyhole size={16}/> ENTREVISTA PRIVADA · 30 MIN</small><h3>¿Qué necesitas aclarar?</h3>
 <details><summary>Guiones por tipo de reto</summary>{Object.entries({Idea:"¿Cuándo viste esa necesidad por última vez? ¿Qué alternativa usa hoy esa persona?",Operación:"Recorramos el último pedido. ¿En qué punto hubo esperas o retrabajo?",Mercadeo:"¿Qué comparación hizo tu último comprador? ¿Qué le dio confianza?",Precio:"¿Qué pasó con el volumen y el margen después del último cambio de precio?"}).map(([k,v])=><p key={k}><button className="light" disabled={(w.questions||"").length+v.length+1>1800} onClick={()=>change({questions:[w.questions,v].filter(Boolean).join("\n")})}>{k} +</button> {v}</p>)}</details>
 {field("purpose","Objetivo de la entrevista",400,2)}
 <details><summary>Preguntas para adaptar</summary>{[suggestions.question,suggestions.people,suggestions.decision].map(q=><p key={q}>{q} <button className="light" disabled={(w.questions||"").length+q.length+1>1800} onClick={()=>change({questions:[w.questions,q].filter(Boolean).join("\n")})}>Añadir</button></p>)}</details>
 {field("questions","Guía de preguntas")}{field("record","Notas de la conversación y acuerdos",2200,5)}{field("assessment","Mi diagnóstico profesional",1600)}
 <button onClick={()=>jump(3)}>Construir hoja de ruta →</button></>}
 {tab===3&&<><small>VISIBLE PARA EL CLIENTE</small><h3>Tu propuesta de trabajo</h3>
 <label>Título<input value={p.title} maxLength={100} onChange={e=>update({title:e.target.value})}/></label>
 {field("message","Mensaje de apertura",600,3,true)}{field("goal","Objetivo acordado",450,3,true)}
 <button className="light" onClick={()=>{if(!p.goal||confirm("¿Sustituir el objetivo por la meta del cliente?"))update({goal:c.goal})}}>Usar la meta del cliente</button>
 {p.steps.map((s,i)=><section className="csStep" key={i}><div className="between"><b>Acción {i+1}</b><div className="actions">
 <button className="light" disabled={!i} aria-label="Subir acción" onClick={()=>reorder(i,i-1)}><ArrowUp size={16}/></button><button className="light" disabled={i===p.steps.length-1} aria-label="Bajar acción" onClick={()=>reorder(i,i+1)}><ArrowDown size={16}/></button>
 <button className="light" disabled={p.steps.length===1} aria-label="Eliminar acción" onClick={()=>{if(confirm("¿Retirar esta acción?"))update({steps:p.steps.filter((_,j)=>i!==j)})}}><Trash2 size={16}/></button></div></div>
 <label>Qué se hará<textarea rows={2} maxLength={280} value={s.action} onChange={e=>editStep(i,"action",e.target.value)}/></label>
 <div className="csPair"><label>Responsable<input maxLength={90} value={s.who} onChange={e=>editStep(i,"who",e.target.value)}/></label><label>Fecha acordada<input type="date" value={s.date} onChange={e=>editStep(i,"date",e.target.value)}/></label></div>
 <label>Evidencia o indicador de avance<input maxLength={200} value={s.evidence} onChange={e=>editStep(i,"evidence",e.target.value)}/></label></section>)}
 <button disabled={p.steps.length>=10} onClick={()=>update({steps:[...p.steps,blankStep()]})}><Plus size={16}/> Añadir acción · {p.steps.length}/10</button>
 {field("closing","Seguimiento que acordaste con el cliente",350,3,true)}
 <button onClick={()=>jump(4)}>Revisar antes de enviar →</button></>}
 {tab===4&&<><small>SOLO ESTE CONTENIDO SE COMPARTE</small>
 <article className="csPreview"><h2>{plan.title}</h2><p>{plan.message}</p><b>Objetivo acordado</b><p>{plan.goal}</p>
 {plan.steps.map((s,i)=><div key={i}><small>ACCIÓN {i+1} · {s.date.split("-").reverse().join("/")}</small><h3>{s.action}</h3><p>Responsable · {s.who}</p><p>Cómo comprobarlo · {s.evidence}</p></div>)}
 {plan.closing&&<p>Seguimiento · {plan.closing}</p>}</article>
 {file.sent&&<p>Última aceptación del correo · {date(file.sent.at)} · versión {file.sent.revision}</p>}
 {problem?<p role="alert">{problem}</p>:<><button className="light" onClick={download}><Download size={16}/> Descargar PDF</button>
 <label><input type="checkbox" checked={agree} disabled={dirty} onChange={e=>check(e.target.checked)}/> Revisé la hoja y confirmo que acordamos enviarla a <b>{c.email}</b>.</label>
 {dirty&&<p>Guarda los cambios antes de confirmar el envío.</p>}
 <button disabled={dirty||!agree} onClick={()=>send()}><Send size={16}/> Enviar hoja de ruta y PDF</button>{file.sent&&<button className="light" disabled={dirty||!agree||JSON.stringify(plan)!==JSON.stringify(publicPlan(file.sent.plan||plan))} onClick={()=>send(true)}>Reenviar incluso si es idéntica</button>}</>}</>}
 {tab===5&&<><ValueMap {...{w,change}}/><GoalReview w={w} change={change}/><DecisionPair/></>}
 {tab===6&&<History {...{file,rev,dirty,plan,refresh}} restore={plan=>{if(confirm("¿Sustituir el borrador actual?")){change({plan});jump(3)}}}/>}
 {tab===7&&<><h3>Balance privado</h3><label>Resultado<select value={w.resultType||""} onChange={e=>change({resultType:e.target.value})}><option value="">Sin evaluar</option>{["Logrado","Parcial","Sin cambio","No medido"].map(x=><option key={x}>{x}</option>)}</select></label>{field("outcome","Resultado y evidencia",800)}{field("lessons","Aprendizaje y motivo del cierre",600)}
 <button disabled={!w.resultType||!w.lessons?.trim()} onClick={()=>change({status:"Cerrado",due:""})}>Marcar cerrado y revisar antes de guardar</button></>}
 </div></fieldset>
 <div className="csSave"><span>{dirty?"Sin guardar":"Versión "+rev} · {(weight/1024).toFixed(1)} / 24 KB</span><button onClick={save} disabled={!dirty||busy||weight>24500}>{busy?"Procesando…":"Guardar cambios"}</button>
 {weight>24500&&<span>Reduce el texto para guardar.</span>}{error&&<span role="alert">{error}</span>}{note&&<span role="status">{note}</span>}</div></div>
}
export default function Consulting(){
 const [rows,update]=useState([]),[file,set]=useState(null),[adding,create]=useState(false),[q,search]=useState(""),[filter,select]=useState(""),[error,fail]=useState(""),[busy,wait]=useState(true);
 async function load(id){
  wait(true);fail("");try{
   if(id){const data=await request("read",{ref:id});set(data);create(false)}
   else{set(null);create(false);update(await request("list"))}
  }catch(e){fail(e.message)}finally{wait(false)}
 }
 const [board,toggle]=useState(true);
 useEffect(()=>{load(new URLSearchParams(location.search).get("case"))},[]);
 async function move(r,status){
 if(busy)return;
 wait(true);try{
 const f=await request("read",{ref:r.id});
 if((f.work?.status||states[0])!==r.status)throw Error("El estado cambió. Actualiza el tablero.");
 const work=f.work||{plan:{title:"Hoja de ruta",message:"",goal:"",steps:[blankStep()],closing:""},due:""};
 if(status==="Cerrado"&&(!work.resultType||!work.lessons)){set(f);fail("Completa el balance en Cierre.");return}
 await request("save",{ref:r.id,payload:{...work,status},revision:f.rev});await load()
 }catch(e){fail(e.message)}finally{wait(false)}
 }
 const shown=rows.filter(r=>(!filter||(filter==="due"?nextDue(r):r.status===filter))&&plain([r.id,r.name,r.goal].join(" ")).includes(plain(q)));
 return <div className="csApp">{error&&<p role="alert">{error}</p>}
 {file?<Editor key={file.id} file={file} back={()=>load()} refresh={load}/>:adding?<NewFile close={()=>create(false)} created={load}/>:<>
 <div className="csHead"><div><small>CONSULTORÍA · ACCESO PRIVADO</small><h2>Expedientes</h2><span>{rows.length} casos · {rows.filter(nextDue).length} seguimientos pendientes</span></div><button onClick={()=>create(true)}><Plus size={17}/> Nuevo caso</button></div>
 <p>Los casos de Punto de partida aparecen aquí. Cada ficha dura 90 días desde su creación. Editarla no amplía ese plazo. Guarda el PDF final antes de la fecha indicada.</p>
 <div className="csPair"><label>Buscar<input type="search" placeholder="Cliente, referencia o meta" value={q} onChange={e=>search(e.target.value)}/></label><label>Estado<select value={filter} onChange={e=>select(e.target.value)}><option value="">Todos</option><option value="due">Seguimiento pendiente</option>{states.map(x=><option key={x}>{x}</option>)}</select></label></div>
 <button className="light" onClick={()=>toggle(!board)}>{board?"Ver lista":"Ver tablero"}</button>
 {busy?<p>Cargando…</p>:!shown.length?<div className="paper">{rows.length?"No se encontraron coincidencias.":"Aún no hay expedientes. Puedes iniciar uno manualmente o esperar el próximo caso."}</div>:board?<Board rows={shown} states={states} open={load} move={move}/>:shown.map(r=><button key={r.id} className="csRow" onClick={()=>load(r.id)}><span><small>{r.id} · {r.source}</small><strong>{r.name}</strong>{r.goal}</span><span>{r.status}<small>{r.due?"Seguimiento · "+r.due:"Sin fecha de seguimiento"}</small>{soon(r.expires)&&<b>Vence el {date(r.expires)}</b>}</span><ArrowRight size={20}/></button>)}
 <button className="light" disabled={busy} onClick={()=>load()}>Actualizar</button></>}</div>
}