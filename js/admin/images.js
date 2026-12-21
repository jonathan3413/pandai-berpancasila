// Menu Admin > Gambar: atur gambar tokoh dan peristiwa dari link (URL) atau file upload.
// Gambar disimpan di kolom photo_url / image_url tabel konten (satu sumber data). Kosong = tampilan default.
document.addEventListener('DOMContentLoaded', async () => {
  if (!(await AD.guard())) return;
  const PD = window.PD, root = document.getElementById('content'), BUCKET = 'site-images', MAX = 2 * 1024 * 1024;
  const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
  let slots = [], group = 'Semua', q = '';
  root.innerHTML = '<h1>Gambar</h1><p class="sub">Atur gambar yang tampil di website. Selama belum diatur, website memakai tampilan default saat ini (ilustrasi otomatis).</p>' +
    '<div class="panel"><h2>Cara kerja</h2><ul class="steps"><li>Setiap kartu di bawah adalah satu posisi gambar di website. Keterangan <b>Tampil di</b> menunjukkan halaman mana yang berubah, dan <b>Konteks</b> menjelaskan gambar itu menggambarkan apa.</li><li>Klik <b>Atur gambar</b>, lalu pilih <b>Link gambar</b> (alamat gambar dari internet, harus diawali https://) atau <b>Upload file</b> (JPG, PNG, WebP, atau GIF, maksimal 2 MB).</li><li><b>Kembalikan default</b> menghapus pengaturan dan memulihkan tampilan semula.</li><li>Pastikan Anda berhak memakai gambar yang dipilih. Banyak situs memblokir pemakaian gambar langsung; bila gambar tidak mau tampil, unduh lalu gunakan Upload file.</li></ul></div>' +
    '<div class="panel"><div class="toolbar"><div class="chips" id="g-chips" role="group" aria-label="Kelompok gambar"></div><div class="grow"><label class="hp" for="g-q">Cari</label><input id="g-q" type="search" placeholder="Cari nama atau halaman..."></div><button class="btn btn-outline" id="g-refresh">Muat ulang</button></div><div id="g-list"></div></div>';
  const list = document.getElementById('g-list');

  const isUpload = u => !!u && u.includes('/storage/v1/object/public/' + BUCKET + '/');
  const objPath = u => decodeURIComponent(u.split('/storage/v1/object/public/' + BUCKET + '/')[1] || '');
  async function removeOld(u) { if (isUpload(u)) { try { await PD.sb.storage.from(BUCKET).remove([objPath(u)]); } catch (e) {} } }

  async function load() {
    PD.state(list, 'loading', 'Memuat daftar gambar...');
    const [f, e] = await Promise.all([
      PD.sb.from('historical_figures').select('id,name,short_name,role,photo_url,sort_order,is_published').order('sort_order'),
      PD.sb.from('historical_events').select('id,title,date_label,period,image_url,sort_order,is_published').order('sort_order')]);
    if (f.error || e.error) return PD.state(list, 'error', 'Data gagal dimuat: ' + (f.error || e.error).message);
    const pubFig = f.data.filter(x => x.is_published);
    slots = f.data.map(x => {
      const onHome = pubFig.slice(0, 3).some(p => p.id === x.id);
      return { table: 'historical_figures', col: 'photo_url', prefix: 'tokoh', id: x.id, group: 'Tokoh', title: x.name, url: x.photo_url, def: PD.avatar(x.name), alt: 'Ilustrasi ' + (x.short_name || x.name),
        where: [['tokoh.html', 'Halaman Tokoh: foto pada kartu tokoh dan pada jendela detail profil']].concat(onHome ? [['index.html', 'Beranda: bagian "Tokoh perumus"']] : []),
        ctx: 'Foto atau ilustrasi ' + x.name + (x.role ? ', ' + x.role.charAt(0).toLowerCase() + x.role.slice(1) : '') + '.' };
    }).concat(e.data.map(x => ({ table: 'historical_events', col: 'image_url', prefix: 'sejarah', id: x.id, group: 'Sejarah', title: x.title, url: x.image_url, def: PD.plate((String(x.date_label).match(/\d{4}/) || [''])[0]), alt: 'Ilustrasi ' + x.title,
      where: [['sejarah.html', 'Halaman Sejarah: gambar di kartu timeline, periode ' + x.period]],
      ctx: 'Gambar peristiwa "' + x.title + '" (' + x.date_label + ').' })));
    drawChips(); draw();
  }
  function drawChips() {
    const g = ['Semua', 'Tokoh', 'Sejarah'];
    document.getElementById('g-chips').innerHTML = g.map(x => '<button class="chip" data-g="' + x + '" aria-pressed="' + (x === group) + '">' + x + ' (' + slots.filter(s => x === 'Semua' || s.group === x).length + ')</button>').join('');
  }
  function status(s) { return !s.url ? '<span class="badge gray">Default</span>' : isUpload(s.url) ? '<span class="badge">Kustom: upload</span>' : '<span class="badge">Kustom: link</span>'; }
  function draw() {
    const t = q.toLowerCase();
    const vis = slots.filter(s => (group === 'Semua' || s.group === group) && (!t || (s.title + ' ' + s.ctx + ' ' + s.where.map(w => w[0]).join(' ')).toLowerCase().includes(t)));
    if (!vis.length) return PD.state(list, 'empty', 'Tidak ada gambar yang cocok.');
    list.innerHTML = '<div class="img-grid">' + vis.map(s => '<article class="img-card" data-key="' + s.table + ':' + s.id + '"><div class="img-thumb"><img src="' + (PD.safeUrl(s.url) || s.def) + '" data-fb="' + s.def + '" alt="' + PD.esc(s.alt) + '" loading="lazy"></div><div class="img-body"><div class="tl-top"><span class="badge gray">' + s.group + '</span>' + status(s) + '</div><h3>' + PD.esc(s.title) + '</h3><dl class="img-meta"><dt>Tampil di</dt><dd>' + s.where.map(w => '<code>' + PD.esc(w[0]) + '</code> ' + PD.esc(w[1].split(': ')[1] ? '- ' + w[1].split(': ').slice(1).join(': ') : '')).join('<br>') + '</dd><dt>Konteks</dt><dd>' + PD.esc(s.ctx) + '</dd></dl><div class="act"><button class="btn btn-outline btn-sm" data-a="set">Atur gambar</button> ' + (s.url ? '<button class="btn btn-danger btn-sm" data-a="reset">Kembalikan default</button>' : '') + '</div></div></article>').join('') + '</div>';
  }

  async function save(s, newUrl, label) {
    const { error } = await PD.sb.from(s.table).update({ [s.col]: newUrl }).eq('id', s.id);
    if (error) return error;
    if (s.url && s.url !== newUrl) await removeOld(s.url);
    return null;
  }
  function editor(s) {
    const m = PD.modal('<h3>Atur gambar: ' + PD.esc(s.title) + '</h3><p class="muted small">' + PD.esc(s.ctx) + '</p><div class="chips" role="radiogroup" aria-label="Sumber gambar"><button type="button" class="chip" data-src="url" aria-pressed="true">Link gambar (URL)</button><button type="button" class="chip" data-src="file" aria-pressed="false">Upload file</button></div>' +
      '<div class="field" id="e-url-box" style="margin-top:14px"><label for="e-url">Alamat gambar</label><input id="e-url" type="url" placeholder="https://contoh.com/gambar.jpg" value="' + PD.esc(s.url && !isUpload(s.url) ? s.url : '') + '"><div class="hint">Harus diawali https://. Gambar dimuat langsung dari situs tersebut.</div></div>' +
      '<div class="field" id="e-file-box" hidden style="margin-top:14px"><label for="e-file">Pilih file</label><input id="e-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif"><div class="hint">JPG, PNG, WebP, atau GIF. Maksimal 2 MB.</div></div>' +
      '<div class="img-preview"><img id="e-prev" src="' + (PD.safeUrl(s.url) || s.def) + '" alt="Pratinjau gambar"></div><div class="err" id="e-err" role="alert"></div><div class="hero-actions"><button class="btn btn-primary" id="e-save">Simpan</button><button class="btn btn-outline" id="e-cancel">Batal</button></div>');
    const g = id => m.el.querySelector('#' + id); let src = 'url', file = null, objUrl = null;
    const prev = u => { g('e-prev').src = u; };
    m.el.querySelectorAll('[data-src]').forEach(b => b.addEventListener('click', () => { src = b.dataset.src; m.el.querySelectorAll('[data-src]').forEach(x => x.setAttribute('aria-pressed', x === b)); g('e-url-box').hidden = src !== 'url'; g('e-file-box').hidden = src !== 'file'; g('e-err').textContent = ''; }));
    g('e-url').addEventListener('input', PD.debounce(() => { const v = g('e-url').value.trim(); if (/^https:\/\//i.test(v)) prev(v); }, 400));
    g('e-prev').addEventListener('error', () => { if (g('e-prev').dataset.bad !== '1') { g('e-prev').dataset.bad = '1'; } });
    g('e-file').addEventListener('change', e => {
      const f = e.target.files[0]; file = null; g('e-err').textContent = ''; if (!f) return;
      if (!TYPES[f.type]) { g('e-err').textContent = 'Format harus JPG, PNG, WebP, atau GIF.'; e.target.value = ''; return; }
      if (f.size > MAX) { g('e-err').textContent = 'Ukuran file melebihi 2 MB.'; e.target.value = ''; return; }
      file = f; if (objUrl) URL.revokeObjectURL(objUrl); objUrl = URL.createObjectURL(f); prev(objUrl);
    });
    g('e-cancel').addEventListener('click', m.close);
    g('e-save').addEventListener('click', async () => {
      const err = g('e-err'), btn = g('e-save'); err.textContent = '';
      let finalUrl, uploaded = null;
      if (src === 'url') {
        finalUrl = g('e-url').value.trim();
        if (!/^https:\/\/[^\s]+$/i.test(finalUrl)) { err.textContent = 'Link harus diawali https:// dan tidak boleh mengandung spasi.'; return; }
        btn.disabled = true; btn.textContent = 'Memeriksa gambar...';
        const okLoad = await new Promise(res => { const im = new Image(); const t = setTimeout(() => res(false), 8000); im.onload = () => { clearTimeout(t); res(true); }; im.onerror = () => { clearTimeout(t); res(false); }; im.src = finalUrl; });
        if (!okLoad) { btn.disabled = false; btn.textContent = 'Simpan'; err.textContent = 'Gambar tidak dapat dimuat dari link ini. Periksa alamatnya, atau unduh gambar lalu gunakan Upload file.'; return; }
      } else {
        if (!file) { err.textContent = 'Pilih file gambar terlebih dahulu.'; return; }
        btn.disabled = true; btn.textContent = 'Mengunggah...';
        uploaded = s.prefix + '/' + s.id + '-' + Date.now().toString(36) + '.' + TYPES[file.type];
        const up = await PD.sb.storage.from(BUCKET).upload(uploaded, file, { contentType: file.type, upsert: false });
        if (up.error) { btn.disabled = false; btn.textContent = 'Simpan'; err.textContent = 'Upload gagal: ' + up.error.message + '. Pastikan schema.sql terbaru sudah dijalankan (bucket ' + BUCKET + ').'; return; }
        finalUrl = PD.sb.storage.from(BUCKET).getPublicUrl(uploaded).data.publicUrl;
      }
      const e = await save(s, finalUrl);
      if (e) { if (uploaded) await PD.sb.storage.from(BUCKET).remove([uploaded]); btn.disabled = false; btn.textContent = 'Simpan'; err.textContent = 'Gagal menyimpan: ' + e.message; return; }
      if (uploaded) PD.sb.rpc('log_admin_event', { p_action: 'upload', p_entity: 'site-images', p_detail: { label: s.title } });
      if (objUrl) URL.revokeObjectURL(objUrl);
      m.close(); PD.toast('Gambar disimpan.'); load();
    });
  }
  list.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const s = slots.find(x => x.table + ':' + x.id === b.closest('.img-card').dataset.key); if (!s) return;
    if (b.dataset.a === 'set') editor(s);
    else if (await AD.confirm('Kembalikan gambar "' + s.title + '" ke tampilan default?', 'Kembalikan')) {
      const err = await save(s, null); if (err) PD.toast('Gagal: ' + err.message, 'error'); else { PD.toast('Dikembalikan ke default.'); load(); }
    }
  });
  document.getElementById('g-chips').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; group = b.dataset.g; drawChips(); draw(); });
  document.getElementById('g-q').addEventListener('input', PD.debounce(e => { q = e.target.value.trim(); draw(); }, 200));
  document.getElementById('g-refresh').addEventListener('click', load);
  load();
});
