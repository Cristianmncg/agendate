import {ToolPlot} from "./Plot";
import React,{useState} from "react";
import {download} from "./report.mjs";
import {tools} from "./decisions.mjs";
const format=new Intl.NumberFormat("es-CO",{maximumFractionDigits:4});
let sections=[];
const listeners=new Set();
function updateReport(next){sections=next;listeners.forEach(fn=>fn())}
function subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}
if(typeof window!=="undefined")window.addEventListener?.("pagehide",()=>updateReport([]));
export function Export({title,inputs,outputs,note}){
 const [status,set]=useState("");
 const all=React.useSyncExternalStore(subscribe,()=>sections,()=>sections);
 const snapshot=()=>[[title],["Fecha",new Date().toLocaleDateString("es-CO")],["Datos de entrada · COP salvo indicación"],...inputs,["Resultados"],...outputs.map(([k,v,u])=>[k,v??"Sin base de cálculo",typeof v==="number"?u||"":""]),[note]];
 async function save(type,combined=false){
  set("Generando…");
  try{
   await download(type,combined?[["Informe consolidado"],...all.flatMap((rows,i)=>[[String(i+1)+" · "+rows[0][0]],...rows.slice(1)])]:snapshot());
   set("");
  }catch{set("No se pudo descargar el archivo. Inténtalo de nuevo.")}
 }
 return <div className="gcBundle"><div className="actions">{["PDF","Excel"].map(t=><button disabled={status==="Generando…"} key={t} onClick={()=>save(t)}>Descargar {t}</button>)}<button type="button" className="light" disabled={all.length>=10} onClick={()=>updateReport([...all,snapshot()])}>Añadir al informe · {all.length}/10</button></div>
 {all.length>0&&<details><summary>Informe consolidado · {all.length}</summary>
 <p>Incluye los valores del momento en que añadiste cada cálculo. Se borra al recargar o salir de la página.</p>
 {all.map((r,i)=><div className="between" key={i}><strong>{i+1}. {r[0][0]} · {r[3]?.[1]}</strong><button type="button" className="light" onClick={()=>updateReport(all.filter((_,j)=>i!==j))}>Quitar</button></div>)}
 <div className="actions">{["PDF","Excel"].map(t=><button type="button" key={t} disabled={status==="Generando…"} onClick={()=>save(t,true)}>Informe en {t}</button>)}<button type="button" className="light" onClick={()=>updateReport([])}>Vaciar informe</button></div></details>}
 <span aria-live="polite">{status}</span></div>
}
export function Decisions({index}){
 const [drafts,set]=useState({});
 const t=tools[index];
 if(!t)return null;
 const raw=drafts[index]??t.fields.map(f=>f[1]);
 const values=raw.map(Number);
 const invalid=t.fields.findIndex(([,v,min=0,max=1e12,int],i)=>raw[i]===""||!Number.isFinite(values[i])||values[i]<min||values[i]>max||(int&&!Number.isInteger(values[i])));
 const error=invalid>=0?"Revisa el campo «"+t.fields[invalid][0]+"». Usa valores dentro del rango indicado.":t.check?.(values);
 const rows=error?[]:t.run(values);
 const update=v=>set({...drafts,[index]:v});
 return <div key={index}><h3>{t.title}</h3><p>{t.note}</p>
 <div className="finGrid"><div className="finInputs">{t.fields.map(([label,,min=0,max=1e12,int],i)=><label key={label}>{label}
 <input type="number" step={int?1:"any"} min={min} max={max} required title={format.format(min)+" a "+format.format(max)} value={raw[i]} onChange={e=>update(raw.map((x,j)=>i===j?e.target.value:x))}/></label>)}
 <button className="light" onClick={()=>update(null)}>Restaurar ejemplo</button></div>
 <div>{!error&&<ToolPlot key={values.join("/")} index={index} values={values} rows={rows}/>}<div role="status">{error||<dl>{rows.map(([label,v,u])=><div key={label}><dt>{label}</dt><dd>{typeof v==="number"?format.format(v)+" "+(u||""):v??"Sin base de cálculo"}</dd></div>)}</dl>}</div>
 {!error&&<Export title={t.name} inputs={t.fields.map(([label],i)=>[label,values[i]])} outputs={rows} note={t.note}/>}</div></div></div>
}