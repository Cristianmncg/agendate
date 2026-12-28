export const dims=["Creación","Comunicación","Entrega","Captura","Pérdidas controladas","Sostenibilidad"];
export function priority(v){return v.impact==="Alto"?(v.effort==="Bajo"?"Priorizar":"Planificar"):(v.effort==="Bajo"?"Si hay tiempo":"Posponer")}
const clean=(s,n)=>String(s||"").replace(/\s+/g," ").trim().slice(0,n);
export function reading(scores){
 const [a,b]=scores, both=[a,b].every(row=>dims.every((_,i)=>+row?.[i]>=1&&+row[i]<=5));
 const last=dims.every((_,i)=>+b?.[i])?b:a;
 const names=ids=>ids.map(i=>dims[i]).join(", ");
 const at=(arr,n)=>dims.map((_,i)=>i).filter(i=>+arr[i]===n);
 const low=Math.min(...last.map(Number));
 if(both){
 const delta=dims.map((_,i)=>b[i]-a[i]),hi=Math.max(...delta),lo=Math.min(...delta);
 if(hi===0&&lo===0)return "Las seis puntuaciones se mantienen. Revisa qué evidencia nueva respalda la valoración.";
 const n=lo<0?lo:hi;
 return (n<0?"Mayor retroceso":"Mayor avance")+" en "+names(at(delta,n))+" ("+(n>0?"+":"")+n+(Math.abs(n)===1?" punto).":" puntos).");
 }
 return low===Math.max(...last.map(Number))?"Las seis dimensiones tienen la misma puntuación ("+low+"/5).":"Menor puntuación en "+names(at(last,low))+" ("+low+"/5).";
}
export function valuePdf(jsPDF,{scores,opps=[],mapTitle,mapIntro,mapConclusion,mapDecision}){
 const rows=[0,1].map(k=>dims.map((_,i)=>/^[1-5]$/.test(scores?.[k]?.[i])?Number(scores[k][i]):null));
 const ready=rows.map(r=>r.every(Boolean));
 if(!ready.some(Boolean))throw Error("Completa al menos una evaluación.");
 const doc=new jsPDF(),ink="#222622",muted="#505853",rust="#AA4611",green="#086B61",orange="#F78328",paper="#FFFCF6";
 const title=clean(mapTitle,80)||"Mapa de valor";
 doc.setProperties({title,author:"Cristian Cortes",subject:"Mapa de valor"});
 const font=(size,weight="normal",family="helvetica")=>doc.setFont(family,weight).setFontSize(size);
 const text=(t,x,y,size=10,c=ink,w="normal",family="helvetica",align="left")=>font(size,w,family).setTextColor(c).text(String(t),x,y,{align});
 const rule=y=>doc.setDrawColor("#D8D8CE").setLineWidth(.25).line(18,y,192,y);
 const tag=(t,x,y,c=rust)=>text(t,x,y,8.5,c,"bold");
 let y;
 function header(){
 doc.setFillColor(paper).rect(0,0,210,297,"F").setFillColor(orange).roundedRect(18,13,12,12,3,3,"F");
 text("Gc",20,21,15,ink,"bolditalic","times");text("Gestiona con Cristian",34,21,11,ink,"bold");
 text("M A P A   D E   V A L O R",192,21,9,muted,"bold","helvetica","right");rule(31);y=45;
 }
 function space(h){if(y+h>272){doc.addPage();header();const lines=font(14,"italic","times").splitTextToSize(title,173);for(const l of lines){text(l,18,y,14,ink,"italic","times");y+=6}y+=6}}
 header();
 for(const l of font(27,"normal","times").splitTextToSize(title,171)){text(l,18,y,27,ink,"normal","times");y+=10}
 if(mapIntro)for(const l of font(10.5).splitTextToSize(clean(mapIntro,180),170)){text(l,18,y,10.5,muted);y+=5}
 y+=2;
 const center=y+40,point=(i,v)=>[59+6.5*v*Math.sin(i*Math.PI/3),center-6.5*v*Math.cos(i*Math.PI/3)];
 const path=(values,c,size)=>{doc.setDrawColor(c).setLineWidth(size);values.forEach((n,i)=>doc.line(...point(i,n),...point(i+1,values[(i+1)%6])))};
 for(let n=1;n<=5;n++)path(dims.map(()=>n),"#C9CCC3",.23);
 dims.forEach((_,i)=>{doc.line(59,center,...point(i,5));const [x,h]=point(i,5.95);text("0"+(i+1),x,h+1,9,muted,"bold","helvetica","center")});
 if(ready[1])path(rows[1],green,.95);
 doc.setLineDashPattern([1.6,1],0);if(ready[0])path(rows[0],rust,.65);doc.setLineDashPattern([],0);
 if(ready[1])rows[1].forEach((n,i)=>doc.setFillColor(green).circle(...point(i,n),1.6,"F"));
 if(ready[0])rows[0].forEach((n,i)=>{const [x,h]=point(i,n);doc.setFillColor(rust).rect(x-.85,h-.85,1.7,1.7,"F")});
 tag("DIMENSIÓN",103,y+6,muted);tag("Inicial",151,y+6,rust);tag("Revisión",165,y+6,green);tag("Dif.",186,y+6,muted);
 dims.forEach((name,i)=>{
 const h=y+17+i*10,a=rows[0][i],b=rows[1][i];
 doc.setDrawColor("#D8D8CE").setLineWidth(.2).line(103,h-6.4,192,h-6.4);
 text("0"+(i+1),103,h,8,muted);text(name,110,h,9.5);
 text(a||"—",154,h,10,rust,"bold");text(b||"—",171,h,10,green,"bold");
 text(a&&b?(b>a?"+":"")+(b-a):"—",191,h,10,ink,"bold","helvetica","right")
 });
 y+=85;
 tag("CÓMO LEER EL RADAR",18,y);
 const guide="Del centro al borde, 1 indica atención prioritaria y 5 una práctica consolidada. "+(ready.every(Boolean)?"Naranja discontinuo para el inicio y verde continuo para la revisión.":"Solo se dibujan las evaluaciones completas. El guion indica que falta una valoración.")+" Más puntos en pérdidas indican mayor control.";
 y+=6;
 for(const l of font(10).splitTextToSize(guide,172)){text(l,18,y,10,muted);y+=4.7}
 y+=3;
 const note=clean(mapConclusion,440)||"";
 const facts=font(14,"normal","times").splitTextToSize(reading(rows),157);
 const notes=note?font(10.5).splitTextToSize(note,157):[];
 const height=16+facts.length*6+notes.length*5+4;
 space(height);doc.setFillColor(ink).rect(18,y,174,height,"F").setFillColor(orange).rect(18,y,1.6,height,"F");
 tag("LECTURA DEL CASO",26,y+8,"#FFAF68");y+=16;
 for(const l of facts){text(l,26,y,14,paper,"normal","times");y+=6}
 for(const l of notes){text(l,26,y,10.5,paper);y+=5}
 y+=9;
 const order=["Priorizar","Planificar","Si hay tiempo","Posponer"];
 for(const item of opps.filter(v=>v.text?.trim()).slice(0,5).sort((a,b)=>order.indexOf(priority(a))-order.indexOf(priority(b)))){
 const lines=font(10.5).splitTextToSize(clean(item.text,80),134);
 space(6+lines.length*5);rule(y);y+=6;tag(priority(item).toUpperCase(),18,y);
 for(const l of lines){text(l,55,y,10.5);y+=5}
 }
 if(mapDecision){
 const lines=font(12,"italic","times").splitTextToSize(clean(mapDecision,260),170);
 space(11+(lines.length-1)*5.3);rule(y);tag("PRÓXIMA DECISIÓN",18,y+6);y+=12;
 for(const l of lines){text(l,18,y,12,ink,"italic","times");y+=5.3}
 }
 const count=doc.getNumberOfPages();
 for(let i=1;i<=count;i++){doc.setPage(i);rule(278);text("Cristian Cortes",18,286,11,ink,"italic","times");text("gestiona.cristianmncg.tech",50,286,9,muted);text("0"+i+" / 0"+count,192,286,9,ink,"bold","helvetica","right")}
 return doc
}

