// Membuat/memperbarui akun admin awal dengan aman (dijalankan di komputer Anda, BUKAN di browser).
// Butuh file .env berisi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY (jangan di-commit).
// Pemakaian: npm run create-admin
const fs = require('fs');
const path = require('path');
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const USERNAME = process.env.ADMIN_USERNAME || 'jonathansiregar';
const PASSWORD = process.env.ADMIN_BOOTSTRAP_PASSWORD || 'admin123';
const DOMAIN = process.env.ADMIN_EMAIL_DOMAIN || 'admin.pancasila-digital.test';
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) { console.error('Isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di file .env'); process.exit(1); }
const { createClient } = require('@supabase/supabase-js');
(async () => {
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const email = `${USERNAME}@${DOMAIN}`;
  let id;
  const created = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  if (created.error) {
    const list = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const found = list.data?.users?.find(u => u.email === email);
    if (!found) { console.error('Gagal:', created.error.message); process.exit(1); }
    id = found.id;
    const up = await admin.auth.admin.updateUserById(id, { password: PASSWORD });
    if (up.error) { console.error('Gagal reset password:', up.error.message); process.exit(1); }
  } else id = created.data.user.id;
  const { error } = await admin.from('profiles').upsert({ id, username: USERNAME, display_name: USERNAME, role: 'admin', must_change_password: true });
  if (error) { console.error('Gagal mengatur role admin (sudah menjalankan schema.sql?):', error.message); process.exit(1); }
  console.log(`Admin "${USERNAME}" siap. Login lalu ganti password; password sementara wajib diganti pada login pertama.`);
})();
