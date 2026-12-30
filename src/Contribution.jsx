import {CompareBars} from "./Plot";
import React,{useState} from "react";
import {Scenario} from "./Scenario";
const example=[[20,40000,24000],[35,36000,29000]];
const labels=["Pedidos entregados","Precio por pedido","Costo variable por pedido"];
const money=n=>n.toLocaleString("es-CO",{style:"currency",currency:"COP",maximumFractionDigits:0});
export function calculate([n,price,cost]){
 const unit=price-cost;
 return {unit,income:n*price,total:n*unit};
}
export function Contribution(){
 const [data,set]=useState(example);
 const valid=data.every(row=>row.every(n=>n!==""&&Number.isSafeInteger(Number(n))&&Number(n)>=0&&Number(n)<=999999999)&&row[0]<=1000000);
 const [a,b]=data.map(calculate);
 const delta=b.total-a.total;
 return <section className="contribution">
 <h2>Compara dos escenarios</h2><p>Prueba el ejemplo de los cuadernos o escribe tus cifras en pesos colombianos, sin puntos ni comas. Puedes guardar hasta cinco comparaciones durante esta sesión.</p>
 <div className="scenario">{data.map((row,i)=><fieldset key={i}><legend>{i?"Con el cambio":"Situación inicial"}</legend>{row.map((value,j)=><label key={j}>{labels[j]}<input type="number" min="0" max={j?999999999:1000000} step="1" inputMode="numeric" value={value} onChange={e=>set(data.map((r,k)=>i===k?r.map((v,h)=>j===h?e.target.value:v):r))}/></label>)}
 {valid&&<dl>{[["Ingresos",calculate(row).income],["Aporte por pedido",calculate(row).unit],["Aporte total",calculate(row).total]].map(([t,n])=><div key={t}><dt>{t}</dt><dd>{money(n)}</dd></div>)}</dl>}</fieldset>)}</div>
 {valid&&<CompareBars title="Aporte total" items={[["Inicial",a.total],["Con el cambio",b.total]]}/>}<div role="status">{valid?<><strong>{delta===0?"El aporte total sigue igual.":"El aporte total "+(delta>0?"sube ":"baja ")+money(Math.abs(delta))+"."}</strong>
 {a.total>0&&<p>{b.unit>0?"Con el nuevo aporte por pedido necesitas al menos "+Math.ceil(a.total/b.unit)+" pedidos para igualar o superar el aporte inicial.":"Con un aporte por pedido de cero o menos, aumentar la cantidad no permite alcanzar el aporte inicial."}</p>}</>:<p>Completa todos los campos con números enteros positivos o cero. El máximo es un millón de pedidos y nueve cifras por importe.</p>}</div>
 <Scenario {...{data,valid,set}}/><small>El aporte se calcula antes de los gastos fijos. Usa el mismo periodo en ambos escenarios.</small>
 <div className="actions"><button className="light" onClick={()=>set(example)}>Restaurar ejemplo</button><button className="light" onClick={()=>set([["","",""],["","",""]])}>Limpiar</button></div></section>
}