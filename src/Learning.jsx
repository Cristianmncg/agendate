import {useState,useEffect} from "react";
import {supabase as db} from "./lib/supabaseClient";
export function CourseTools({item,toast}){
 const [test,set]=useState(null),[students,list]=useState([]),[rev,refresh]=useState(0);
 useEffect(()=>{db.from("course_tests").select("*").eq("course",item.id).maybeSingle().then(r=>set(r.data||{}));db.rpc("learning_roster",{target:item.id}).then(r=>list(r.data||[]))},[item.id,rev]);
 if(!test)return null;
 async function save(e){
 e.preventDefault();const f=new FormData(e.currentTarget),options=f.getAll("option").map(x=>x.trim());
 if(new Set(options).size!==3||options.includes(""))return toast("Usa tres opciones distintas.","error");
 const {error}=await db.from("course_tests").upsert({course:item.id,question:f.get("question"),options,correct:Number(f.get("correct"))});
 if(error)return toast(error.message,"error");refresh(rev+1);toast("Evaluación guardada")
 }
 return <details className="paper"><summary>Evaluación y estudiantes · {students.length}</summary>
 <form onSubmit={save}><label>Pregunta final<input required minLength={4} maxLength={500} name="question" defaultValue={test.question}/></label>
 {[1,2,3].map(i=><label key={i}>Respuesta {i}<input name="option" required maxLength={250} defaultValue={test.options?.[i-1]}/></label>)}
 <label>Opción correcta<select name="correct" defaultValue={test.correct}>{[1,2,3].map(i=><option key={i}>{i}</option>)}</select></label>
 <button>Guardar evaluación por separado</button></form>
 {students.map(s=><p key={s.student}>{s.student} · {s.completed} lecciones {s.diploma&&<button className="danger" onClick={async()=>{if(confirm("¿Retirar el certificado? Podrá volver a presentar la evaluación.")){const {error}=await db.from("course_passes").delete().eq("id",s.diploma);if(error)return toast(error.message,"error");refresh(rev+1)}}}>Retirar certificado</button>}</p>)}</details>
}
export function Assessment({item}){
 const [test,set]=useState(),[code,award]=useState(),[error,fail]=useState("");
 useEffect(()=>{db.auth.getSession().then(({data})=>{if(!data.session)return;
 db.rpc("course_question",{target:item.id}).then(r=>set(r.data?.[0]));
 db.from("course_passes").select("id").eq("course",item.id).eq("member",data.session.user.id).maybeSingle().then(r=>award(r.data?.id))
 })},[item.id]);
 if(code)return <p><a href={"?view=certificate&code="+code}>Ver y descargar certificado →</a></p>;
 if(!test)return null;
 return <form className="paper" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);
 const {data,error}=await db.rpc("complete_course",{target:item.id,participant:f.get("participant"),answer:Number(f.get("answer"))});
 if(error)return fail(error.message);award(data)}}>
 <h3>Evaluación final</h3><label>{test.question}<select required name="answer" defaultValue=""><option value="">Elige una respuesta</option>{test.options.map((v,i)=><option value={i+1} key={i}>{v}</option>)}</select></label>
 <label>Nombre que aparecerá en el certificado<input name="participant" minLength={2} maxLength={80} required/></label>
 <label><input type="checkbox" required/> Acepto que quien tenga el enlace de verificación vea mi nombre, curso y fecha.</label>
 <button>Evaluar y emitir certificado</button><p role="status">{error}</p></form>
}
export function Versions({item,restore}){
 const [rows,set]=useState([]);
 useEffect(()=>{db.from("post_versions").select("*").eq("post",item.id).order("created_at",{ascending:false}).then(r=>set(r.data||[]))},[item.id]);
 return <details className="paper"><summary>Versiones anteriores ({rows.length})</summary>{rows.map(r=><p key={r.id}>{r.title} · {new Date(r.created_at).toLocaleString("es-CO")} <button className="light" onClick={()=>{if(confirm("¿Reemplazar el texto en el editor? Debes guardar para aplicar el cambio."))restore({title:r.title,summary:r.summary,body:r.body})}}>Recuperar texto</button></p>)}</details>
}
export function ContentStats({item}){
 const [rows,set]=useState([]);
 useEffect(()=>{db.from("content_daily").select("reads,downloads").eq("item",item.id).then(r=>set(r.data||[]))},[item.id]);
 return <small>{rows.reduce((n,r)=>n+r.reads,0)} aperturas {item.kind==="resource"&&" · "+rows.reduce((n,r)=>n+r.downloads,0)+" solicitudes de descarga"}</small>
}
