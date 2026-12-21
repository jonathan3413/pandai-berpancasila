// Autentikasi admin, tata letak dasar, dan utilitas bersama.
// CATATAN: pemeriksaan di sini hanya untuk pengalaman pengguna. Keamanan sebenarnya ditegakkan
// oleh RLS dan fungsi is_admin() di database (lihat supabase/schema.sql).
(function () {
  const PD = window.PD, C = window.PD_CONFIG || {};
  const AD = (window.AD = {});
  const MENU = [['index.html', 'Dashboard', 'dashboard'], ['comments.html', 'Komentar', 'comments'], ['materials.html', 'Materi', 'materials'], ['history.html', 'Sejarah', 'history'], ['figures.html', 'Tokoh', 'figures'], ['images.html', 'Gambar', 'images'], ['questions.html', 'Bank Soal', 'questions'], ['statistics.html', 'Statistik', 'statistics'], ['settings.html', 'Pengaturan', 'settings']];
  AD.email = u => String(u).trim().toLowerCase() + '@' + (C.ADMIN_EMAIL_DOMAIN || 'admin.pancasila-digital.test');
  AD.page = () => document.body.getAttribute('data-page');
  AD.ensureConfigured = () => { if (PD.sb) return true; const el = document.getElementById('content') || document.querySelector('.login-card') || document.body; el.innerHTML = '<div class="state error" style="margin:24px">Supabase belum dikonfigurasi. Isi SUPABASE_KEY di js/config.js (lihat README).</div>'; const s = document.querySelector('.admin-shell'); if (s) s.classList.add('ready'); return false; };

  AD.getProfile = async function () {
    const { data: s } = await PD.sb.auth.getSession();
    if (!s.session) return null;
    const { data, error } = await PD.sb.from('profiles').select('*').eq('id', s.session.user.id).maybeSingle();
    if (error || !data) return null;
    return { user: s.session.user, profile: data };
  };
  AD.logout = async function () { try { await PD.sb.auth.signOut(); } catch (e) {} location.href = 'login.html'; };

  AD.confirm = function (msg, okLabel) {
    return new Promise(res => {
      let decided = false;
      const m = PD.modal('<h3>Konfirmasi</h3><p>' + PD.esc(msg) + '</p><div class="hero-actions" style="margin-top:12px"><button class="btn btn-danger" id="c-yes">' + PD.esc(okLabel || 'Ya, lanjutkan') + '</button><button class="btn btn-outline" id="c-no">Batal</button></div>', () => { if (!decided) res(false); });
      m.el.querySelector('#c-yes').addEventListener('click', () => { decided = true; m.close(); res(true); });
      m.el.querySelector('#c-no').addEventListener('click', m.close);
    });
  };
  AD.pager = function (el, page, size, total, go) {
    const pages = Math.max(1, Math.ceil(total / size));
    el.innerHTML = '<span>Halaman ' + page + ' dari ' + pages + ' (' + total + ' data)</span><button class="btn btn-outline btn-sm" ' + (page <= 1 ? 'disabled' : '') + ' data-d="-1">Sebelumnya</button><button class="btn btn-outline btn-sm" ' + (page >= pages ? 'disabled' : '') + ' data-d="1">Berikutnya</button>';
    el.onclick = e => { const b = e.target.closest('[data-d]'); if (b && !b.disabled) go(page + +b.dataset.d); };
  };
  AD.slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'item-' + Date.now().toString(36);
  AD.download = function (name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 500); };
  AD.chart = function (el, labels, series) {
    const W = 640, H = 220, p = { l: 36, r: 10, t: 10, b: 26 };
    const max = Math.max(1, ...series.flatMap(s => s.values));
    const x = i => p.l + (labels.length < 2 ? 0 : i * (W - p.l - p.r) / (labels.length - 1)), y = v => p.t + (H - p.t - p.b) * (1 - v / max);
    let g = '';
    for (let k = 0; k <= 4; k++) { const v = Math.round(max * k / 4), yy = y(v); g += '<line x1="' + p.l + '" x2="' + (W - p.r) + '" y1="' + yy + '" y2="' + yy + '" stroke="#E8E8E6"/><text x="' + (p.l - 6) + '" y="' + (yy + 4) + '" font-size="11" fill="#686868" text-anchor="end">' + v + '</text>'; }
    const step = Math.max(1, Math.ceil(labels.length / 8));
    labels.forEach((l, i) => { if (i % step === 0 || i === labels.length - 1) g += '<text x="' + x(i) + '" y="' + (H - 6) + '" font-size="11" fill="#686868" text-anchor="middle">' + PD.esc(l) + '</text>'; });
    series.forEach(s => { g += '<polyline fill="none" stroke="' + s.color + '" stroke-width="2.2" points="' + s.values.map((v, i) => x(i) + ',' + y(v)).join(' ') + '"/>'; });
    el.innerHTML = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik ' + PD.esc(series.map(s => s.name).join(', ')) + '">' + g + '</svg><div class="legend">' + series.map(s => '<span><i style="background:' + s.color + '"></i>' + PD.esc(s.name) + '</span>').join('') + '</div>';
  };

  function buildLayout(ctx, locked) {
    const shell = document.querySelector('.admin-shell'); if (!shell) return;
    const side = shell.querySelector('.sidebar');
    side.innerHTML = '<a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true">P</span>Admin</a><nav aria-label="Menu admin"><ul class="side-nav' + (locked ? ' locked' : '') + '">' +
      MENU.map(m => '<li><a href="' + m[0] + '"' + (m[2] === AD.page() ? ' aria-current="page"' : '') + '>' + m[1] + '</a></li>').join('') +
      '<li class="sep"></li><li><a href="../index.html" target="_blank" rel="noopener">Lihat website</a></li><li><button type="button" id="ad-logout">Logout</button></li></ul></nav><p class="small muted" style="padding:14px 8px 0;margin:0">Masuk sebagai<br><b>' + PD.esc(ctx.profile.display_name || ctx.profile.username) + '</b></p>';
    shell.querySelector('.admin-top').innerHTML = '<a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true">P</span>Admin</a><button class="btn btn-outline btn-sm" id="ad-menu" aria-expanded="false" aria-controls="sidebar">Menu</button>';
    document.getElementById('ad-menu').addEventListener('click', e => { const o = side.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', o); });
    document.getElementById('ad-logout').addEventListener('click', async () => { if (await AD.confirm('Keluar dari dashboard admin?', 'Logout')) AD.logout(); });
    shell.classList.add('ready');
  }

  // Dipanggil oleh setiap halaman admin. Mengembalikan konteks jika admin sah, atau mengarahkan ke login.
  AD.guard = async function () {
    if (!AD.ensureConfigured()) return null;
    const ctx = await AD.getProfile();
    if (!ctx || ctx.profile.role !== 'admin') { try { await PD.sb.auth.signOut(); } catch (e) {} location.replace('login.html'); return null; }
    if (ctx.profile.must_change_password && AD.page() !== 'settings') { location.replace('settings.html?wajib=1'); return null; }
    buildLayout(ctx, ctx.profile.must_change_password);
    return ctx;
  };

  // ----- Halaman login -----
  if (AD.page() === 'login') {
    document.addEventListener('DOMContentLoaded', async () => {
      if (!AD.ensureConfigured()) return;
      const ctx = await AD.getProfile(); if (ctx && ctx.profile.role === 'admin') { location.replace('index.html'); return; }
      const f = document.getElementById('login-form'), err = document.getElementById('login-err'), btn = document.getElementById('login-btn');
      document.getElementById('pw-toggle').addEventListener('click', e => { const i = document.getElementById('login-pw'), s = i.type === 'password'; i.type = s ? 'text' : 'password'; e.currentTarget.textContent = s ? 'Sembunyikan' : 'Tampilkan'; });
      f.addEventListener('submit', async e => {
        e.preventDefault(); err.textContent = '';
        const u = document.getElementById('login-user').value.trim(), p = document.getElementById('login-pw').value;
        if (!/^[a-zA-Z0-9._-]{3,30}$/.test(u)) { err.textContent = 'Username terdiri dari 3-30 huruf, angka, titik, garis bawah, atau strip.'; return; }
        if (!p) { err.textContent = 'Password wajib diisi.'; return; }
        btn.disabled = true; btn.textContent = 'Memproses...';
        const { error } = await PD.sb.auth.signInWithPassword({ email: AD.email(u), password: p });
        const fail = () => { btn.disabled = false; btn.textContent = 'Masuk'; err.textContent = 'Username atau password salah.'; };
        if (error) return fail();
        const c = await AD.getProfile();
        if (!c || c.profile.role !== 'admin') { await PD.sb.auth.signOut(); return fail(); }
        await PD.sb.rpc('log_admin_login');
        location.replace(c.profile.must_change_password ? 'settings.html?wajib=1' : 'index.html');
      });
    });
  }
})();
