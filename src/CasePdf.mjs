import {jsPDF} from "jspdf";
export function casePdf(plan,ref,previous){
 const doc=new jsPDF(),ink="#26221f",rust="#a5440c",orange="#ff943c",cream="#fff8ef";
 const box=(x,y,w,h,c,r=4)=>doc.setFillColor(c).roundedRect(x,y,w,h,r,r,"F");
 function label(t,x,y,size=10,color=ink,style="normal",font="helvetica"){
  doc.setFont(font,style).setFontSize(size).setTextColor(color).text(t,x,y);
 }
 function paragraphs(t,x,y,w,size=12,color=ink,style="normal",font="helvetica"){
  doc.setFont(font,style).setFontSize(size);
  const lines=doc.splitTextToSize(t.replace(/\s+/g," ").trim(),w);
  for(const line of lines){label(line,x,y,size,color,style,font);y+=size*.48}
  return y;
 }
 function page(no){
  if(no>1)doc.addPage();
  box(0,0,210,297,"#fffcf7",0);
  box(16,14,12,12,orange,3);label("Gc",18,22,13,ink,"bolditalic","times");
  label("Gestiona con Cristian",32,22,12,ink,"bold");
  label("PUNTO DE PARTIDA    /    "+ref,128,22,9,rust,"bold");
  doc.setDrawColor("#dfd6ca").line(16,276,194,276);
  label("Orientación inicial basada en tus respuestas",16,285,9);
  label("0"+no+"   /   02",177,285,9,ink,"bold");
 }
 page(1);
 box(16,36,178,68,ink,6);
 label(plan.profile+"   /   "+plan.stage,24,50,11,orange,"bold");
 paragraphs(plan.question,24,69,160,25,"#ffffff","normal","times");
 label(plan.intent,24,94,11,"#ffbf85");
 label("TU META",17,119,10,rust,"bold");
 let y=paragraphs(plan.goal,17,129,175,plan.goal.length>430?9.5:11);
 if(previous){label("Etapa anterior: "+previous+"   /   Actual: "+plan.stage,17,y+4,10);y+=12}
 y=Math.max(162,y+9);
 label("Cómo te ayudaré",17,y,21,ink,"normal","times");
 y=paragraphs(plan.support,17,y+10,173,12);
 box(16,y+4,178,38,"#ffead5");
 label("QUÉ BUSCAMOS DEJAR RESUELTO",23,y+15,10,rust,"bold");
 paragraphs(plan.outcome,23,y+25,162,12);
 page(2);
 label("Tu primera prueba",16,48,29,ink,"normal","times");
 label(plan.priority+"   /   "+plan.intent,17,60,11,rust,"bold");
 y=77;
 for(const [i,[title,text]] of [["Qué hacer",plan.action],["Qué medir",plan.metric],["Cómo interpretar el resultado",plan.rule]].entries()){
  box(16,y-6,12,12,orange,6);label("0"+(i+1),19.5,y+1.5,10,ink,"bold");
  label(title,34,y+1,14,ink,"bold");y=paragraphs(text,34,y+10,156,12)+12;
 }
 box(16,190,178,47,cream);
 label("Antes de conversar",23,201,16,ink,"bold");
 paragraphs(plan.bring,23,211,162,11);
 paragraphs(plan.pacing,23,225,162,10,rust);
 box(16,246,178,18,ink,6);label("Consultar horarios con Cristian",24,257,12,"#ffffff","bold");
 label("AGENDA   >",162,257,10,orange,"bold");
 doc.link(16,246,178,18,{url:"https://gestiona.cristianmncg.tech/agenda"});
 return doc;
}
