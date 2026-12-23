import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders() });

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabase = createClient(supabaseUrl!, serviceKey!);

    // Verificar quién llama y que sea "owner"
    const { data: userData, error: userErr } = await supabase.auth.getUser(token);
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "No autenticado." }), { status: 401, headers: corsHeaders() });
    }
    const callerId = userData.user.id;

    const {data: callerRole} = await createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:req.headers.get("Authorization")||""}}}).rpc("workspace_role");
    if (callerRole !== "owner") {
      return new Response(JSON.stringify({ error: "Solo un administrador con rol 'owner' puede gestionar otros administradores." }), { status: 403, headers: corsHeaders() });
    }

    const body = await req.json();
    async function directory(){
      const users: Array<{id:string,email?:string}>=[];
      for(let page=1;;page++){
        const {data,error}=await supabase.auth.admin.listUsers({page,perPage:100});
        if(error)throw error;
        users.push(...data.users);
        if(!data.nextPage || !data.users.length)break;
      }
      return {users};
    }
    const { action } = body;

    if (action === "list") {
      // Listar todos los usuarios (auth.admin) y cruzarlos con sus roles guardados
      const usersList = await directory();
      const { data: roles } = await supabase.from("admin_roles").select("user_id, role");
      const roleByUser: Record<string, string> = {};
      (roles || []).forEach((r: any) => (roleByUser[r.user_id] = r.role));
      const admins = (usersList.users || []).map((u: any) => ({
        user_id: u.id,
        email: u.email,
        role: roleByUser[u.id] || "none",
      }));
      return new Response(JSON.stringify({ ok: true, admins }), { headers: { ...corsHeaders(), "Content-Type": "application/json" } });
    }

    if (action === "set_role") {
      const { email, role } = body;
      if (!email || !["owner","viewer","agenda","events","agenda_viewer","events_viewer","blog","blog_viewer"].includes(role)) {
        return new Response(JSON.stringify({ error: "Correo o rol no válido." }), { status: 400, headers: corsHeaders() });
      }
      const usersList = await directory();
      const target = (usersList.users || []).find((u: any) => (u.email || "").toLowerCase() === String(email).trim().toLowerCase());
      if (!target) {
        return new Response(JSON.stringify({ error: "No existe un usuario con ese correo. Créalo primero en Authentication > Users." }), { status: 404, headers: corsHeaders() });
      }
      if(target.id===callerId) throw new Error("No puedes cambiar tu propio acceso.");
      const { error: upsertErr } = await supabase.from("admin_roles").upsert({ user_id: target.id, role });
      if (upsertErr) throw upsertErr;
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders(), "Content-Type": "application/json" } });
    }

    if (action === "remove") {
      const { email } = body;
      const usersList = await directory();
      const target = (usersList.users || []).find((u: any) => (u.email || "").toLowerCase() === String(email).trim().toLowerCase());
      if (!target) {
        return new Response(JSON.stringify({ error: "No existe un usuario con ese correo." }), { status: 404, headers: corsHeaders() });
      }
      if(target.id===callerId) throw new Error("No puedes retirar tu propio acceso.");
      const {error}=await supabase.from("admin_roles").delete().eq("user_id", target.id);
      if(error) throw error;
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders(), "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Acción no reconocida." }), { status: 400, headers: corsHeaders() });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders() });
  }
});
