import {readFile} from "node:fs/promises";
import {createClient} from "@supabase/supabase-js";
const origin="https://gestiona.cristianmncg.tech";
const kinds={blog:"post",recursos:"resource",proyectos:"project",opiniones:"quote",aula:"course"};
const escape=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
export default async function share(req,res){
 const {section,item,event}=req.query,show=section==="eventos",id=show?event:item;
 if(!(show||Object.hasOwn(kinds,section))||typeof id!=="string"||id.length>100)return res.status(404).end();
 const canonical=origin+"/"+section+"?"+(show?"event":"item")+"="+encodeURIComponent(id);
 let page;
 try{page=await readFile("dist/app.html","utf8")}catch{
 const r=await fetch(origin+"/app.html",{signal:AbortSignal.timeout(4500)});
 if(!r.ok)return res.redirect(302,"/?view="+(show?"events":({blog:"blog",recursos:"resources",aula:"courses",opiniones:"reviews",proyectos:"projects"})[section])+"&"+(show?"event":"item")+"="+encodeURIComponent(id));
 page=await r.text();
 }
 try{
 const db=createClient(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_ANON_KEY,{auth:{persistSession:false}});
 const q=show?db.from("events").select("title,description,media_url,event_date,in_history").in("status",["open","closed"]).eq(/^[a-f0-9-]{36}$/i.test(id)?"id":"fields_config->>slug",id):db.from("portfolio").select("title,summary,cover,body").is("trashed_at",null).eq("kind",kinds[section]).eq("id",id).lte("published_at",new Date().toISOString());
 const {data:r,error}=await q.maybeSingle();if(error)throw error;
 if(r&&(!show||r.in_history||r.event_date>=new Date().toLocaleDateString("sv-SE",{timeZone:"America/Bogota"}))){
 page=page.replace('<div id="root"></div>',()=>'<div id="root"><article><h1>'+escape(r.title)+'</h1><p>'+escape(r.summary||r.description||"")+'</p>'+(section==="blog"?'<p>'+escape(r.body||"")+'</p>':"")+'<a href="/'+section+'">Volver</a></article></div>');
 const schema={"@context":"https://schema.org","@type":show?"Event":section==="blog"?"Article":"WebPage",url:canonical,name:r.title,description:r.summary||r.description||r.title,...(show?{startDate:r.event_date}:section==="blog"?{headline:r.title}:{})};
 page=page.replace("</head>",()=>'<script type="application/ld+json">'+JSON.stringify(schema).replaceAll("<","\\u003c")+'</script></head>');
 const title=escape(r.title+" · Gestiona con Cristian"),desc=escape((r.summary||r.description||r.title).slice(0,190)),img=r.cover||r.media_url;
 page=page.replace(/<title>.*?<\/title>/,()=>"<title>"+title+"</title>").replace(/<meta (?:property="og:(title|description|image)"|name="description") content="[^"]*"\s*\/>/g,(tag,type)=>tag.replace(/content="[^"]*"/,()=>'content="'+(type==="title"?title:type==="image"?escape(/^https:\/\//.test(img)?img:origin+"/cristian.png"):desc)+'"')).replace("</head>",()=>'<link rel="canonical" href="'+canonical+'"><meta property="og:url" content="'+canonical+'"><meta name="twitter:card" content="summary_large_image"></head>');
 }
 else res.status(404);
 }catch{res.setHeader("X-Robots-Tag","noindex")}
 res.setHeader("Content-Type","text/html; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(page)
}