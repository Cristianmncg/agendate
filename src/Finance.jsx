import {BreakEven,CompareBars} from "./Plot";
export const calculatorLabels=()=>tabs;
import {Decisions,Export} from "./Decisions.jsx";
import {tools} from "./decisions.mjs";
import React,{useState} from "react";
import {example,model} from "./finance.mjs";
const fmt=new Intl.NumberFormat("es-CO",{maximumFractionDigits:2});
const cop=x=>x==null?"—":"$ "+fmt.format(x);
const pct=(x,y)=>y?fmt.format(100*x/y)+" %":"—";
const count=n=>n===null?"Inalcanzable":fmt.format(n);
const tabs=["Equilibrio","Precios","Ventas","Estados financieros","ROI",...tools.map(t=>t.name)];
const valid=(val,max)=>val!==""&&Number.isFinite(+val)&&+val>=0&&+val<=max;
function Rows({rows}){
 return <dl>{rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
}
function Investment(){
 const [values,set]=useState([2000000,2800000,300000]);
 const [cost,returned,extra]=values.map(Number);
 const net=returned-cost-extra;
 return <div className="finGrid"><div><h3>Retorno de una inversión</h3>
 <p>Ejercicio independiente. Usa el mismo plazo para todas las cifras. Incluye en el retorno el capital recuperado.</p>
 {["Inversión inicial","Retorno bruto total","Gastos posteriores"].map((label,i)=><label key={label}>{label}<input type="number" min="0" max={1e12} value={values[i]} onChange={e=>set(values.map((v,j)=>i===j?e.target.value:v))}/></label>)}</div>
 <div role="status">{values.every(x=>valid(x,1e12))&&cost>0?<><CompareBars title="Retorno y recuperación" items={[["Capital y gastos",cost+extra],["Retorno bruto",returned],["Ganancia neta",net]]}/><Rows rows={[["Ganancia neta",cop(net)],["ROI del periodo",pct(net,cost)],["Retorno bruto para recuperar lo invertido",cop(cost+extra)]]}/><p>ROI = ganancia neta ÷ inversión inicial × 100. Este rendimiento es acumulado, sin anualizar ni descontar el valor del dinero en el tiempo.</p><Export title="ROI" inputs={[["Inversión inicial",cost],["Retorno bruto",returned],["Gastos posteriores",extra]]} outputs={[["Ganancia neta",net,"COP"],["ROI",net*100/cost,"%"],["Retorno de equilibrio",cost+extra,"COP"]]} note="ROI acumulado sobre la inversión inicial, sin anualizar."/></>:<p>Indica una inversión positiva y completa los montos entre 0 y un billón.</p>}</div></div>
}
export function Finance({tab=0}){
 const [type,choose]=useState(0),[data,set]=useState(example);
 const sub=type===1,fee=type===2;
 const fields=[
 ["price",fee?"Valor de cada transacción":sub?"Mensualidad":"Precio por pedido"],
 ...(fee?[["rate","Comisión sobre la transacción",100]]:[]),
 ["discount",fee?"Descuento sobre la comisión (%)":"Descuento (%)",100],
 ["cost",sub?"Costo por suscriptor activo":"Costo variable por operación"],
 ["fixed","Gastos fijos sin captación"],["marketing","Gasto en captación"],
 ["leads","Prospectos",100000],["clients","Nuevos clientes",100000],
 ...(sub?[["base","Suscriptores al inicio",100000],["lost","Bajas de la base inicial",100000]]:[["orders","Operaciones por cliente",100]]),
 ["capital","Caja inicial aportada"],["collected","Ingresos cobrados este mes (%)",100]
 ];
 const d=Object.fromEntries(Object.entries(data).map(([k,v])=>[k,Number(v)]));
 const error=fields.some(([k,,limit])=>!valid(data[k],limit??1e8)||!Number.isInteger(d[k]))?"Revisa los campos. Usa números enteros dentro de los límites indicados.":d.clients>d.leads?"Los nuevos clientes no pueden superar los prospectos.":sub&&d.lost>d.base?"Las bajas superan la base inicial.":"";
 const m=model(d,type);
 const results=[
 [["Operaciones previstas",count(m.n)],["Aporte por operación",cop(m.unit)],["Gastos fijos y captación",cop(m.fixed)],["Operaciones para cubrir costos",count(m.even)],["Resultado operativo",cop(m.profit)],["Margen operativo",pct(m.profit,m.revenue)]],
 [["Ingreso unitario tras descuento",cop(m.price)],["Margen de contribución",pct(m.unit,m.price)],["Recargo sobre costo variable",pct(m.unit,d.cost)],["Ingreso unitario mínimo al volumen actual",cop(m.floor)],["Operaciones para igualar el aporte sin descuento",count(m.match)]],
 [["Conversión de prospectos",pct(d.clients,d.leads)],["Costo por cliente nuevo",cop(d.clients?d.marketing/d.clients:null)],["Clientes activos",count(m.customers)],["Ingreso por cliente",cop(m.customers?m.revenue/m.customers:null)],...(sub?[["Tasa de bajas",pct(d.lost,d.base)],["Ingreso mensual recurrente",cop(m.revenue)]]:fee?[["Volumen intermediado",cop(m.n*d.price)]]:[]),["Ingresos del mes",cop(m.revenue)]]
 ];
 return <section className="contribution finance">
 <small>Simulador · COP</small>{tab<4&&<h2>¿Cómo gana dinero tu negocio?</h2>}

 <div hidden={tab!==4}><Investment/></div>
 <Decisions index={tab-5}/>
 {tab<4&&<>
 <label>Modelo de monetización<select value={type} onChange={e=>choose(+e.target.value)}>{["Venta directa","Suscripción mensual","Comisión por transacción"].map((name,i)=><option key={i} value={i}>{name}</option>)}</select></label>
 <p>{["Cada cliente nuevo realiza la misma cantidad de pedidos.","Cada suscriptor activo paga un mes completo, incluidas las altas. Las bajas salen antes del cobro.","Solo la comisión es ingreso propio. El descuento reduce tu comisión."][type]} Cambia de modelo para reutilizar los valores. Revisa el precio y el costo por unidad.</p>
 <div className="finGrid"><div className="finInputs">{fields.map(([key,label,max=1e8])=><label key={key}>{label}{key==="rate"?" (%)":""}<input type="number" required step="1" min="0" max={max} title={"0 – "+fmt.format(max)} value={data[key]} onChange={e=>set({...data,[key]:e.target.value})}/></label>)}<button className="light" onClick={()=>set(example)}>Restaurar ejemplo</button></div>
 <div role="status">{error||<>
 {tab===3?<CompareBars title="Movimiento del mes" items={[["Ingresos",m.revenue],["Cobros",m.receipts],["Pagos",m.fixed+m.variable],["Flujo operativo",m.flow]]}/>:<BreakEven m={m} sub={sub}/>}
 {tab<3?<><Rows rows={results[tab]}/><p>{[
 m.unit<=0?"La operación no aporta para cubrir gastos. Revisa el precio y el costo variable.":"Equilibrio = gastos fijos y captación ÷ aporte por operación, redondeado hacia arriba.",
 "El margen se calcula sobre el ingreso y el recargo sobre el costo. La comparación conserva el volumen original como referencia y supone costos unitarios constantes.",
 "La conversión y el costo de captación consideran solo clientes nuevos del mes."
 ][tab]}</p></>:<>
 <h3>Resultados del mes</h3><Rows rows={[["Ingresos",cop(m.revenue)],["Costos variables",cop(m.variable)],["Fijos y captación",cop(m.fixed)],["Resultado operativo",cop(m.profit)]]}/>
 <h3>Flujo de caja</h3><Rows rows={[["Caja inicial",cop(d.capital)],["Cobros",cop(m.receipts)],["Pagos",cop(m.variable+m.fixed)],["Flujo operativo",cop(m.flow)],["Caja final proyectada",cop(m.cash)]]}/>
 {m.cash<0?<p>Faltan {cop(-m.cash)} para cubrir pagos. Ajusta los cobros o el aporte inicial para obtener un balance financiado.</p>:<><h3>Balance de cierre</h3><Rows rows={[["Efectivo",cop(m.cash)],["Cuentas por cobrar",cop(m.due)],["Activos",cop(m.cash+m.due)],["Pasivos",cop(0)],["Patrimonio",cop(m.equity)]]}/></>}
 </>}
 <small>Proyección educativa de un mes. Se pagan todos los costos al contado. Sin deuda, inventarios, impuestos, depreciación ni saldos previos aparte de la caja inicial. El guion indica que falta una base de cálculo.</small>
 </>}</div></div>
 {!error&&<Export title={tabs[tab]+" · "+["Venta directa","Suscripción mensual","Comisión"][type]} inputs={fields.map(([k,label])=>[label+(k==="rate"?" (%)":""),d[k]])} outputs={tab<3?results[tab].map(([k,v])=>{const n=Number(v.replace(/[$ %.]/g,"").replace(",","."));return [k,Number.isFinite(n)?n:v,v.includes("%")?"%":v.includes("$")?"COP":""]}):[["Ingresos",m.revenue],["Costos variables",m.variable],["Fijos y captación",m.fixed],["Resultado operativo",m.profit],["Cobros",m.receipts],["Pagos",m.fixed+m.variable],["Flujo operativo",m.flow],["Caja final",m.cash],["Cuentas por cobrar",m.due],...(m.cash>=0?[["Activos",m.cash+m.due],["Pasivos",0],["Patrimonio",m.equity]]:[])]} note="Proyección mensual en COP sin impuestos, deuda, inventarios ni depreciación. Una caja negativa indica pagos sin financiar."/>}</>}
 <p>Las cifras se quedan en esta pantalla. Al salir se restablece el ejemplo.</p>
 </section>
}