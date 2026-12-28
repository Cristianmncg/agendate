import React,{useState} from "react";
const fmt=v=>Math.round(v).toLocaleString("es-CO");
export function Scenario({data,valid,set}){
 const [discount,cut]=useState(10),[capacity,limit]=useState(100),[note,tell]=useState("");
 const [saved,store]=useState(()=>{try{return JSON.parse(sessionStorage.getItem("gc-pairs")||"[]")}catch{return []}});
 const [n,p,c]=data[0].map(Number),initial=n*(p-c),unit=p*(1-discount/100)-c;
 const need=unit>0&&initial>0?Math.ceil(initial/unit):null;
 const text=data.map(([q,v,k],i)=>(i?"B":"A")+": "+q+" pedidos a $"+fmt(v)+", costo variable $"+fmt(k)+", aporte $"+fmt(q*(v-k))).join(". ")+". Descuento en A: "+discount+" %. "+(need?"Meta: "+need+" pedidos. Capacidad: "+capacity+".":"Sin meta positiva comparable.");
 function save(items){try{sessionStorage.setItem("gc-pairs",JSON.stringify(items));store(items);tell("Escenarios actualizados en esta pestaña.")}catch{tell("El navegador no permite guardar el análisis.")}}
 async function report(){
 const {jsPDF}=await import("jspdf"),pdf=new jsPDF();
 pdf.setFontSize(22).text("Precio y capacidad",18,25).setFontSize(11).text("Gestiona con Cristian   /   COP · Antes de costos fijos",18,35);
 pdf.text(pdf.splitTextToSize(text,165),18,50);
 pdf.text("Aporte según el descuento sobre A, con el volumen inicial",18,98);
 const rows=[0,5,10,15,20].map(d=>n*(p*(1-d/100)-c)),scale=48/Math.max(1,...rows.map(Math.abs));
 rows.forEach((x,i)=>{const y=110+i*12;pdf.text(i*5+" %",18,y);pdf.setFillColor(x<0?"#983312":"#167869").rect(87,y-4,x*scale,4,"F");pdf.text("$"+fmt(x),140,y)});
 pdf.text(pdf.splitTextToSize(!need?"Revisa los márgenes antes de fijar una meta.":need>capacity?"Faltan "+(need-capacity)+" pedidos de capacidad para mantener el aporte inicial.":"La capacidad declarada permite cubrir el volumen calculado. Verifica la demanda.",165),18,185);
 pdf.save("Precio-y-capacidad.pdf")
 }
 return <details className="jc"><summary>Descuentos, capacidad y comparación de productos</summary>
 <p>Usa A y B como dos productos del mismo período. Para el descuento se toma A como base. Los costos por pedido se mantienen constantes.</p>
 <label>Descuento · {discount} %<input type="range" min="0" max="100" value={discount} onChange={e=>cut(+e.target.value)}/></label>
 <label>Capacidad máxima en pedidos<input type="number" min="0" max="1000000" value={capacity} onChange={e=>limit(e.target.value)}/></label>
 {valid&&capacity!==""&&Number.isInteger(+capacity)&&capacity>=0&&capacity<=1000000&&<>
 <p>{need?need+" pedidos para conservar el aporte de A. "+(need>capacity?"Faltan "+(need-capacity)+" pedidos de capacidad.":"Cabe en tu capacidad actual."):"No hay margen positivo comparable para calcular el volumen."}</p>
 <div className="jGrid">{[0,5,10,15,20].map(d=><div key={d}>−{d} % al mismo volumen<strong>$ {fmt(n*(p*(1-d/100)-c))}</strong></div>)}</div>
 <p>{text}</p><div className="actions"><button onClick={()=>save([{data,discount,capacity},...saved].slice(0,5))}>Guardar en esta pestaña</button><button onClick={report}>Informe PDF</button>
 <button onClick={()=>{try{sessionStorage.setItem("gc-lab",text);location.assign("/?view=member&tab=consultoria")}catch{tell("No se pudo conservar el análisis.")}}}>Llevar a mi asesoría →</button></div><p>En tu caso publicado elige «Traer análisis», revisa y comparte. Nada se envía automáticamente.</p></>}
 {saved.map((s,i)=><p key={i}><button className="light" onClick={()=>{set(s.data);cut(s.discount);limit(s.capacity)}}>Recuperar {i+1} · {s.data[0][0]} pedidos · {s.discount} %</button> <button className="light" onClick={()=>save(saved.filter((_,j)=>i!==j))}>Quitar</button></p>)}
 <p role="status">{note}</p></details>
}
