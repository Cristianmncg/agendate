import {casePlan} from "./casePlan.mjs";
import {mailText,mailFrame} from "./mail.mjs";
import {questions} from "./starting.mjs";
export function caseMail(d,ref){
 const p=casePlan(d);
 const rows=[
 ["Lo que espera conseguir",d.goal],
 [questions(d)[1][2][1],d.case],
 [questions(d)[1][1][1],d.context],
 [questions(d)[2][1][1],d.detail],
 [questions(d)[2][2][1],d.focus],
 ["Lo que no cabía en las preguntas",d.extra?.trim()||"Sin comentarios adicionales"],
 ["Percepción del visitante",p.priority],
 ["Para entender la situación",p.question],
 ["Otra perspectiva",p.people],
 ["La decisión pendiente",p.decision],
 ["Contacto autorizado",d.name+" · "+d.email]
 ];
 const title=p.profile+" · "+p.stage+" · "+p.intent;
 const subject="Punto de partida · "+p.intent+" · "+ref;
 const note="Respuestas del visitante sin verificar. Autorizó el contacto para preparar la entrevista. Este informe no confirma una reserva.";
 const content=rows.map(([key,val],i)=>{
 const section={0:"El caso en sus palabras",3:"Contexto para tu revisión",7:"Preguntas abiertas para la entrevista",10:"Contacto"}[i];
 return (section?'<h2 style="font:normal 24px Georgia;color:#28221e;margin:25px 0 8px">'+section+'</h2>':"")+
 '<div style="overflow-wrap:anywhere;padding:13px 14px;border-bottom:1px solid #eddfd3;background:'+(i===5||i===0?"#fff1e0":"#ffffff")+'"><b style="color:#94420b;font-size:13px">'+mailText(key)+'</b><br>'+mailText(val).replaceAll("\n","<br>")+'</div>';
 }).join("");
 return {subject,text:[subject,title,...rows.map(r=>r.join("\n")),note].join("\n\n"),html:mailFrame("Punto de partida · Informe privado",'<div style="font:16px/1.5 Arial;color:#27221f"><div style="background:#29231f;border-radius:16px;padding:22px;color:#fff"><b style="color:#ffad64">REF. '+mailText(ref)+' · '+"PENDIENTE DE REVISIÓN"+'</b><h1 style="font:normal 28px Georgia;margin:10px 0">'+mailText(d.name)+'</h1>'+mailText(title)+'</div>'+content+'<p style="font-size:13px">'+note+'</p></div>')};
}
