(function () {
  const PD = window.PD;
  const root = document.getElementById('comments');
  if (!root) return;
  const PAGE = 10, COOLDOWN = 30000, MAX_HOUR = 5;
  root.innerHTML =
    '<div class="cmt-grid"><div><form id="cmt-form" novalidate>' +
    '<div class="field"><label for="cmt-name">Nama</label><input id="cmt-name" type="text" maxlength="30" autocomplete="nickname" required><div class="err" id="cmt-name-err" role="alert"></div></div>' +
    '<div class="field"><label for="cmt-msg">Komentar</label><textarea id="cmt-msg" maxlength="500" required></textarea><div class="hint"><span id="cmt-count">0</span>/500 karakter</div><div class="err" id="cmt-msg-err" role="alert"></div></div>' +
    '<div class="hp" aria-hidden="true"><label>Website<input id="cmt-hp" type="text" tabindex="-1" autocomplete="off"></label></div>' +
    '<button class="btn btn-primary" id="cmt-send" type="submit">Kirim komentar</button></form></div>' +
    '<div><div id="cmt-list" aria-live="polite"></div><div style="margin-top:16px"><button class="btn btn-outline btn-sm" id="cmt-more" hidden>Muat lebih banyak</button></div></div></div>';
  const $ = id => document.getElementById(id);
  const nameEl = $('cmt-name'), msgEl = $('cmt-msg'), list = $('cmt-list'), more = $('cmt-more');
  nameEl.value = PD.store.get('nickname', '');
  msgEl.value = PD.store.get('cmt_draft', '');
  $('cmt-count').textContent = msgEl.value.length;
  msgEl.addEventListener('input', () => { $('cmt-count').textContent = msgEl.value.length; PD.store.set('cmt_draft', msgEl.value); });
  let loaded = 0, total = 0;

  const item = c => '<div class="comment" data-id="' + PD.esc(c.id) + '"><b>' + PD.esc(c.name) + '</b><time datetime="' + PD.esc(c.created_at) + '">' + PD.esc(PD.fmtDate(c.created_at)) + '</time><p>' + PD.esc(c.message) + '</p></div>';

  async function load(reset) {
    if (!PD.sb) { PD.state(list, 'error', 'Komentar belum aktif: Supabase belum dikonfigurasi (lihat README).'); $('cmt-send').disabled = true; return; }
    if (reset) { loaded = 0; PD.state(list, 'loading', 'Memuat komentar...'); }
    const { data, error, count } = await PD.sb.from('comments').select('id,name,message,created_at', { count: 'exact' }).order('created_at', { ascending: false }).range(loaded, loaded + PAGE - 1);
    if (error) { PD.state(list, 'error', 'Komentar gagal dimuat. Coba muat ulang halaman.'); return; }
    total = count || 0;
    if (reset) list.innerHTML = '';
    if (!total) { PD.state(list, 'empty', 'Belum ada komentar. Jadilah yang pertama.'); more.hidden = true; return; }
    list.insertAdjacentHTML('beforeend', data.map(item).join(''));
    loaded += data.length;
    more.hidden = loaded >= total;
  }
  more.addEventListener('click', () => load(false));

  $('cmt-form').addEventListener('submit', async e => {
    e.preventDefault();
    $('cmt-name-err').textContent = ''; $('cmt-msg-err').textContent = '';
    const name = nameEl.value.trim(), message = msgEl.value.trim();
    let bad = false;
    if (name.length < 2 || name.length > 30) { $('cmt-name-err').textContent = 'Nama harus 2 sampai 30 karakter.'; bad = true; }
    if (message.length < 3 || message.length > 500) { $('cmt-msg-err').textContent = 'Komentar harus 3 sampai 500 karakter.'; bad = true; }
    if (bad) return;
    if ($('cmt-hp').value) return; // honeypot terisi: kemungkinan bot
    const log = PD.store.get('cmt_log', []).filter(t => Date.now() - t < 3600000);
    if (log.length && Date.now() - log[log.length - 1] < COOLDOWN) { PD.toast('Tunggu sebentar sebelum mengirim komentar lagi.', 'error'); return; }
    if (log.length >= MAX_HOUR) { PD.toast('Batas komentar per jam tercapai.', 'error'); return; }
    const btn = $('cmt-send'); btn.disabled = true; btn.textContent = 'Mengirim...';
    const { error } = await PD.sb.from('comments').insert({ name, message });
    btn.disabled = false; btn.textContent = 'Kirim komentar';
    if (error) { PD.toast(/sama|banyak/i.test(error.message) ? error.message : 'Komentar gagal dikirim. Coba lagi.', 'error'); return; }
    log.push(Date.now()); PD.store.set('cmt_log', log);
    PD.store.set('nickname', name); PD.store.set('cmt_draft', ''); msgEl.value = ''; $('cmt-count').textContent = '0';
    PD.toast('Komentar terkirim.');
    load(true);
  });

  if (PD.sb) {
    PD.sb.channel('comments-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments' }, p => {
        if (list.querySelector('[data-id="' + CSS.escape(p.new.id) + '"]')) return;
        const empty = list.querySelector('.state'); if (empty) list.innerHTML = '';
        list.insertAdjacentHTML('afterbegin', item(p.new)); loaded++; total++;
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'comments' }, p => {
        const el = p.old && p.old.id ? list.querySelector('[data-id="' + CSS.escape(p.old.id) + '"]') : null;
        if (el) { el.remove(); loaded = Math.max(0, loaded - 1); total = Math.max(0, total - 1); }
      }).subscribe();
  }
  load(true);
})();
