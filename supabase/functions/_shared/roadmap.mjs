import {formatMail} from "./intakeMail.mjs";
const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
export const blankStep=()=>({action:"",who:"",date:"",evidence:""});
export function publicPlan(input) {
 const p=input||{};
 return {title:clean(p.title,100),goal:clean(p.goal,450),message:clean(p.message,600),
 steps:(Array.isArray(p.steps)?p.steps:[]).slice(0,10).map(x=>({action:clean(x?.action,280),who:clean(x?.who,90),date:clean(x?.date,10),evidence:clean(x?.evidence,200)})),
 closing:clean(p.closing,350)};
}
export function planError(p){
 if(!p.title||!p.goal||!p.steps.length)return "Indica un título, un objetivo y al menos una acción.";
 const i=p.steps.findIndex(x=>!x.action||!x.who||!x.evidence||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(Date.parse(x.date))||new Date(x.date).toISOString().slice(0,10)!==x.date);
 if(i>=0)return "Completa la acción "+(i+1)+" con responsable, fecha y evidencia de avance.";
 return "";
}
const date=s=>s.split("-").reverse().join("/");
export function planMail(p,ref){
 return formatMail("Tu hoja de ruta · Gestiona con Cristian · "+ref,[
 ["Hoja de ruta · "+ref,p.title],...(p.message?[["Antes de empezar",p.message]]:[]),["Objetivo acordado",p.goal],
 ...p.steps.map((x,i)=>["Acción "+(i+1)+" · "+date(x.date),x.action+"\nResponsable: "+x.who+"\nCómo comprobarlo: "+x.evidence]),
 ...(p.closing?[["Seguimiento",p.closing]]:[]),["Cristian Cortes","Adjunto tu hoja de ruta en PDF. Puedes responder a este correo para revisar lo que necesites."]]);
}
export function roadmapPdf(jsPDF,p,ref){
 const doc=new jsPDF(),ink="#232221",rust="#903E0C",orange="#FFA451";
 const text=(t,x,y,size=11,c=ink,w="normal")=>doc.setFont("helvetica",w).setTextColor(c).setFontSize(size).text(t,x,y);
 const lines=(t,size,w=169,weight="normal")=>doc.setFont("helvetica",weight).setFontSize(size).splitTextToSize(t.replace(/\s+/g," ").trim(),w);
 let y=0;
 function header(){
  doc.setFillColor(ink).rect(0,0,210,28,"F");text("Gestiona con Cristian",17,17,14,orange,"bold");text("HOJA DE RUTA     /     "+ref,128,17,10,"#ffffff");y=43;
 }
 function space(h){if(y+h>269){doc.addPage();header()}}
 function block(title,value){
  if(!value)return;
  const wrap=lines(value,11);space(16+wrap.length*5.5);text(title,18,y,11,rust,"bold");y+=8;
  for(const line of wrap){text(line,18,y);y+=5.5}y+=6;
 }
 header();
 for(const t of lines(p.title,21,171,"bold")){text(t,17,y,21,ink,"bold");y+=9}
 y+=7;block("Antes de empezar",p.message);block("Objetivo acordado",p.goal);
 p.steps.forEach((s,i)=>{
  const a=lines(s.action,12,160,"bold"),who=lines("Responsable: "+s.who,10,160),ev=lines("Cómo comprobarlo: "+s.evidence,10,160);
  const height=22+a.length*6+(ev.length+who.length)*5;
  space(height+6+(i===p.steps.length-1&&p.closing?18+lines(p.closing,11).length*5.5:0));doc.setFillColor("#FFF2E2").roundedRect(17,y-4,176,height,4,4,"F");
  text("ACCIÓN "+(i+1),24,y+4,10,rust,"bold");text(date(s.date),157,y+4,10,rust,"bold");y+=13;
  for(const t of a){text(t,24,y,12,ink,"bold");y+=6}
  y+=2;for(const t of [...who,...ev]){text(t,24,y,10);y+=5}y+=10;
 });
 block("Seguimiento",p.closing);
 const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setDrawColor("#ddceb9").line(17,276,193,276);text("Cristian Cortes    /    gestiona.cristianmncg.tech",17,285,9);text(i+" / "+n,179,285,10)}
 return doc;
}