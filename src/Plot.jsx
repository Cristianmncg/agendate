import React,{useState} from "react";
import {balance,accumulated} from "./curves.mjs";
import "./plot.css";
const num=new Intl.NumberFormat("es-CO",{maximumFractionDigits:2});
const compact=new Intl.NumberFormat("es-CO",{notation:"compact",maximumFractionDigits:1});
const short={format:v=>{
 const text=compact.format(v);
 return text.length>7||(v!==0&&Math.abs(v)<.1)?v.toExponential(1).replace("+",""):text;
}};
const money=x=>"$ "+num.format(x);
const colors=["#65edd5","#ffab64"];
export function Plot({title,labels,unit,end,at,current,crossing=null,period=false,note}){
 const [cursor,set]=useState(null);
 const q=Math.min(end,cursor??current);
 const xs=period?Array.from({length:end+1},(_,i)=>i):[0,end];
 const vals=xs.flatMap(at);
 const lo=Math.min(0,...vals),hi=Math.max(0,...vals);
 const chart=React.useRef(null);
 const [width,resize]=useState(460);
 React.useEffect(()=>{
  const observer=new ResizeObserver(([entry])=>{if(entry.contentRect.width)resize(Math.max(224,Math.round(entry.contentRect.width)))});
  observer.observe(chart.current);
  return ()=>observer.disconnect();
 },[]);
 const span=width-73;
 const x=v=>v/end*span,y=v=>160-(v-lo)/(hi-lo||1)*150;
 const divisions=Math.min(end,span<240?2:4);
 const ticks=period?xs:Array.from({length:divisions+1},(_,i)=>Math.round(end*i/divisions));
 const read=at(q);
 return <figure className="gcPlot">
 <figcaption>{title}<small>COP</small></figcaption>
 <div className="plotRead">{labels.map((l,i)=><div key={l}><span style={{color:colors[i]}}>{l}</span><b>{money(read[i])}</b></div>)}</div>
 <svg ref={chart} viewBox={"0 0 "+width+" 202"} role="img" aria-label={title+". "+labels.map((l,i)=>l+" "+money(read[i])).join(", ")+". "+unit+" "+q}>
 <g transform="translate(64 7)">
 {[0,1,2,3].map(i=>{const v=lo+(hi-lo)*i/3;return <g key={i}><path d={"M0 "+y(v)+"h"+span} stroke="#ffffff26"/>{(hi!==lo||!i)&&<text x="-6" y={y(v)+4} textAnchor="end">{short.format(v)}</text>}</g>})}
 <path d={"M0 "+y(0)+"h"+span} stroke="#fff8"/>
 {ticks.map(v=><text key={v} x={x(v)} y="183" textAnchor={v===end?"end":v?"middle":"start"}>{short.format(v)}</text>)}
 {labels.map((l,i)=><polyline key={l} fill="none" stroke={colors[i]} strokeWidth="3" strokeDasharray={i?"7 4":undefined} points={xs.map(v=>x(v)+","+y(at(v)[i])).join(" ")}/>)}
 <path stroke="#ffffff99" strokeDasharray="3 4" d={"M"+x(q)+" 8V160"}/>
 {read.map((v,i)=><circle key={i} cx={x(q)} cy={y(v)} r="4" stroke="#112130" strokeWidth="2" fill={colors[i]}/>)}
 {crossing!==null&&<circle cx={x(crossing)} cy={y(at(crossing)[0])} r="7" fill="#122336" stroke="white" strokeWidth="3"/>}
 </g></svg>
 <div className="plotControl"><span>{unit} · {num.format(q)}</span><button type="button" disabled={q===current} onClick={()=>set(null)}>Volver al cálculo</button></div>
 <input type="range" aria-label={"Explorar "+unit} min="0" max={end} step="1" value={q} onChange={e=>set(+e.target.value)}/>
 <div className="plotNote">{note?note:<> {crossing===null?"Sin cruce en este intervalo":"○ Equilibrio en "+num.format(crossing)+" · "+money(at(crossing)[0])}<br/>{q!==current?"Simulación":"Resultado previsto"} · {money(read[0]-read[1])}{q!==current&&<div>Tu cálculo original sigue en {num.format(current)}.</div>}</>}</div>
 </figure>
}
export function BreakEven({m,sub}){
 const count=m.even;
 const difference=count===null?null:m.n-count;
 return <><Plot key={[m.price,m.unit,m.fixed,m.n].join("/")} title="Ingresos y costos" labels={["Ingresos","Costo total"]} unit={sub?"Suscriptores":"Operaciones"} current={m.n} {...balance(m.price,m.price-m.unit,m.fixed,m.n)}/>
 <div className="plotVerdict">{m.unit<=0?(m.fixed===0&&m.unit===0?"Ingresos y costos coinciden a cualquier volumen.":"Cada operación aporta cero o genera pérdida. Revisa el precio o el costo variable."):<><strong>Mínimo para cubrir costos · {num.format(count)}</strong><br/>{difference<0?"Te faltan "+num.format(-difference)+" para cubrir los costos.":difference===0?"Estás en el mínimo de operaciones necesario.":"Tu volumen previsto supera el mínimo en "+num.format(difference)+"."}</>}</div></>
}
export function CompareBars({items,title}){
 const data=items.filter(([,v])=>Number.isFinite(v));
 if(!data.length)return null;
 const max=Math.max(1,...data.map(([,v])=>Math.abs(v)));
 return <figure className="gcPlot"><figcaption>{title}<small>COP</small></figcaption>{data.map(([k,v])=><div className="plotBar" key={k}><span>{k}</span><b>{money(v)}</b><i><em style={{width:100*Math.abs(v)/max+"%",background:colors[+(v<0)]}}/></i></div>)}</figure>
}
export function ToolPlot({index,values:v,rows}){
 if(index===2){
 const points=accumulated(v);
 return <Plot title="Recuperación acumulada" labels={["Sin descuento","Con descuento"]} unit="Año" period current={5} end={5} at={i=>points[i]} note="El año 0 representa la inversión. La línea discontinua muestra el saldo descontado al cierre de cada año."/>
 }
 if(index===5){
 const [n,,p,f,c,k]=v;
 if(!n)return null;
 return <Plot title="Conversión y equilibrio" labels={["Ingresos","Costo total"]} unit="Usuarios de pago" current={rows[1][1]} {...balance(p,c-f,k+n*f,0,n)}/>
 }
 const sets=[["Pedido adicional",[1,3,4]],["Ingresos por periodo",[]],null,["Resultado y EBITDA",[]],["Valor y captación",[0,1,3]],null,["Resultado por escenario",[1,4,7]]];
 const [title,ids]=sets[index];
 return <CompareBars title={title} items={index===1?[["Antes",v[0]*v[2]],["Después",v[1]*v[3]]]:index===3?[["EBIT",v[0]],rows[0]]:ids.map(i=>rows[i])}/>
}
