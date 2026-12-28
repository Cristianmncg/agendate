import React,{useRef,useState} from "react";
import {casePlan} from "../supabase/functions/_shared/casePlan.mjs";
import {questions,validate,paths} from "../supabase/functions/_shared/starting.mjs";
import {supabase} from "./lib/supabaseClient";

export default function StartingPoint({Captcha,agenda}){
 const [d,set]=useState({}),[step,go]=useState(0),[token,verify]=useState(""),[reset,renew]=useState(0),[busy,wait]=useState(false),[error,fail]=useState("");
 const [summary,remember]=useState(null),[previous,compare]=useState("");
 const [booking,open]=useState(false),[quote,show]=useState(null);
 React.useEffect(()=>{let active=true;supabase.from("portfolio").select("title,summary").eq("kind","quote").is("trashed_at",null).lte("published_at",new Date().toISOString()).order("featured",{ascending:false}).limit(1).then(({data})=>{if(active)show(data?.[0])});return()=>{active=false}},[]);
 const current=d.kind&&paths[d.kind]?.[5].indexOf(d.stage);

 async function pdf(){
 const {casePdf}=await import("./CasePdf.mjs");
 casePdf(summary||plan,id.current.slice(0,8),previous).save("mi-caso-"+id.current.slice(0,8)+".pdf")
 }
 const id=useRef(crypto.randomUUID()),lock=useRef(false);
 const steps=questions(d);
 const pages=[[steps[0][1]],[steps[0][0],steps[1][0]],[steps[1][1],steps[1][2]],[steps[2][0]],[steps[2][1],steps[2][2]],[steps[2][3]],[],[],steps[3]];
 const titles=["¿Cuál es tu reto hoy?","¿En qué etapa estás?","Tu situación actual","¿Qué quieres conseguir?","Lo que ya sabes","Define tu meta","¿Qué más debería saber?","Tu caso, en tus palabras","Comparte tu caso","Tu informe está en camino"];
 const plan=step>=7&&step<=8?casePlan(d):null;
 function book(link){if(link)sessionStorage.setItem("gc-case",id.current.slice(0,8));else sessionStorage.removeItem("gc-case");open(true)}

 function change(key,value){
  if(d[key]===value)return;
  const next={...d,[key]:value,consent:false};if(!value&&["urgency","impact"].includes(key))delete next[key];
  if(key==="kind")compare("");
  if(key==="kind")for(const k of ["stage","case","detail"])delete next[k];
  if(key==="profile")delete next.context;
  if(key==="intent")delete next.focus;
  id.current=crypto.randomUUID();set(next);fail("");
 }
 function move(n){go(n);fail("");verify("");window.scrollTo({top:0,behavior:"instant"})}
 async function submit(e){
  e.preventDefault();
  if(step<8)return move(step+1);
  if(lock.current||!token||!validate(d))return fail("Comprueba los campos y la verificación.");
  lock.current=true;wait(true);
  try{
   const res=await supabase.functions.invoke("starting-point",{body:{answers:d,token,id:id.current}});
   if(res.error||!res.data?.ok)throw Error();
   remember(plan);set({});move(9)
  }catch{fail("No pudimos confirmar el envío. Tus respuestas siguen en esta pantalla. Verifica de nuevo y reintenta.");verify("");renew(n=>n+1)}
  finally{lock.current=false;wait(false)}
 }
 return <div className="studio start gcIntake">
 <section className="paper"><small>PUNTO DE PARTIDA · {step<7?(step+1)+" DE 7":step===7?"RESUMEN":step===8?"CONTACTO OPCIONAL":"INFORME ENVIADO"}</small>
 <progress aria-label="Avance de la preparación" max="7" value={Math.min(7,step+1)}/><h1>{titles[step]}</h1>
 {step===9?<><p>El servicio de correo aceptó tu informe. Tu referencia es <b>{id.current.slice(0,8)}</b>. Aún no tienes una reunión confirmada.</p>
 <h3>Para aprovechar la conversación</h3><p>{summary.bring}</p>
 <div className="actions"><button onClick={()=>book(true)}>Elegir horario con mi referencia</button><button className="light" onClick={()=>book(false)}>Reservar sin vincular</button><button className="light" onClick={pdf}>Guardar PDF</button></div></>:<>
 {step===0&&<p>¿Tienes un reto en tu negocio y no sabes por dónde empezar? Cuéntame qué ocurre y qué te gustaría cambiar. Puedes guardar el resumen sin dar tu correo. Si me lo envías, estudiaré tu caso antes de proponerte una solución.</p>}
 {step===2&&<p>Describe un ejemplo breve. Evita datos sensibles, nombres de terceros o información confidencial.</p>}
 {step===5&&<p>Si todavía no tienes una meta concreta, cuéntame qué te gustaría entender.</p>}
 <form key={step} onSubmit={submit}><fieldset disabled={busy}>
 {step===6&&<fieldset><legend>Cómo lo percibes (opcional)</legend>{[["urgency","Urgencia",["Alta","Baja"]],["impact","Impacto",["Alto","Bajo"]]].map(([k,t,opts])=><label key={k}>{t}<select value={d[k]||""} onChange={e=>change(k,e.target.value)}><option value="">Aún no lo sé</option>{opts.map(x=><option key={x}>{x}</option>)}</select></label>)}<label>¿Hay algo que cambiaría mi forma de entender tu caso? (Opcional)<textarea rows={4} maxLength={600} placeholder="Un límite de presupuesto, una experiencia anterior, otra persona afectada…" value={d.extra||""} onChange={e=>change("extra",e.target.value)}/></label></fieldset>}

 {step===7&&<><div className="caseHero"><small>{plan.profile} · {plan.stage}</small><h2>Lo que quieres conseguir</h2><p>{plan.goal}</p></div>
 <h3>Lo que está pasando</h3><p>{plan.story}</p>{d.extra&&<p>{d.extra}</p>}
 <h3>Cómo te puedo acompañar</h3><p>{plan.support}</p>
 <aside><b>Una pregunta para conversar</b><p>{plan.question}</p></aside>
 <p>Este resumen recoge tus respuestas. Aún no he revisado tu caso. Si decides compartirlo, primero contrastaremos el contexto y las prioridades antes de hablar de posibles soluciones.</p>
 <details><summary>Revisar mis respuestas</summary>{steps.slice(0,3).flat().map(([k,label,o])=><p key={k}><b>{label}</b><br/>{o?o[d[k]][0]:d[k]}</p>)}</details>
 <details><summary>Comparar con otra etapa</summary><label>Etapa anterior (solo en el PDF)<select value={previous} onChange={e=>compare(e.target.value)}><option value="">Sin comparación</option>{paths[d.kind][5].map(s=><option key={s}>{s}</option>)}</select></label>
 {previous&&<p>{previous} → {d.stage} · {Math.abs(current-paths[d.kind][5].indexOf(previous))} etapas de diferencia.</p>}</details>
 <button type="button" onClick={pdf}>Descargar mi resumen en PDF</button>
 <p>Compartirlo es opcional. Después de enviarlo podrás consultar horarios para conversar.</p>
 {quote?.summary&&<blockquote>{quote.summary}<br/>— {quote.title}</blockquote>}</>}
 {pages[step].map(([k,label,options])=>!label?null:options?<fieldset key={k}><legend>{label}</legend><div className="choices">{Object.entries(options).map(([value,[text]])=><label key={value}><input type="radio" name={k} checked={d[k]===value} onChange={()=>change(k,value)} required/>{text}</label>)}</div></fieldset>:
 <label key={k}>{label}{step===8?<input type={k==="email"?"email":"text"} autoComplete={k} required maxLength={k==="name"?80:254} value={d[k]||""} onChange={e=>change(k,e.target.value)}/>:<textarea required rows={3} maxLength={600} value={d[k]||""} onChange={e=>change(k,e.target.value)}/>}</label>)}

 {step===8&&<><p>Las respuestas se procesan en una función de Supabase y se envían por Resend al correo de Cristian. No se guardan en la base de datos. El proveedor de correo y el buzón pueden conservar el mensaje.</p>
 <label><input type="checkbox" required checked={!!d.consent} onChange={e=>set({...d,consent:e.target.checked})}/> Autorizo el envío de mis datos y el contacto para preparar la entrevista. <a target="_blank" rel="noopener" href="?view=privacy">Privacidad</a></label>
 <Captcha purpose="starting_point" resetSignal={reset} onToken={verify}/>{!import.meta.env.VITE_TURNSTILE_SITE_KEY&&<p>Verificación no disponible. El envío está desactivado.</p>}
 </>}
 {error&&<p role="alert">{error}</p>}
 <div className="actions">{step>0&&<button type="button" className="light" onClick={()=>move(step-1)}>Atrás</button>}
 <button disabled={busy||step===8&&!token}>{step===8?busy?"Enviando…":"Enviar mi caso a Cristian":step===7?"Quiero compartir mi caso":step===6?"Ver mi resumen":step===0?"Contar mi caso →":"Continuar →"}</button></div>
 </fieldset></form></>}</section>
 {booking&&<div className="gcBooking" ref={node=>{if(node&&!node.dataset.ready){node.dataset.ready="1";node.scrollIntoView({block:"start"})}}}>{agenda}</div>}</div>
}
