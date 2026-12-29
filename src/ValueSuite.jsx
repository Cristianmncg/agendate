import React,{useState,useEffect} from "react";
import {topics,simulate,compare} from "./decisionModels.mjs";
import {Export} from "./Decisions.jsx";
import {dims} from "./valueMap.mjs";
import {Share} from "./Sharing";
import "./valueSuite.css";
export function usePreference(key,initial){
 const [value,set]=useState(()=>{try{return JSON.parse(localStorage.getItem(key))??initial}catch{return initial}});
 function save(next){set(next);try{localStorage.setItem(key,JSON.stringify(next))}catch{}}
 return [value,save];
}
export function Observatory({items,Tiles}){
 const [follow,save]=usePreference("gc-interests-v1",[]);
 const [filter,choose]=useState("");
 const cases=items.filter(i=>i.kind==="post"&&/^(observatorio|radiografía de negocios)/i.test(i.category||""));
 return <section className="studio valueSuite">
 <header className="valueHero"><small>GESTIONA CON CRISTIAN · ANÁLISIS</small><h1>Observatorio del valor</h1><p>Una decisión, sus consecuencias y una forma de ponerla a prueba.</p></header>
 {cases.length>0&&<><h2>Investigaciones y casos publicados</h2><Tiles items={cases}/></>}
 <h2>Decisiones en práctica</h2><p>Ejemplos ficticios. Guarda los temas que quieras seguir en este navegador.</p>
 <div className="actions">{["","Mis temas",...topics.map(t=>t[0])].map(t=><button key={t} className={filter===t?"":"light"} aria-pressed={filter===t} onClick={()=>choose(t)}>{t||"Todos"}</button>)}</div>
 {filter==="Mis temas"&&!follow.length&&<p>Selecciona «Todos» y sigue tu primer tema.</p>}
 {topics.filter(([k])=>!filter||filter===k||filter==="Mis temas"&&follow.includes(k)).map(([k,title,body,test,kind])=><article className="paper" key={k}>
 <div className="between"><small>{k}</small><button className="light" aria-pressed={follow.includes(k)} onClick={()=>save(follow.includes(k)?follow.filter(v=>v!==k):[...follow,k])}>{follow.includes(k)?"Dejar de seguir":"Seguir tema"}</button></div>
 <h3>{title}</h3><p>{body}</p><details><summary>Prueba de la semana</summary><p>{test}</p></details>
 <div className="actions"><a href={k==="Precios"?"/laboratorio#caja":"/comunidad"}>{k==="Precios"?"Simular mis precios":"Conversar en comunidad"} →</a><a href={"/punto-de-partida?reto="+kind}>Revisar mi caso</a></div></article>)}
 <Share view="observatory" title="Observatorio del valor"/></section>
}
const money=x=>x.toLocaleString("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0});
const labels=["Precio por unidad","Costo variable por unidad","Demanda mensual","Capacidad mensual","Costos fijos al mes","Caja inicial","Ventas cobradas al mes siguiente (%)","Utilidad mensual de otra alternativa"];
export function Cash(){
 useEffect(()=>{if(location.hash==="#caja")document.getElementById("caja")?.scrollIntoView()},[]);
 const [inputs,set]=useState(["30000","18000","150","140","1200000","500000","35","400000"]);
 const x=inputs.map(v=>v===""?NaN:Number(v)),r=simulate(x);
 const outputs=r?[["Unidades atendidas",r.sold],["Resultado mensual",r.margin,"COP"],["Diferencia con la alternativa",r.gap,"COP"],...r.flows.map((v,i)=>["Caja mes "+(i+1),v,"COP"]),...r.scenarios.map(v=>["Resultado con precio "+v.change+"%",v.profit,"COP"])]:[];
 return <section className="paper valueSuite" id="caja"><small>SIMULADOR · 6 MESES</small><h2>¿Cuánto efectivo me queda si vendo más?</h2>
 <p>Ejemplo editable en pesos colombianos. Cada mes se vende hasta la capacidad disponible, se paga al contado y se cobra el saldo pendiente del mes anterior. Sin cartera inicial, impuestos ni financiación.</p>
 <div className="tiles">{labels.map((l,i)=><label key={l}>{l}<input type="number" min="0" max={i===6?100:undefined} value={inputs[i]} onChange={e=>set(inputs.map((v,j)=>i===j?e.target.value:v))}/></label>)}</div>
 {!r?<p role="alert">Completa los importes sin negativos. Usa unidades enteras, precio positivo y un porcentaje de 0 a 100.</p>:<>
 <h3>{money(r.margin)} de resultado mensual</h3>
 <p>Atiendes {r.sold} unidades. {x[2]-r.sold} quedan por fuera de la capacidad. Frente a la alternativa obtienes {money(Math.abs(r.gap))} {r.gap>=0?"más":"menos"} por mes.</p>
 {r.flows.map((v,i)=><div className="flowLine" key={i}>Mes {i+1}<div><i style={{width:Math.abs(v)/Math.max(1,...r.flows.map(Math.abs))*100+"%",background:v<0?"#bb4822":"#26877c"}}/></div>{money(v)}</div>)}
 <p>{r.flows.some(v=>v<0)?"Para evitar saldos negativos al cierre de cada mes harían falta "+money(-Math.min(...r.flows))+" adicionales al inicio.":"El saldo de cierre se mantiene en cero o por encima durante los seis meses."}</p>
 <h3>Si cambia el precio y mantienes el volumen</h3>
 {r.scenarios.map(s=><p key={s.change}><b>{s.change>0?"+":""}{s.change}% · {money(s.profit)}</b> al mes. {s.needed===null?"Sin margen unitario positivo.":s.needed+" unidades para igualar la alternativa"+(s.needed>x[3]?" (supera tu capacidad).":".")}</p>)}
 <Export title="Caja, capacidad y precio" inputs={labels.map((k,i)=>[k,x[i]])} outputs={outputs} note="Demanda y costos constantes. No incluye impuestos ni financiación."/>
 <button className="light" onClick={()=>{try{sessionStorage.setItem("gc-lab",outputs.map(([label,v])=>label+": "+v).join(" · ").slice(0,500));location.assign("/?view=member&tab=consultoria")}catch{alert("No se pudo trasladar el resumen. Descarga el informe.")}}}>Llevar el resumen a mi portal</button>
 <a href="/punto-de-partida?reto=problema">Preparar una conversación sobre mis números →</a><p>Descarga el análisis para llevarlo a la reunión. Tus cifras permanecen aquí hasta que decidas compartirlas desde el portal.</p></>}</section>
}
export function DecisionPair(){
 const [v,set]=useState([[3,3,3,3],[3,3,3,3]]),[a,b]=compare(...v);
 return <details className="paper"><summary>Comparar dos decisiones</summary><p>Evalúa de 1 a 5. Un valor alto es favorable. Las ponderaciones son orientativas y el ejercicio es temporal.</p>
 {["Valor para el cliente · 40 %","Viabilidad · 30 %","Rapidez de aprendizaje · 20 %","Facilidad de revertir · 10 %"].map((s,i)=><div key={s}>{s}<div className="actions">{v.map((r,j)=><label key={j}>Opción {j?"B":"A"}<input type="range" min="1" max="5" value={r[i]} onChange={e=>set(v.map((row,z)=>j===z?row.map((n,y)=>i===y?+e.target.value:n):row))}/>{r[i]}</label>)}</div></div>)}
 <p>A · {a} / 5  ·  B · {b} / 5. {a===b?"Empate. ¿Qué dato cambiaría la decisión?":"Explora primero la opción "+(a>b?"A":"B")+" y contrasta sus supuestos."}</p></details>
}
export function GoalReview({w}){
 const [goals,set]=useState(dims.map(()=>4));
 return <details className="paper"><summary>Brechas y objetivos de la sesión</summary><p>Compara la revisión con una meta por dimensión. Ajusta y descarga las metas antes de salir. No se guardan en el expediente.</p>
 {dims.map((d,i)=><label key={i}>{d} · Inicio {w.scores?.[0]?.[i]||"—"} · Actual {w.scores?.[1]?.[i]||"—"} · Meta {goals[i]}<input type="range" min="1" max="5" value={goals[i]} onChange={e=>set(goals.map((n,j)=>i===j?+e.target.value:n))}/></label>)}
 <button type="button" onClick={async()=>{const {jsPDF}=await import("jspdf");const doc=new jsPDF();doc.setFontSize(19);doc.text("Gestiona con Cristian",18,24);doc.text("Evolución del valor",18,36);doc.setFontSize(11);doc.text(new Date().toLocaleDateString("es-CO")+"   /   "+(w.mapTitle||""),18,47);dims.forEach((d,i)=>{const start=w.scores?.[0]?.[i],end=w.scores?.[1]?.[i];doc.text(d,18,65+i*21);doc.text("Inicial "+(start||"—")+"     Actual "+(end||"—")+"     Meta "+goals[i],18,72+i*21)});doc.text(doc.splitTextToSize(w.mapDecision||"",165),18,204);doc.save("evolucion.pdf")}}>Descargar evolución en PDF</button></details>
}


