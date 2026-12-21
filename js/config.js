// Konfigurasi publik. Publishable key AMAN di frontend (dilindungi RLS).
// JANGAN pernah menaruh kunci rahasia (secret) server di file ini.
window.PD_CONFIG = {
  SUPABASE_URL: 'https://uqkmofjyzosqaogydvos.supabase.co',
  SUPABASE_KEY: 'sb_publishable_4L7u-RE5GMm_pXmEPzQUQA_vsjAKB-i', // contoh: sb_publishable_xxxxxxxx
  ADMIN_EMAIL_DOMAIN: 'admin.pancasila-digital.test'   // harus sama dengan ADMIN_EMAIL_DOMAIN di .env
};
