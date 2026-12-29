import {createClient} from '@supabase/supabase-js';
import {origin,pages} from '../src/seo.mjs';
export default async function sitemap(req,res){
 const urls=Object.keys(pages).map(k=>origin+'/'+k);
 const types={post:'blog',resource:'recursos',project:'proyectos',course:'aula'};
 try{
  const db=createClient(process.env.VITE_SUPABASE_URL,process.env.VITE_SUPABASE_ANON_KEY,{auth:{persistSession:false}});
  const now=new Date();
  const {data,error}=await db.from('portfolio').select('id,kind').in('kind',Object.keys(types)).is('trashed_at',null).lte('published_at',now.toISOString());
  if(error)throw error;
  for(const row of data)urls.push(origin+'/'+types[row.kind]+'?item='+encodeURIComponent(row.id));
  const events=await db.from('events').select('id').in('status',['open','closed']).or('in_history.eq.true,event_date.gte.'+now.toLocaleDateString('sv-SE',{timeZone:'America/Bogota'}));
  if(events.error)throw events.error;
  for(const row of events.data)urls.push(origin+'/eventos?event='+encodeURIComponent(row.id));
 }catch{res.setHeader('X-Sitemap-Mode','partial')}
 res.setHeader('Content-Type','application/xml; charset=utf-8');
 res.setHeader('Cache-Control','public, s-maxage=900');
 res.end('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(url=>'<url><loc>'+url+'</loc></url>').join('\n')+'</urlset>');
}
