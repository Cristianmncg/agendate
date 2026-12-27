export const mailText=value=>String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
export const primary="display:inline-block;background:#ff912e;color:#191815;font:bold 15px/22px Arial,sans-serif;padding:13px 20px;margin:4px 4px 4px 0;border-radius:28px;text-decoration:none";
export const secondary="display:inline-block;background:#f5f2ec;color:#23201b;font:bold 15px/22px Arial,sans-serif;padding:12px 19px;border:1px solid #d8d4ca;margin:4px 0;border-radius:28px;text-decoration:none";
export const highlight="background:#fff3e2;border-left:4px solid #ff8420;border-radius:0 12px 12px 0;padding:14px 16px;margin:18px 0;color:#211d19;font-size:16px;line-height:1.5";
// Pass trusted template markup only. Escape dynamic values at their insertion point.
export function mailFrame(label,content){
 const title=mailText(label);
 return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
 <style>@media(max-width:520px){.gcOuter{padding:10px 4px!important}.gcBody{padding:20px 15px!important}.gcBody h2{font-size:23px!important}.gcBody td,.gcBody th{padding:6px 3px!important;font-size:12px!important}}</style></head>
 <body style="margin:0;background:#f4f2ed;color:#1b1917;font-family:Arial,sans-serif">
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4f2ed"><tr><td class="gcOuter" align="center" style="padding:28px 10px">
 <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border-radius:22px;border:1px solid #e5e0d8;overflow:hidden">
 <tr><td align="left" bgcolor="#1a1918" style="border-radius:21px 21px 0 0;padding:22px 24px;color:#fff;font:bold 17px Arial,sans-serif">
 <span style="display:inline-block;background:#ff8922;color:#191714;font:italic bold 21px Georgia,serif;padding:7px;border-radius:12px;margin-right:7px">Gc</span> Gestiona con Cristian
 <div style="margin-top:23px;font:bold 12px/18px Arial,sans-serif;letter-spacing:1.7px;color:#ffac60;text-transform:uppercase">${title}</div></td></tr>
 <tr><td align="left" class="gcBody" style="padding:26px 28px;color:#302e29;font:16px/1.55 Arial,sans-serif;overflow-wrap:anywhere;word-break:break-word">${content}</td></tr>
 <tr><td align="left" style="border-top:1px solid #ece6dc;padding:18px 24px;font:13px/21px Arial,sans-serif;color:#625d54">
 <a href="https://gestiona.cristianmncg.tech/" style="color:#28251f;font-weight:bold;text-decoration:none">Gestiona con Cristian ↗</a><br>Valor, estrategia y mercadeo.</td></tr></table>
 </td></tr></table></body></html>`;
}
export async function optionalMail(client,address){
 const {data,error}=await client.rpc("delivery_token",{address});
 if(error||!data)return null;
 return (label,body)=>mailFrame(label,body+'<p style="font-size:13px;margin-top:24px"><a href="https://gestiona.cristianmncg.tech/?view=unsubscribe&amp;kind=reminders#'+data+'">Cancelar invitaciones y recordatorios</a> · <a href="https://gestiona.cristianmncg.tech/?view=privacy">Privacidad</a></p>');
}
