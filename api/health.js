// Daily fallback if the external GitHub workflow stops running.
export default async function health(req,res) {
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="GET")return res.status(405).end();
  try {
    const response=await fetch("https://blsqjsyldryzzgicbllx.supabase.co/functions/v1/health",{
      signal:AbortSignal.timeout(9000),redirect:"error"
    });
    if(response.ok && (await response.json()).ok===true)return res.status(200).json({ok:true});
  } catch {}
  return res.status(503).json({ok:false});
}
