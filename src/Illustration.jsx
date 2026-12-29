import React from "react";
const ink="#1c1c1a",paper="#fff9e9",orange="#ff7819";
export default function Illustration({view}){
 const now=new Date();
 const sun=<g transform="translate(243 56)">{Array.from({length:12},(_,i)=><path key={i} d="M0 -12V-24" transform={"rotate("+30*i+")"}/>)}</g>;
 const pencil=<g transform="translate(210 39) rotate(34)"><path d="M0 0h17v129l-8 23-9-23Z" fill={orange}/><path d="M0 129h17l-8 23Z" fill={paper}/><path d="M8 20v107M0 15h17M6 145h5"/></g>;
 const art={
 courses:<><circle cx="164" cy="116" r="103" fill="#ff9b55" stroke="none"/>
 <path d="M17 176Q94 196 307 169M48 196H219" strokeWidth="1"/>
 <path fill={paper} d="M35 181v-29h41v-30h41V92h41V62h45v119Z"/>
 <path fill={ink} d="M203 62H251V181H203Z"/><path d="M56 146Q75 61 139 39m-20-1 21 1-7 18" strokeDasharray="5 6"/>
 <path d="M179 62V9"/><path d="M179 9q17 12 47 2l-5 14 7 12q-25 10-49-1Z" fill={orange}/>
 <path d="M242 181q3-63 34-89M248 145q-28-49-19-65 21 13 19 65M255 126q32-34 46-21-7 19-46 21M246 162q22-33 45-20-7 17-45 20" fill={paper}/>
 <circle cx="98" cy="111" r="10" fill={ink}/></>,
 resources:<><path d="M54 175 35 49h90l17 20h129l-13 106Z" fill={orange}/><g transform="rotate(-9 154 99)"><rect x="90" y="25" width="118" height="142" fill={paper}/><path d="M108 47h62m-62 12h80m-80 12h40"/></g>
 <path d="M57 97h107l16-14h111l-25 99H44Z" fill="#acd7c2"/><path d="M145 111v47m-16-15 16 16 16-16m-38 25h45" strokeWidth="4"/>{sun}</>,
 blog:<><g transform="rotate(-9 134 111)"><rect x="55" y="42" width="165" height="151" fill={ink}/><rect x="65" y="32" width="165" height="151" fill={paper}/><path d="M88 50v114m17-70h90m-90 15h80m-80 15h59m-59 15h94m-94 15h63"/><text x="105" y="82" fontFamily="Georgia" fontSize="39" fontStyle="italic" fill={ink} stroke="none">Gc.</text></g>{pencil}</>,
 community:<><path fill={ink} d="M105 106q0-60 87-60t91 61q0 37-41 54l6 29-36-22q-107 4-107-62Z"/><path d="M26 79q0-57 91-57 83 0 83 55 0 57-98 56l-45 24 10-31Q26 112 26 79Z" fill={orange}/>{[81,112,143].map(x=><circle key={x} cx={x} cy="80" r="6" fill={ink}/>)}<path stroke={paper} d="M193 125q21 23 44-4"/></>,
 events:<><g transform="rotate(-12 150 100)"><path fill={orange} d="M32 49h249v45a13 13 0 0 0 0 26v45H32v-45a13 13 0 0 0 0-26Z"/><path strokeDasharray="5 6" d="M214 49v116"/><path d="M58 77h70m-70 60h80m-80-10h59M234 71v70m6-70v70m9-70v70m4-70v70m9-70v70"/><path fill={paper} d="m161 71 10 25 25 9-25 9-10 26-10-26-26-9 26-9Z"/></g></>,
 form:<><g transform="rotate(-7 140 100)"><rect x="60" y="36" width="184" height="142" rx="12" fill={paper}/><path d="M60 70h184V45l-10-9H70L60 46Z" fill={orange}/>{[89,126,163,200].map(x=><path key={x} d={"M"+x+" 23v25"} strokeWidth="7"/>)}<text x="152" y="151" textAnchor="middle" fill={ink} stroke="none" fontSize="82" fontWeight="bold">{now.getDate()}</text></g>{pencil}</>
 };
 return <svg className="chapterArt" viewBox="0 0 320 218" aria-hidden="true" fill="none" stroke={ink} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">{art[view]||(["book","start"].includes(view)?art.form:["archive","tickets"].includes(view)?art.events:view==="reviews"?art.community:art.blog)}</svg>
}
