// =========================================================
// Edge Function: manage-admin-role
// NUEVA (Fase 5, #5 — múltiples administradores) — permite que un
// admin con rol "owner" liste los administradores existentes y les
// asigne un rol ("owner" con permisos completos, o "viewer" de solo
// lectura) a otra persona, buscándola por correo.
//
// Requiere el token de sesión (Authorization: Bearer <access_token>)
// de un usuario ya autenticado con rol "owner" (el primer admin que
// existía antes de esta actualización se trata como "owner" por
// defecto si no tiene fila en admin_roles).
//
// Body esperado:
//   { action: "list" }
//   { action: "set_role", email: string, role: "owner" | "viewer" }
//   { action: "remove", email: string }
// =========================================================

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

    const { data: callerRoleRow } = await supabase.from("admin_roles").select("role").eq("user_id", callerId).maybeSingle();
    const callerRole = callerRoleRow?.role || "owner"; // sin fila = owner por defecto (admin original)
    if (callerRole !== "owner") {
      return new Response(JSON.stringify({ error: "Solo un administrador con rol 'owner' puede gestionar otros administradores." }), { status: 403, headers: corsHeaders() });
    }

    const body = await req.json();
    const { action } = body;

    if (action === "list") {
      // Listar todos los usuarios (auth.admin) y cruzarlos con sus roles guardados
      const { data: usersList, error: listErr } = await supabase.auth.admin.listUsers();
      if (listErr) throw listErr;
      const { data: roles } = await supabase.from("admin_roles").select("user_id, role");
      const roleByUser: Record<string, string> = {};
      (roles || []).forEach((r: any) => (roleByUser[r.user_id] = r.role));
      const admins = (usersList.users || []).map((u: any) => ({
        user_id: u.id,
        email: u.email,
        role: roleByUser[u.id] || "owner",
      }));
      return new Response(JSON.stringify({ ok: true, admins }), { headers: { ...corsHeaders(), "Content-Type": "application/json" } });
    }

    if (action === "set_role") {
      const { email, role } = body;
      if (!email || !["owner", "viewer"].includes(role)) {
        return new Response(JSON.stringify({ error: "email y role ('owner'|'viewer') son requeridos." }), { status: 400, headers: corsHeaders() });
      }
      const { data: usersList, error: listErr } = await supabase.auth.admin.listUsers();
      if (listErr) throw listErr;
      const target = (usersList.users || []).find((u: any) => (u.email || "").toLowerCase() === String(email).trim().toLowerCase());
      if (!target) {
        return new Response(JSON.stringify({ error: "No existe un usuario con ese correo. Créalo primero en Authentication > Users." }), { status: 404, headers: corsHeaders() });
      }
      const { error: upsertErr } = await supabase.from("admin_roles").upsert({ user_id: target.id, role });
      if (upsertErr) throw upsertErr;
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders(), "Content-Type": "application/json" } });
    }

    if (action === "remove") {
      const { email } = body;
      const { data: usersList, error: listErr } = await supabase.auth.admin.listUsers();
      if (listErr) throw listErr;
      const target = (usersList.users || []).find((u: any) => (u.email || "").toLowerCase() === String(email).trim().toLowerCase());
      if (!target) {
        return new Response(JSON.stringify({ error: "No existe un usuario con ese correo." }), { status: 404, headers: corsHeaders() });
      }
      await supabase.from("admin_roles").delete().eq("user_id", target.id);
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders(), "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Acción no reconocida." }), { status: 400, headers: corsHeaders() });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders() });
  }
});
