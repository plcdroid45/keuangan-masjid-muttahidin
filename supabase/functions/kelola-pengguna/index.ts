// Edge Function: kelola-pengguna
// Hanya admin aktif yang boleh membuat, mengubah, atau menghapus pengguna.
import { createClient } from "npm:@supabase/supabase-js@2";

const DOMAIN = "muttahidin.app";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Tidak ada sesi login" }, 401);
    const { data: u, error: ue } = await admin.auth.getUser(token);
    if (ue || !u?.user) return json({ error: "Sesi tidak valid" }, 401);
    const { data: me } = await admin.from("profiles").select("role,active").eq("id", u.user.id).single();
    if (!me || !me.active || me.role !== "admin") return json({ error: "Hanya admin yang boleh mengelola pengguna" }, 403);

    const body = await req.json();
    const action = body.action as string;
    const roles = ["admin", "staff", "user"];

    if (action === "list") {
      const { data: profiles, error } = await admin.from("profiles").select("*").order("created_at");
      if (error) throw error;
      const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
      const last: Record<string, string | null> = {};
      for (const x of list?.users || []) last[x.id] = x.last_sign_in_at ?? null;
      return json({ users: profiles.map((p) => ({ ...p, last_sign_in_at: last[p.id] ?? null })) });
    }

    if (action === "create") {
      const username = String(body.username || "").trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(username)) return json({ error: "Username 3-30 karakter: huruf kecil, angka, titik, strip" }, 400);
      if (!body.password || String(body.password).length < 6) return json({ error: "Password minimal 6 karakter" }, 400);
      if (!roles.includes(body.role)) return json({ error: "Peran tidak valid" }, 400);
      const { data, error } = await admin.auth.admin.createUser({
        email: `${username}@${DOMAIN}`,
        password: String(body.password),
        email_confirm: true,
        user_metadata: { username, full_name: body.full_name || username },
        app_metadata: { role: body.role },
      });
      if (error) return json({ error: error.message.includes("already") ? "Username sudah dipakai" : error.message }, 400);
      return json({ ok: true, id: data.user?.id });
    }

    if (action === "update") {
      const id = String(body.id);
      if (id === u.user.id && (body.role && body.role !== "admin" || body.active === false))
        return json({ error: "Anda tidak bisa menurunkan peran / menonaktifkan akun sendiri" }, 400);
      const patch: Record<string, unknown> = {};
      if (body.full_name !== undefined) patch.full_name = body.full_name;
      if (body.role !== undefined) { if (!roles.includes(body.role)) return json({ error: "Peran tidak valid" }, 400); patch.role = body.role; }
      if (body.active !== undefined) patch.active = !!body.active;
      if (Object.keys(patch).length) {
        const { error } = await admin.from("profiles").update(patch).eq("id", id);
        if (error) throw error;
      }
      const authPatch: Record<string, unknown> = {};
      if (body.password) {
        if (String(body.password).length < 6) return json({ error: "Password minimal 6 karakter" }, 400);
        authPatch.password = String(body.password);
      }
      if (body.role) authPatch.app_metadata = { role: body.role };
      if (Object.keys(authPatch).length) {
        const { error } = await admin.auth.admin.updateUserById(id, authPatch);
        if (error) throw error;
      }
      return json({ ok: true });
    }

    if (action === "delete") {
      const id = String(body.id);
      if (id === u.user.id) return json({ error: "Tidak bisa menghapus akun sendiri" }, 400);
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) throw error;
      return json({ ok: true });
    }

    return json({ error: "Aksi tidak dikenal" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message || String(e) }, 500);
  }
});
