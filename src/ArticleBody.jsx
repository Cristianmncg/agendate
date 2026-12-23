import React,{useRef,useState,useEffect} from "react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
export default function ArticleBody({children}){
 const body=useRef(),[headings,set]=useState([]);
 useEffect(()=>{set([...body.current.querySelectorAll("h2,h3")])},[children]);
 return <>{headings.length>1&&<details><summary>En esta lectura · {headings.length} apartados</summary><ol>{headings.map((h,i)=><li key={i}><button className="light" onClick={()=>{h.tabIndex=-1;h.focus();h.scrollIntoView({block:"center"})}}>{h.textContent}</button></li>)}</ol></details>}<div ref={body}><Markdown remarkPlugins={[gfm]}>{children}</Markdown></div></>
}
