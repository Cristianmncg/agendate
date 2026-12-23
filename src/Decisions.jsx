import React,{useState} from "react";
import {download} from "./report.mjs";
import {tools} from "./decisions.mjs";
const format=new Intl.NumberFormat("es-CO",{maximumFractionDigits:4});
export function Export({title,inputs,outputs,note}){
 const [status,set]=useState("");
 async function save(type){
  set("Generando…");
  try{
   await download(type,[[title],["Fecha",new Date().toLocaleDateString("es-CO")],["Datos de entrada · COP salvo indicación"],...inputs,["Resultados"],...outputs.map(([k,v,u])=>[k,v??"Sin base de cálculo",typeof v==="number"?u||"":""]),[note]]);
   set("");
  }catch{set("No se pudo descargar el archivo. Inténtalo de nuevo.")}
 }
 return <div className="actions">{["PDF","Excel"].map(t=><button disabled={status==="Generando…"} key={t} onClick={()=>save(t)}>Descargar {t}</button>)}<span aria-live="polite">{status}</span></div>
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
 <div><div role="status">{error||<dl>{rows.map(([label,v,u])=><div key={label}><dt>{label}</dt><dd>{typeof v==="number"?format.format(v)+" "+(u||""):v??"Sin base de cálculo"}</dd></div>)}</dl>}</div>
 {!error&&<Export title={t.name} inputs={t.fields.map(([label],i)=>[label,values[i]])} outputs={rows} note={t.note}/>}</div></div></div>
}