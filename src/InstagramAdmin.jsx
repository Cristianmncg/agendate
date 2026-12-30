import React,{useState,useEffect} from "react";
import {Card} from "./Instagram";
import {supabase as db} from "./lib/supabaseClient";
import {cleanPost,poster} from "./social.mjs";
import {calculators} from "./calculators.mjs";
const blank={link:"",title:"",cover:"",related:"",hidden:false,selected:true,featured:false,position:100};
export default function InstagramAdmin(){
 const [data,set]=useState(null),[draft,edit]=useState(blank),[message,say]=useState(""),[busy,wait]=useState(false),[options,choices]=useState([]);
 async function run(op="read",payload={}){
  wait(true);say("");
  try{
   const r=await db.rpc("ig_manage",{op,data:payload});
   if(r.error)throw r.error;
   if(op==="connect"){
    const result=await db.functions.invoke("instagram",{body:{state:r.data.state}});
    if(result.error)throw result.error;
    if(result.data?.url?.startsWith("https://www.instagram.com/oauth/authorize?"))location.assign(result.data.url);
    else say("Falta configurar la aplicación de Meta. Puedes añadir enlaces manualmente.");
    return
   }
   set(r.data);
   if(op==="save")edit(blank);
   if(op==="sync")say("Solicitud enviada. Pulsa Actualizar en unos segundos.");
   else if(op!=="read")say("Cambios guardados.");
  }catch(error){
   const action={connect:"iniciar la conexión con Instagram",settings:"guardar las preferencias",save:"guardar la publicación",read:"abrir el gestor",disconnect:"desconectar Instagram",sync:"solicitar la actualización"}[op];
   if(error?.code==="42501"||error?.code==="PGRST301")say("Vuelve a entrar en Gestión con la cuenta de administración general y verifica el segundo factor.");
   else if(!navigator.onLine||/failed to fetch|networkerror/i.test(error?.message||""))say("No hay conexión con el servidor. Revisa tu acceso a internet e inténtalo de nuevo.");
   else if(error?.message==="cover")say("Usa una imagen directa de i.imgur.com en formato JPG, PNG o WebP.");
   else say("No se pudo "+action+". Inténtalo de nuevo. Si continúa, informa el código "+(error?.code||"IG-"+op)+".");
  }
  finally{wait(false)}
 }
 useEffect(()=>{
  run();
  Promise.all([db.from("portfolio").select("id,title,kind").in("kind",["post","resource","project"]).is("trashed_at",null).lte("published_at",new Date().toISOString()),db.from("events").select("id,title").in("status",["open","closed"])]).then(([posts,events])=>choices([
   ...(posts.data||[]).map(x=>["/"+({post:"blog",resource:"recursos",project:"proyectos"})[x.kind]+"?item="+x.id,x.title]),
   ...(events.data||[]).map(x=>["/eventos?event="+x.id,x.title])
  ]))
 },[]);
 const patch=change=>edit({...draft,...change});
 const link=cleanPost(draft.link);
 const callback=new URLSearchParams(location.search).get("ig");
 return <section className="igAdmin"><h1>Instagram</h1>
 <p>@gestionaconcristian · Solo administración general</p>
 {callback&&<p>{callback==="ok"?"Cuenta conectada.":callback==="account"?"Selecciona @gestionaconcristian.":"No se completó la conexión. Vuelve a intentarlo."}</p>}
 <p role="status">{message||(busy?"Cargando…":"")}</p>
 {!data?<button disabled={busy} onClick={()=>run()}>Actualizar</button>:<>
 <div className="paper"><h2>{data.connected?"Conectada":"Publicación manual"}</h2>
 <p>{data.issue||(data.synced?"Última actualización · "+new Date(data.synced).toLocaleString("es-CO"):"Añade enlaces de tu cuenta o conéctala para traer las 24 publicaciones más recientes cada seis horas.")}</p>
 <div className="actions"><button disabled={busy} onClick={()=>run("connect")}>{data.connected?"Reconectar":"Conectar Instagram"}</button>
 {data.connected&&<><button disabled={busy} onClick={()=>run("sync")}>Sincronizar</button><button disabled={busy} onClick={()=>confirm("Se eliminará la conexión local y se ocultarán los contenidos importados. Para revocar también el permiso, retíralo en Instagram.")&&run("disconnect")}>Desconectar</button></>}
 <button disabled={busy} onClick={()=>run()}>Actualizar</button></div>
 <label><input type="checkbox" checked={data.enabled} onChange={e=>set({...data,enabled:e.target.checked})}/> Mostrar en la portada</label>
 <label>Selección<select value={data.automatic?"auto":"manual"} onChange={e=>set({...data,automatic:e.target.value==="auto"})}><option value="manual">Solo las elegidas</option><option value="auto" disabled={!data.connected}>Automática y elegidas</option></select></label>
 <label>Máximo visible<select value={data.amount} onChange={e=>set({...data,amount:+e.target.value})}>{Array.from({length:12},(_,i)=><option key={i}>{i+1}</option>)}</select></label>
 <button disabled={busy} onClick={()=>run("settings",{enabled:data.enabled,amount:data.amount,automatic:data.automatic})}>Guardar preferencias</button></div>
 <div className="igEdit paper"><form id="igEditor" onSubmit={e=>{e.preventDefault();if(!link||draft.cover&&!poster(draft.cover))return say("Usa una publicación o reel de Instagram y una portada directa de i.imgur.com.");run("save",{...draft,link})}}>
 <h2>Publicación</h2>
 <label>Enlace de tu publicación o reel<input type="url" required value={draft.link} onChange={e=>patch({link:e.target.value})} placeholder="https://www.instagram.com/reel/…"/></label>
 <label>Texto de portada<textarea value={draft.title} maxLength={185} placeholder={draft.caption||"Título breve"} onChange={e=>patch({title:e.target.value})}/></label>
 <label>Portada opcional de Imgur<input type="url" value={draft.cover} placeholder="https://i.imgur.com/…" onChange={e=>patch({cover:e.target.value})}/></label>
 <label>Contenido relacionado<select value={draft.related} onChange={e=>patch({related:e.target.value})}><option value="">Sin enlace adicional</option>{[["/punto-de-partida","Punto de partida"],["/agenda","Agenda"],...calculators.map(c=>[c.path,c.title]),...options].map(([url,title])=><option key={url} value={url}>{title}</option>)}</select></label>
 <label>Orden · primero el número menor<input type="number" min="1" max="9999" value={draft.position} required onChange={e=>patch({position:e.target.value})}/></label>
 {[["selected","Incluir en selección manual"],["featured","Destacar al principio"],["hidden","Ocultar en todos los modos"]].map(([k,label])=><label key={k}><input type="checkbox" checked={draft[k]} onChange={e=>patch({[k]:e.target.checked})}/> {label}</label>)}
 <div className="actions"><button disabled={busy}>Guardar publicación</button><button type="button" onClick={()=>edit(blank)}>Nueva</button></div></form>
 <div><h3>Vista previa</h3><Card key={draft.cover+draft.link} preview p={{...draft,link,title:draft.title||draft.caption,cover:draft.cover||draft.poster}}/></div></div>
 <h2>Publicaciones · {data.posts.length}</h2><p>Clics registrados con consentimiento, no visitantes únicos. Ocultar tiene prioridad sobre destacar.</p>
 {data.posts.map(p=><div className="paper" key={p.link}><strong>{p.title||p.caption||p.link}</strong><p>{p.hidden?"Oculta":p.featured?"Destacada":p.selected?"Seleccionada":p.imported?"Importada":"Sin seleccionar"} · Instagram {p.clicks} · Web {p.followups}</p><button onClick={()=>{edit(p);document.getElementById("igEditor").scrollIntoView()}}>Editar publicación</button></div>)}
 </>}</section>
}
