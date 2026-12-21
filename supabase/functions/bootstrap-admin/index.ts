// Edge Function: membuat akun admin awal secara aman.
// Hanya berjalan jika (1) header x-bootstrap-token cocok dengan secret BOOTSTRAP_TOKEN dan (2) belum ada admin.
// Secret SUPABASE_SERVICE_ROLE_KEY disediakan otomatis oleh Supabase di lingkungan Edge Functions.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const token = Deno.env.get("BOOTSTRAP_TOKEN");
  if (!token || req.headers.get("x-bootstrap-token") !== token) return json({ error: "Tidak diizinkan" }, 401);

  const { username, password, domain } = await req.json().catch(() => ({}));
  if (!/^[a-z0-9._-]{3,30}$/.test(username ?? "") || !password || password.length < 8 || !/^[a-z0-9.-]+$/.test(domain ?? ""))
    return json({ error: "Input tidak valid" }, 400);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { count } = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
  if ((count ?? 0) > 0) return json({ error: "Admin sudah ada" }, 409);

  const { data, error } = await admin.auth.admin.createUser({ email: `${username}@${domain}`, password, email_confirm: true });
  if (error || !data.user) return json({ error: error?.message ?? "Gagal membuat user" }, 400);
  const { error: e2 } = await admin.from("profiles").update({ role: "admin", username, display_name: username, must_change_password: true }).eq("id", data.user.id);
  if (e2) return json({ error: e2.message }, 500);
  return json({ ok: true });
});
