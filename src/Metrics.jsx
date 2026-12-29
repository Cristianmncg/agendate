import {useEffect,useState} from "react";
import {supabase} from "./lib/supabaseClient";
export function Metrics(){
 const [rows,set]=useState([]),[live,status]=useState(false),[stamp,mark]=useState(""),[error,fail]=useState(false),[id,select]=useState("");
 useEffect(()=>{
  let active=true,version=0,timer;
  async function load(){
   const current=++version;
   const {data,error}=await supabase.from("live_event_metrics").select("*").order("event_date",{ascending:false});
   if(!active||current!==version)return;
   fail(!!error);
   if(!error){set(data);mark(new Date().toLocaleTimeString("es-CO"))}
  }
  const channel=supabase.channel("event-monitor").on("postgres_changes",{event:"UPDATE",schema:"public",table:"event_signal"},()=>{
   if(!timer)timer=setTimeout(()=>{timer=null;load()},300);
  }).subscribe(state=>{if(active){status(state==="SUBSCRIBED");if(state==="SUBSCRIBED")load()}});
  load();const interval=setInterval(load,15000);
  return ()=>{active=false;clearInterval(interval);clearTimeout(timer);supabase.removeChannel(channel)};
 },[]);
 const [from,setFrom]=useState(""),[to,setTo]=useState("");
 const shown=rows.filter(e=>(!id||e.id===id)&&(!from||e.event_date>=from)&&(!to||e.event_date<=to));
 async function download(){
 const XLSX=await import("xlsx"),wb=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(shown.map(e=>({Evento:e.title,Fecha:e.event_date,Vistas:e.view_count,Inscripciones:e.registered,Ingresos:e.attended,Cupo:e.capacity}))),"Eventos");
 XLSX.writeFile(wb,"estadisticas-eventos.xlsx");
 }
 async function report(){
  const {jsPDF}=await import("jspdf");
  const doc=new jsPDF();
  shown.forEach((e,i)=>{
   if(i)doc.addPage();
   doc.setFillColor(25,39,47);doc.rect(0,0,210,48,"F");
   doc.setTextColor(255,184,102);doc.setFontSize(12);doc.text("GESTIONA CON CRISTIAN    /    INFORME DE EVENTO",18,20);
   doc.setTextColor(255);doc.text(e.event_date+"   ·   Corte "+new Date().toLocaleString("es-CO"),18,34);
   doc.setTextColor(25,39,47);doc.setFontSize(19);doc.text(doc.splitTextToSize(e.title,170).slice(0,3),18,67);
   [["Vistas",e.view_count],["Inscripciones",e.registered],["Ingresos verificados",e.attended],["Ocupación",pct(e.registered,e.capacity)],["Asistencia",pct(e.attended,e.registered)]].forEach(([label,v],j)=>{
    const y=110+23*j;doc.setFontSize(13);doc.text(label,18,y);doc.text(String(v??"—"),186,y,{align:"right"});doc.line(18,y+6,186,y+6);
   });
   doc.setFontSize(11);doc.text(doc.splitTextToSize("Ocupación = inscripciones / capacidad. Asistencia = ingresos QR / inscripciones. Las vistas pueden incluir visitas repetidas. Un guion indica que falta una base de cálculo.",160),18,235);
  });
  doc.save("informe-eventos.pdf");
 }
 const sum=k=>shown.reduce((n,e)=>n+Number(e[k]||0),0);
 const pct=(a,b)=>b?Math.round(a/b*100)+"%":"—";
 return <div className="studio">
 <div className="between"><h2>Estadísticas de eventos</h2><small role="status">{error?"Sin conexión":live?"● En vivo":"Actualización cada 15 s"} · {stamp}</small></div>
 <div className="actions"><label>Desde<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Hasta<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><button disabled={!shown.length} onClick={download}>Excel</button><button disabled={!shown.length} onClick={report}>Informe para organizadores</button><button className="light" onClick={()=>window.print()}>Imprimir / PDF</button></div>
 <select aria-label="Filtrar evento" value={id} onChange={e=>select(e.target.value)}><option value="">Todos los eventos</option>{rows.map(e=><option key={e.id} value={e.id}>{e.title} · {e.event_date}</option>)}</select>
 <div className="tiles">{[["Vistas",sum("view_count")],["Inscripciones",sum("registered")],["Últimas 24 h",sum("recent")],["Asistencia QR",sum("attended")]].map(([label,n])=><div className="paper" key={label}>{label}<b className="metric">{stamp?n:"—"}</b></div>)}</div>
 <div className="paper"><h3>Conversión y asistencia</h3>
 {shown.length?<table><thead><tr>{["Evento","Vistas","Inscritos","Ocupación","Conversión","Ingresos QR","Asistencia"].map(x=><th key={x}>{x}</th>)}</tr></thead>
 <tbody>{shown.map(e=><tr key={e.id}><td>{e.title}<br/><small>{e.event_date}</small></td><td>{e.view_count}</td><td>{e.registered}</td><td>{e.capacity?<>{pct(e.registered,e.capacity)}<progress max={e.capacity} value={e.registered}/></>:"Sin límite"}</td><td>{pct(e.registered,e.view_count)}</td><td>{e.attended}</td><td>{pct(e.attended,e.registered)}</td></tr>)}</tbody></table>:<p>{stamp?"Sin eventos para mostrar.":"Consultando…"}</p>}
 <p>La conversión divide inscripciones entre vistas. La asistencia compara entradas validadas con inscripciones. Se cuenta una vista por evento y sesión de navegador.</p></div></div>
}
