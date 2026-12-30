export const profileURL="https://www.instagram.com/gestionaconcristian/";
export function cleanPost(raw){
 const m=String(raw).trim().match(/^https:\/\/(?:www\.)?instagram\.com\/(?:gestionaconcristian\/)?(p|reel)\/([A-Za-z0-9_-]{3,64})\/?(?:[?#].*)?$/i);
 return m?"https://www.instagram.com/"+m[1].toLowerCase()+"/"+m[2]+"/":"";
}
export function socialLink(href){
 return /^\/(?:blog|recursos|eventos|agenda|punto-de-partida|proyectos|comunidad|aula|laboratorio(?:\/[a-z0-9-]+)?)(?:\?(?:item|event)=[\w-]+)?$/.test(href);
}
export function poster(url){
 try{const u=new URL(url);return u.protocol==="https:"&&(/^(?:[\w-]+\.)+(?:cdninstagram\.com|fbcdn\.net)$/.test(u.hostname)||/^https:\/\/i\.imgur\.com\/[\w-]+\.(?:png|jpg|jpeg|webp)$/i.test(url))?url:""}catch{return ""}
}
