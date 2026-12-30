import {readFileSync,writeFileSync} from 'node:fs';
import {origin,pages,pageTitle} from '../src/seo.mjs';
const template=readFileSync('dist/index.html','utf8');
writeFileSync('dist/app.html',template);
writeFileSync('dist/404.html',template.replace('<title>Gestiona con Cristian','<meta name="robots" content="noindex"><title>Página no encontrada'));
const nav=Object.keys(pages).map(k=>'<a style="display:block;padding:6px" href="/'+k+'">'+(k?pages[k][0]:'Inicio')+'</a>').join('');
for(const [slug,[heading,description]] of Object.entries(pages)){
 const url=origin+'/'+slug,title=pageTitle(slug);
 const schema={"@context":"https://schema.org","@type":slug.startsWith('laboratorio/')?'WebApplication':slug?'CollectionPage':'WebSite',name:slug?heading:'Gestiona con Cristian',url,description,inLanguage:'es-CO',author:{"@type":"Person",name:'Cristian Cortes',url:origin+'/trayectoria',sameAs:['https://www.instagram.com/gestionaconcristian/']}};
 const html=template.replace(/<title>.*?<\/title>/,'<title>'+title+'</title>')
 .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g,'$1'+description)
 .replace(/(<meta property="og:title" content=")[^"]*/,'$1'+title)
 .replace('</head>','<link rel="canonical" href="'+url+'"><meta property="og:url" content="'+url+'"><meta property="og:type" content="website"><script type="application/ld+json">'+JSON.stringify(schema)+'</script></head>')
 .replace('<div id="root"></div>','<div id="root"><main style="max-width:70ch;margin:5vh auto;padding:24px;font:18px/1.5 system-ui"><h1>'+heading+'</h1><p>'+description+'</p><nav>'+nav+'</nav></main></div>');
 if(!html.includes('<h1>'))throw Error('Falta contenido');
 writeFileSync('dist/'+(slug.replace('/','-')||'index')+'.html',html);
}
