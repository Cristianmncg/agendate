import {Plot} from "./Plot";
import {useChoices,ChoiceStatus} from "./Choices";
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
 const [follow,save,pref]=useChoices("research",v=>typeof v==="string");
 const [filter,choose]=useState("");
 const cases=items.filter(i=>i.kind==="post"&&/^(observatorio|radiografía de negocios)/i.test(i.category||""));
 return <section className="studio valueSuite">
 <header className="valueHero"><small>GESTIONA CON CRISTIAN · ANÁLISIS</small><h1>Observatorio del valor</h1><p>Una decisión, sus consecuencias y una forma de ponerla a prueba.</p></header>
 {cases.length>0&&<><h2>Investigaciones y casos publicados</h2><Tiles items={cases}/></>}
 <h2>Decisiones en práctica</h2><p>Ejemplos ficticios. Sigue los temas que te interesan. <ChoiceStatus state={pref}/></p>
 <div className="actions">{["","Mis temas",...topics.map(t=>t[0])].map(t=><button key={t} className={filter===t?"":"light"} aria-pressed={filter===t} onClick={()=>choose(t)}>{t||"Todos"}</button>)}</div>
 {filter==="Mis temas"&&!follow.length&&<p>Selecciona «Todos» y sigue tu primer tema.</p>}
 {topics.filter(([k])=>!filter||filter===k||filter==="Mis temas"&&follow.includes(k)).map(([k,title,body,test,kind])=><article className="paper" key={k}>
 <div className="between"><small>{k}</small><button className="light" disabled={pref.busy} aria-pressed={follow.includes(k)} onClick={()=>save(follow.includes(k)?follow.filter(v=>v!==k):[...follow,k])}>{follow.includes(k)?"Dejar de seguir":"Seguir tema"}</button></div>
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
 <CashHistory inputs={inputs} restore={set}/>
 <h3>{money(r.margin)} de resultado mensual</h3>
 <p>Atiendes {r.sold} unidades. {x[2]-r.sold} quedan por fuera de la capacidad. Frente a la alternativa obtienes {money(Math.abs(r.gap))} {r.gap>=0?"más":"menos"} por mes.</p>
 <Plot title="Efectivo disponible" labels={["Caja al cierre"]} unit="Mes" current={6} end={6} period at={i=>[i?r.flows[i-1]:x[5]]} note="El mes 0 muestra la caja inicial. Los puntos bajo cero indican un faltante."/>
 {r.flows.map((v,i)=><div className="flowLine" key={i}>Mes {i+1}<div><i style={{width:Math.abs(v)/Math.max(1,...r.flows.map(Math.abs))*100+"%",background:v<0?"#bb4822":"#26877c"}}/></div>{money(v)}</div>)}
 <p>{r.flows.some(v=>v<0)?"Para evitar saldos negativos al cierre de cada mes harían falta "+money(-Math.min(...r.flows))+" adicionales al inicio.":"El saldo de cierre se mantiene en cero o por encima durante los seis meses."}</p>
 <h3>Si cambia el precio y mantienes el volumen</h3>
 {r.scenarios.map(s=><p key={s.change}><b>{s.change>0?"+":""}{s.change}% · {money(s.profit)}</b> al mes. {s.needed===null?"Sin margen unitario positivo.":s.needed+" unidades para igualar la alternativa"+(s.needed>x[3]?" (supera tu capacidad).":".")}</p>)}
 <Export title="Caja, capacidad y precio" inputs={labels.map((k,i)=>[k,x[i]])} outputs={outputs} note="Demanda y costos constantes. No incluye impuestos ni financiación."/>
 <button className="light" onClick={()=>{try{sessionStorage.setItem("gc-lab",outputs.map(([label,v])=>label+": "+v).join(" · ").slice(0,500));location.assign("/?view=member&tab=consultoria")}catch{alert("No se pudo trasladar el resumen. Descarga el informe.")}}}>Llevar el resumen a mi portal</button>
 <a href="/punto-de-partida?reto=problema">Preparar una conversación sobre mis números →</a><p>Descarga el análisis para llevarlo a la reunión. Tus cifras permanecen aquí hasta que decidas compartirlas desde el portal.</p></>}</section>
}
export function DecisionPair({expanded=false}={}){
 const [v,set]=useState([[3,3,3,3],[3,3,3,3]]),[a,b]=compare(...v);
 return <details open={expanded} className="paper"><summary>Comparar dos decisiones</summary><p>Evalúa de 1 a 5. Un valor alto es favorable. Las ponderaciones son orientativas y el ejercicio es temporal.</p>
 {["Valor para el cliente · 40 %","Viabilidad · 30 %","Rapidez de aprendizaje · 20 %","Facilidad de revertir · 10 %"].map((s,i)=><div key={s}>{s}<div className="actions">{v.map((r,j)=><label key={j}>Opción {j?"B":"A"}<input type="range" min="1" max="5" value={r[i]} onChange={e=>set(v.map((row,z)=>j===z?row.map((n,y)=>i===y?+e.target.value:n):row))}/>{r[i]}</label>)}</div></div>)}
 <figure className="gcPlot"><figcaption>Puntuación ponderada</figcaption>{[a,b].map((score,i)=><div className="plotBar" key={i}><span>Opción {i?"B":"A"}</span><b>{score} / 5</b><i><em style={{width:score*20+"%",background:i?"#ffab64":"#65edd5"}}/></i></div>)}</figure>
 <p>{a===b?"Empate. ¿Qué dato cambiaría la decisión?":"Explora primero la opción "+(a>b?"A":"B")+" y contrasta sus supuestos."}</p></details>
}
export function GoalReview({w,change}){
 const goals=w.goals||dims.map(()=>4),set=next=>change({goals:next});
 return <details className="paper"><summary>Brechas y objetivos del caso</summary><p>Compara la revisión con una meta por dimensión. Usa Guardar para conservar las metas en el expediente privado.</p>
 {dims.map((d,i)=><label key={i}>{d} · Inicio {w.scores?.[0]?.[i]||"—"} · Actual {w.scores?.[1]?.[i]||"—"} · Meta {goals[i]}<input type="range" min="1" max="5" value={goals[i]} onChange={e=>set(goals.map((n,j)=>i===j?+e.target.value:n))}/></label>)}
 <button type="button" onClick={async()=>{const {jsPDF}=await import("jspdf");const doc=new jsPDF();doc.setFontSize(19);doc.text("Gestiona con Cristian",18,24);doc.text("Evolución del valor",18,36);doc.setFontSize(11);doc.text(new Date().toLocaleDateString("es-CO")+"   /   "+(w.mapTitle||""),18,47);dims.forEach((d,i)=>{const start=w.scores?.[0]?.[i],end=w.scores?.[1]?.[i];doc.text(d,18,65+i*21);doc.text("Inicial "+(start||"—")+"     Actual "+(end||"—")+"     Meta "+goals[i],18,72+i*21)});doc.text(doc.splitTextToSize(w.mapDecision||"",165),18,204);doc.save("evolucion.pdf")}}>Descargar evolución en PDF</button></details>
}



export function CashHistory({inputs,restore}){
 const [rows,save,state]=useChoices("cash",v=>Array.isArray(v)&&v.length===9&&v.every(Number.isFinite)&&!!simulate(v.slice(1)));
 if(!state.member)return state.error?<p>{state.error}</p>:inputs?<p>Inicia sesión para guardar escenarios privados en Mi espacio.</p>:null;
 const base=inputs?simulate(inputs.map(Number)):rows.length?simulate(rows[0].slice(1)):null;
 return <details className="paper valueSuite"><summary>Mis escenarios de caja · {rows.length}/10</summary>
 <ChoiceStatus state={state}/>
 <p>Conserva hasta diez simulaciones en tu cuenta. Compara el resultado mensual con {inputs?"la simulación actual":"el escenario más reciente"}.</p>
 {inputs&&<button disabled={state.busy||rows.length>=10} onClick={()=>save([[Date.now(),...inputs.map(Number)],...rows])}>Guardar escenario</button>}
 {rows.map((row,i)=>{const r=simulate(row.slice(1));return <article key={i}><h3>{new Date(row[0]).toLocaleString("es-CO")}</h3>
 <p>Precio {money(row[1])} · {r.sold} unidades · Resultado {money(r.margin)} · Diferencia {money(r.margin-base.margin)}</p>
 <p>Caja al sexto mes {money(r.flows[5])}</p>
 <div className="actions">{restore?<button onClick={()=>restore(row.slice(1).map(String))}>Cargar valores</button>:<a href="/laboratorio#caja">Ir al simulador</a>}
 <button className="light" disabled={state.busy} onClick={()=>confirm("¿Eliminar este escenario de tu cuenta?")&&save(rows.filter((_,j)=>i!==j))}>Eliminar</button></div></article>})}</details>
}
