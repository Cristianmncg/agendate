import {mailText,mailFrame} from "./mail.mjs";
import {brief,grade} from "./intake.mjs";
export const base="https://gestiona.cristianmncg.tech";
export function formatMail(subject,rows,link="",cta=""){
 const html=rows.map(([label,v],i)=>'<div style="padding:16px;margin:8px 0;border-radius:14px;overflow-wrap:anywhere;background:'+(i?"#fff7ef;color:#24211e":"#24211e;color:white")+'"><b style="color:'+(i?"#913400":"#ffae66")+'">'+mailText(label)+'</b><br>'+mailText(v).replaceAll("\n","<br>")+'</div>').join("");
 return {subject,text:[subject,...rows.map(r=>r.join("\n")),link].join("\n\n"),html:mailFrame("Punto de partida",html+(link?'<a style="display:inline-block;padding:14px 21px;background:#ff943c;color:#231d18;border-radius:28px;text-decoration:none" href="'+mailText(link)+'">'+mailText(cta)+'</a>':""))};
}
export function messages(d,ref,resource){
 const p=brief(d),g=grade(d),next={"Caliente":["Elegir horario","/agenda"],"Tibio":["Explorar recurso",resource],"Frío":["Ir a la comunidad","/comunidad"],"Por confirmar":["Consultar recursos",resource]}[g.band];
 const main=[["Situación",d.story],["Meta",d.goal],["Valor en juego",d.loss.join(" · ")]];
 const owner=formatMail("Caso "+ref+" · "+g.band,[["Revisión pendiente · "+ref,d.name+" · "+d.email+(d.wa&&d.phone?" · WhatsApp autorizado "+d.phone:"")],["Perfil",[d.profile,d.size,d.stage,p.intent].filter(Boolean).join(" · ")],...main,["Contexto adicional",d.extra||"Sin respuesta"],["Clasificación interna · v1.2",g.band+" · "+g.min+" a "+g.max+" de 10\n"+g.signals.map(s=>s.label+" · "+s.value+" ("+(s.points??"sin dato")+")").join("\n")],["Preguntas para conversar",[p.question,p.people,p.decision].join("\n")],["Atención","Responder en un máximo de tres días hábiles. Autorización para gestionar el caso y coordinar la conversación." ]],base+"/?view=dashboard","Gestionar seguimiento");
 const visitor=formatMail("Tu caso en Gestiona con Cristian · "+ref,[["Recibí tu caso · "+ref,"Te responderé en un máximo de tres días hábiles. Esta copia resume tus respuestas. Aún no has reservado una reunión."],...main,["Para nuestra conversación",p.question+" La conversación inicial dura 30 minutos y es gratuita. No incluye una auditoría ni un plan de implementación."]],base+next[1],next[0]);
 return {owner,visitor,next};
}