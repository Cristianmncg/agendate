import React,{useState} from "react";
import {ArrowUpRight,Copy,Check} from "lucide-react";
import {calculators} from "./calculators.mjs";
import {Finance} from "./Finance.jsx";
import {Cash,DecisionPair} from "./ValueSuite";
import {Contribution} from "./Contribution";
import {analytics} from "./Privacy";
import {supabase as db} from "./lib/supabaseClient";

export function CalculatorShelf({initial}){
 const standalone=initial>=0;
 const [index,select]=useState(standalone?initial:location.hash==="#caja"?12:0);
 const [status,setStatus]=useState("");
 const tool=calculators[index];
 const url=location.origin+tool.path;
 function jumpTo(selector){
  const container=document.getElementById("calcPreview");
  const visible=s=>Array.from(container.querySelectorAll(s)).find(el=>el.getClientRects().length);
  const target=visible(selector)||visible("input:invalid")||visible('[role="alert"],[role="status"]');
  if(!target)return;
  if(!target.matches("input,select,button"))target.tabIndex=-1;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:"start"});
 }
 function preview(i){
  select(i);setStatus("");
  if(window.matchMedia("(max-width:600px)").matches)
   document.getElementById("calcPreview")?.scrollIntoView({block:"start"});
  if(i<12&&analytics())db.rpc("tool_click",{idx:i}).then(()=>{});
 }
 async function copy(){
  try{await navigator.clipboard.writeText(url);setStatus(url)}
  catch{setStatus("manual")}
 }
 const Heading=standalone?"h1":"h2";
 return <div className="calcShelf" id="simulador">
 {standalone?<a href="/laboratorio#simulador">← Todas las calculadoras</a>:<>
 <h2>¿Qué quieres calcular?</h2>
 <p>Elige una herramienta para probarla aquí.</p>
 <div className="calcList" role="group" aria-label="Calculadoras">
 {calculators.map((c,i)=><button type="button" key={c.path} aria-pressed={i===index} aria-controls="calcPreview" onClick={()=>preview(i)}>{c.label}</button>)}
 </div>
 <details><summary>Enlaces directos de las calculadoras</summary>
 <div className="calcList">{calculators.map(c=><a key={c.path} href={c.path}>{c.label}</a>)}</div>
 </details></>}
 <div id="calcPreview">
 <header className="calcIntro">
 <div aria-live="polite"><Heading>{tool.title}</Heading><p>{tool.description}</p></div>
 <div className="calcActions">
 {!standalone&&<a href={tool.path} target="_blank" rel="noopener">Abrir en otra pestaña <ArrowUpRight size={17}/></a>}
 <button type="button" onClick={copy}>{status===url?<Check size={16}/>:<Copy size={16}/>}<span aria-live="polite">{status===url?"Enlace copiado":"Copiar enlace"}</span></button>
 {status==="manual"&&<input aria-label="Enlace para copiar" readOnly value={url} onFocus={e=>e.target.select()}/>}
 </div></header>
 <small>El enlace abre el ejemplo inicial sin compartir tus cifras.</small>
 <div className="plotJump">
 <button type="button" onClick={()=>jumpTo('select,input[type="number"],input[type="range"]')}>Editar datos ↑</button>
 <button type="button" onClick={()=>jumpTo("figure.gcPlot")}>Ver gráfica ↓</button>
 </div>
 <div hidden={index>=12}>{(!standalone||index<12)&&<Finance tab={index}/>}</div>
 <div hidden={index!==12}>{(!standalone||index===12)&&<Cash/>}</div>
 <div hidden={index!==13}>{(!standalone||index===13)&&<DecisionPair expanded/>}</div>
 <div hidden={index!==14}>{(!standalone||index===14)&&<Contribution/>}</div>
 </div>
 {standalone&&<><h2>Otras herramientas</h2><div className="calcList">{calculators.filter(c=>c!==tool).map(c=><a key={c.path} href={c.path}>{c.label}</a>)}</div></>}
 </div>
}
