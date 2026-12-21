document.addEventListener('DOMContentLoaded', async () => {
  const ctx = await AD.guard(); if (!ctx) return;
  const PD = window.PD, root = document.getElementById('content'), forced = ctx.profile.must_change_password;
  root.innerHTML = '<h1>Pengaturan</h1><p class="sub">Akun, password, dan riwayat aktivitas admin.</p>' + (forced ? '<div class="banner" role="alert"><b>Ganti password terlebih dahulu.</b> Password sementara wajib diganti sebelum Anda dapat memakai dashboard.</div>' : '') +
    '<div class="grid g2"><div class="panel"><h2>Informasi akun</h2><p><b>Username:</b> ' + PD.esc(ctx.profile.username) + '</p><p><b>Email autentikasi:</b> ' + PD.esc(ctx.user.email) + '</p><p><b>Role:</b> ' + PD.esc(ctx.profile.role) + '</p><form id="p-form" novalidate><div class="field"><label for="p-name">Nama tampilan</label><input id="p-name" type="text" maxlength="40" value="' + PD.esc(ctx.profile.display_name || '') + '"></div><button class="btn btn-outline" type="submit">Simpan profil</button></form></div>' +
    '<div class="panel"><h2>Ganti password</h2><form id="pw-form" novalidate><div class="field"><label for="pw1">Password baru</label><input id="pw1" type="password" autocomplete="new-password"><div class="hint">Minimal 10 karakter, mengandung huruf dan angka, dan bukan password sementara.</div></div><div class="field"><label for="pw2">Ulangi password baru</label><input id="pw2" type="password" autocomplete="new-password"></div><div class="err" id="pw-err" role="alert"></div><button class="btn btn-primary" type="submit">Ganti password</button></form></div></div>' +
    '<div class="panel"><h2>Riwayat aktivitas admin</h2><div id="s-log"></div></div><div class="panel"><h2>Sesi</h2><button class="btn btn-danger" id="s-logout">Logout</button></div>';
  document.getElementById('s-logout').addEventListener('click', async () => { if (await AD.confirm('Keluar dari dashboard admin?', 'Logout')) AD.logout(); });
  document.getElementById('p-form').addEventListener('submit', async e => { e.preventDefault(); const { error } = await PD.sb.rpc('update_my_display_name', { p_name: document.getElementById('p-name').value }); PD.toast(error ? error.message : 'Profil disimpan.', error ? 'error' : undefined); });
  document.getElementById('pw-form').addEventListener('submit', async e => {
    e.preventDefault(); const err = document.getElementById('pw-err'); err.textContent = '';
    const a = document.getElementById('pw1').value, b = document.getElementById('pw2').value;
    if (a.length < 10 || !/[A-Za-z]/.test(a) || !/\d/.test(a)) { err.textContent = 'Password minimal 10 karakter dengan huruf dan angka.'; return; }
    if (a.toLowerCase().includes('admin123') || a.toLowerCase().includes(String(ctx.profile.username).toLowerCase())) { err.textContent = 'Password tidak boleh memuat password sementara atau username.'; return; }
    if (a !== b) { err.textContent = 'Konfirmasi password tidak sama.'; return; }
    const { error } = await PD.sb.auth.updateUser({ password: a });
    if (error) { err.textContent = 'Gagal mengganti password: ' + error.message; return; }
    await PD.sb.rpc('clear_must_change_password');
    await PD.sb.rpc('log_admin_event', { p_action: 'change_password', p_entity: 'auth' });
    PD.toast('Password diganti.'); setTimeout(() => location.replace('index.html'), 900);
  });
  const { data, error } = await PD.sb.from('admin_activity_logs').select('*').order('created_at', { ascending: false }).limit(50);
  const el = document.getElementById('s-log');
  if (error) PD.state(el, 'error', 'Riwayat gagal dimuat.'); else if (!data.length) PD.state(el, 'empty', 'Belum ada aktivitas.');
  else el.innerHTML = '<ul class="log-list">' + data.map(l => '<li><span>' + PD.esc(l.action + ' ' + (l.entity || '') + (l.detail && l.detail.label ? ': ' + l.detail.label : '') + (l.detail && l.detail.count ? ' (' + l.detail.count + ')' : '')) + '</span><span class="muted small">' + PD.esc(PD.fmtDate(l.created_at)) + '</span></li>').join('') + '</ul>';
});
