// Pengelola CRUD generik untuk tabel materials, historical_events, historical_figures.
(function () {
  const PD = window.PD, AD = window.AD;
  AD.crud = function (cfg) {
    const root = document.getElementById('content'), SIZE = 12;
    let rows = [], q = '', page = 1;
    root.innerHTML = '<h1>' + PD.esc(cfg.title) + '</h1><p class="sub">' + PD.esc(cfg.sub) + '</p><div class="panel"><div class="toolbar"><div class="grow"><label class="hp" for="cr-q">Cari</label><input id="cr-q" type="search" placeholder="Cari..."></div><button class="btn btn-outline" id="cr-refresh">Muat ulang</button><button class="btn btn-primary" id="cr-add">Tambah</button></div><div id="cr-list"></div><div class="pager" id="cr-pager"></div></div>';
    const list = document.getElementById('cr-list');
    async function load() {
      PD.state(list, 'loading', 'Memuat data...');
      const { data, error } = await PD.sb.from(cfg.table).select('*').order('sort_order', { ascending: true });
      if (error) { PD.state(list, 'error', 'Data gagal dimuat: ' + error.message); return; }
      rows = data; draw();
    }
    function draw() {
      const t = q.toLowerCase(), vis = rows.filter(r => !t || JSON.stringify(r).toLowerCase().includes(t)), total = vis.length;
      const pageRows = vis.slice((page - 1) * SIZE, page * SIZE);
      if (!total) { PD.state(list, 'empty', rows.length ? 'Tidak ada data yang cocok.' : 'Belum ada data. Klik Tambah untuk membuat yang pertama.'); document.getElementById('cr-pager').innerHTML = ''; return; }
      list.innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Urutan</th>' + cfg.columns.map(c => '<th>' + c.label + '</th>').join('') + '<th>Status</th><th>Aksi</th></tr></thead><tbody>' + pageRows.map(r => '<tr data-id="' + r.id + '"><td>' + r.sort_order + '</td>' + cfg.columns.map(c => '<td>' + PD.esc(Array.isArray(r[c.k]) ? r[c.k].join(', ') : r[c.k]) + '</td>').join('') + '<td><span class="badge' + (r.is_published ? '' : ' gray') + '">' + (r.is_published ? 'Terbit' : 'Draf') + '</span></td><td class="act"><button class="btn btn-outline btn-sm" data-a="edit">Edit</button> <button class="btn btn-danger btn-sm" data-a="del">Hapus</button></td></tr>').join('') + '</tbody></table></div>';
      AD.pager(document.getElementById('cr-pager'), page, SIZE, total, p => { page = p; draw(); });
    }
    function form(row) {
      const isNew = !row, v = row || Object.assign({ sort_order: (rows.reduce((m, r) => Math.max(m, r.sort_order || 0), 0) + 1), is_published: true }, cfg.defaults || {});
      const fld = f => {
        const val = f.type === 'tags' ? (v[f.k] || []).join(', ') : (v[f.k] == null ? '' : v[f.k]), id = 'f-' + f.k, cls = f.full ? ' full' : '';
        if (f.type === 'checkbox') return '<div class="field' + cls + '"><label><input type="checkbox" id="' + id + '" ' + (v[f.k] ? 'checked' : '') + '> ' + f.label + '</label></div>';
        if (f.type === 'textarea') return '<div class="field' + cls + '"><label for="' + id + '">' + f.label + '</label><textarea id="' + id + '" rows="' + (f.rows || 5) + '">' + PD.esc(val) + '</textarea>' + (f.hint ? '<div class="hint">' + f.hint + '</div>' : '') + '</div>';
        if (f.type === 'select') return '<div class="field' + cls + '"><label for="' + id + '">' + f.label + '</label><select id="' + id + '">' + f.opts.map(o => '<option' + (o === val ? ' selected' : '') + '>' + PD.esc(o) + '</option>').join('') + '</select></div>';
        return '<div class="field' + cls + '"><label for="' + id + '">' + f.label + '</label><input id="' + id + '" type="' + (f.type === 'number' ? 'number' : 'text') + '" value="' + PD.esc(val) + '">' + (f.hint ? '<div class="hint">' + f.hint + '</div>' : '') + '</div>';
      };
      const m = PD.modal('<h3>' + (isNew ? 'Tambah' : 'Edit') + ' ' + PD.esc(cfg.singular) + '</h3><form id="cr-form" novalidate><div class="form-grid">' + cfg.fields.map(fld).join('') + '</div><div class="err" id="cr-err" role="alert"></div><div class="hero-actions"><button class="btn btn-primary" type="submit">Simpan</button><button class="btn btn-outline" type="button" id="cr-cancel">Batal</button></div></form>');
      m.el.querySelector('#cr-cancel').addEventListener('click', m.close);
      m.el.querySelector('#cr-form').addEventListener('submit', async e => {
        e.preventDefault();
        const out = {}, err = m.el.querySelector('#cr-err');
        for (const f of cfg.fields) {
          const el = m.el.querySelector('#f-' + f.k); let val;
          if (f.type === 'checkbox') val = el.checked; else if (f.type === 'number') val = parseInt(el.value, 10) || 0; else if (f.type === 'tags') val = el.value.split(',').map(s => s.trim()).filter(Boolean); else val = el.value.trim();
          if (f.req && (val === '' || (Array.isArray(val) && !val.length))) { err.textContent = f.label + ' wajib diisi.'; return; }
          if (f.type === 'url' && val && !/^https?:\/\//i.test(val)) { err.textContent = f.label + ' harus diawali http:// atau https://'; return; }
          out[f.k] = (val === '' && f.nullable) ? null : val;
        }
        if (cfg.slugFrom && !out.slug) out.slug = AD.slug(out[cfg.slugFrom]);
        const btn = m.el.querySelector('button[type=submit]'); btn.disabled = true;
        const res = isNew ? await PD.sb.from(cfg.table).insert(out).select().single() : await PD.sb.from(cfg.table).update(out).eq('id', row.id).select().single();
        btn.disabled = false;
        if (res.error) { err.textContent = /duplicate|unique/i.test(res.error.message) ? 'Slug sudah dipakai. Ubah slug.' : 'Gagal menyimpan: ' + res.error.message; return; }
        m.close(); PD.toast('Tersimpan.'); load();
      });
    }
    list.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const row = rows.find(r => r.id === b.closest('tr').dataset.id);
      if (b.dataset.a === 'edit') form(row);
      else if (await AD.confirm('Hapus "' + (row[cfg.labelKey] || '') + '" secara permanen? Data tidak dapat dikembalikan.', 'Hapus')) {
        const { data, error } = await PD.sb.from(cfg.table).delete().eq('id', row.id).select('id');
        if (error || !data || !data.length) return PD.toast('Gagal menghapus.' + (error ? ' ' + error.message : ''), 'error');
        PD.toast('Dihapus.'); load();
      }
    });
    document.getElementById('cr-add').addEventListener('click', () => form(null));
    document.getElementById('cr-refresh').addEventListener('click', load);
    document.getElementById('cr-q').addEventListener('input', PD.debounce(e => { q = e.target.value.trim(); page = 1; draw(); }, 200));
    load();
  };
})();
