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
 const doc=new jsPDF(),ink="#222622",muted="#515953",orange="#F78328",rust="#A54112",line="#D6D7CD";
 doc.setProperties({title:p.title,author:"Cristian Cortes",subject:"Hoja de ruta"});
 const font=(size,style="normal",family="helvetica")=>doc.setFont(family,style).setFontSize(size);
 const put=(t,x,y,size,color=ink,style="normal",family="helvetica",align="left")=>
  font(size,style,family).setTextColor(color).text(t,x,y,{align});
 const wrap=(t,w,size,style,family)=>font(size,style,family).splitTextToSize(t.trim().replace(/\s+/g," "),w);
 const rule=y=>doc.setDrawColor(line).setLineWidth(.25).line(18,y,192,y);
 const label=(t,x,y,color=rust)=>put(t,x,y,8.5,color,"bold");
 const serial=i=>String(i).padStart(2,"0");
 let y;
 function header(){
  doc.setFillColor("#FFFCF6").rect(0,0,210,297,"F");
  doc.setFillColor(orange).roundedRect(18,13,12,12,3,3,"F");
  put("Gc",20,21.2,15,ink,"bolditalic","times");
  put("Gestiona con Cristian",34,20.7,11,ink,"bold");
  put("H O J A   D E   R U T A",192,20.7,9,muted,"bold","helvetica","right");
  rule(31);y=45;
 }
 function space(h){
  if(y+h<=273)return;
  doc.addPage();header();
  for(const t of wrap(p.title,174,16,"italic","times")){put(t,18,y,16,ink,"italic","times");y+=7}
  y+=6;
 }
 header();
 for(const t of wrap(p.title,171,30,"normal","times")){put(t,18,y,30,ink,"normal","times");y+=11.5}
 y+=1;
 if(p.message){
  for(const t of wrap(p.message,166,11)){put(t,18,y,11,muted);y+=5.3}
  y+=4;
 }
 const goal=wrap(p.goal,156,15,"normal","times"),gh=18+goal.length*6.4;
 space(gh+7);
 doc.setFillColor(ink).rect(18,y,174,gh,"F");
 doc.setFillColor(orange).rect(18,y,1.6,gh,"F");
 label("OBJETIVO ACORDADO",26,y+8,"#FFAD65");
 y+=16;
 for(const t of goal){put(t,26,y,15,"#FFFFFF","normal","times");y+=6.4}
 y+=12;
 const months="ene feb mar abr may jun jul ago sep oct nov dic".split(" ");
 const closing=p.closing?wrap(p.closing,170,12,"italic","times"):[];
 p.steps.forEach((s,i)=>{
  const a=wrap(s.action,118,11,"bold"),who=wrap(s.who,43,9.5),ev=wrap(s.evidence,118,10);
  const h=Math.max(20+who.length*4.4,15+a.length*5.2+ev.length*4.8);
  const tail=i===p.steps.length-1&&closing.length?17+closing.length*5.3:0;
  space(h+(h+tail<190?tail:0));
  rule(y);
  const [year,m,d]=s.date.split("-");
  put(serial(i+1),18,y+11,21,rust,"italic","times");
  put(d+" "+months[Number(m)-1]+" "+year,30,y+10,10,ink,"bold");
  who.forEach((t,j)=>put(t,18,y+18+j*4.4,9.5,muted));
  let z=y+9;
  for(const t of a){put(t,70,z,11,ink,"bold");z+=5.2}
  z+=1;
  for(const t of ev){put(t,70,z,10,muted);z+=4.8}
  y+=h;
 });
 if(closing.length){
  space(17+closing.length*5.3);
  rule(y);label("EN NUESTRA PRÓXIMA REVISIÓN",18,y+10);y+=17;
  for(const t of closing){put(t,18,y,12,ink,"italic","times");y+=5.3}
 }
 const n=doc.getNumberOfPages();
 for(let i=1;i<=n;i++){
  doc.setPage(i);rule(278);
  put("Cristian Cortes",18,286,11,ink,"italic","times");
  put("gestiona.cristianmncg.tech",50,286,9,muted);
  doc.link(50,282,40,5,{url:"https://gestiona.cristianmncg.tech"});
  put("Ref. "+ref,137,286,8.5,muted);
  put(serial(i)+" / "+serial(n),192,286,9,ink,"bold","helvetica","right");
 }
 return doc;
}
