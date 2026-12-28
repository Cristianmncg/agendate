import {casePlan} from "./casePlan.mjs";
import {mailText,mailFrame} from "./mail.mjs";
import {questions} from "./starting.mjs";
export function caseMail(d,ref){
 const p=casePlan(d);
 const rows=[
 ["Meta del visitante",d.goal],
 ["Qué está pasando",d.case],
 ["Dato que conviene contrastar",d.detail],
 ["Pregunta para abrir la conversación",p.question],
 ["Qué necesita decidir",d.focus],
 ["Resultado que pueden acordar",p.outcome],
 ["Prueba sugerida",p.action],
 ["Indicador",p.metric],
 ["Criterio para decidir",p.rule],
 [questions(d)[1][1][1],d.context],
 ["Prioridad declarada","Urgencia "+(d.urgency||"sin indicar")+" · Impacto "+(d.impact||"sin indicar")],
 ["Contacto autorizado",d.name+" · "+d.email]
 ];
 const title=p.profile+" · "+p.stage+" · "+p.intent;
 const subject="Punto de partida · "+p.priority+" · "+ref;
 const note="Respuestas del visitante sin verificar. Autorizó el contacto para preparar la entrevista. Este informe no confirma una reserva.";
 const content=rows.map(([key,val],i)=>{
 const section={0:"El caso",3:"Para tu conversación",6:"Qué probar",9:"Contexto y contacto"}[i];
 return (section?'<h2 style="font:normal 24px Georgia;color:#28221e;margin:25px 0 8px">'+section+'</h2>':"")+
 '<div style="overflow-wrap:anywhere;padding:13px 14px;border-bottom:1px solid #eddfd3;background:'+(i===3||i===0?"#fff1e0":"#ffffff")+'"><b style="color:#94420b;font-size:13px">'+mailText(key)+'</b><br>'+mailText(val).replaceAll("\n","<br>")+'</div>';
 }).join("");
 return {subject,text:[subject,title,...rows.map(r=>r.join("\n")),note].join("\n\n"),html:mailFrame("Punto de partida · Informe privado",'<div style="font:16px/1.5 Arial;color:#27221f"><div style="background:#29231f;border-radius:16px;padding:22px;color:#fff"><b style="color:#ffad64">REF. '+mailText(ref)+' · '+mailText(p.priority)+'</b><h1 style="font:normal 28px Georgia;margin:10px 0">'+mailText(d.name)+'</h1>'+mailText(title)+'</div>'+content+'<p style="font-size:13px">'+note+'</p></div>')};
}
