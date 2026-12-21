(function () {
  const PD = window.PD, list = document.getElementById('mat-list');
  if (!list) return;
  let rows = [], cat = 'Semua', q = '', onlyBm = false;
  const done = new Set(PD.store.get('mat_done', [])), bm = new Set(PD.store.get('mat_bm', []));
  const save = () => { PD.store.set('mat_done', [...done]); PD.store.set('mat_bm', [...bm]); };
  function progress() {
    const n = rows.filter(r => done.has(r.slug)).length, p = rows.length ? Math.round(n / rows.length * 100) : 0;
    document.getElementById('mat-progress-txt').textContent = n + ' dari ' + rows.length + ' materi selesai (' + p + '%)';
    const b = document.getElementById('mat-bar'); b.style.width = p + '%'; b.parentElement.setAttribute('aria-valuenow', p);
  }
  function render() {
    const term = q.toLowerCase();
    const vis = rows.filter(r => (cat === 'Semua' || r.category === cat) && (!onlyBm || bm.has(r.slug)) && (!term || (r.title + ' ' + (r.summary || '') + ' ' + (r.content || '')).toLowerCase().includes(term)));
    if (!vis.length) { PD.state(list, 'empty', onlyBm ? 'Belum ada materi yang ditandai.' : 'Tidak ada materi yang cocok dengan pencarian.'); return; }
    list.innerHTML = vis.map(r => '<details class="mat' + (done.has(r.slug) ? ' done' : '') + '" data-slug="' + PD.esc(r.slug) + '"><summary><span class="mat-done" aria-hidden="true">' + (done.has(r.slug) ? '&#10003;' : '') + '</span><span>' + PD.esc(r.title) + '<br><small class="muted" style="font-weight:400">' + PD.esc(r.summary || '') + '</small></span></summary><div class="mat-body prose">' + PD.md(r.content) + '<div class="mat-actions"><button class="btn btn-outline btn-sm" data-act="done">' + (done.has(r.slug) ? 'Tandai belum selesai' : 'Tandai selesai') + '</button><button class="btn btn-outline btn-sm" data-act="bm" aria-pressed="' + bm.has(r.slug) + '">' + (bm.has(r.slug) ? 'Hapus bookmark' : 'Bookmark') + '</button></div></div></details>').join('');
  }
  list.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const slug = b.closest('details').dataset.slug, openSlug = slug;
    if (b.dataset.act === 'done') done.has(slug) ? done.delete(slug) : done.add(slug);
    else bm.has(slug) ? bm.delete(slug) : bm.add(slug);
    save(); render(); progress();
    const d = list.querySelector('[data-slug="' + CSS.escape(openSlug) + '"]'); if (d) d.open = true;
  });
  list.addEventListener('toggle', e => { if (e.target.open) PD.track('material_view', 'materi', e.target.dataset.slug); }, true);
  document.getElementById('mat-search').addEventListener('input', PD.debounce(e => { q = e.target.value.trim(); render(); }, 200));
  document.getElementById('mat-bm-only').addEventListener('click', e => { onlyBm = !onlyBm; e.currentTarget.setAttribute('aria-pressed', onlyBm); render(); });
  PD.state(list, 'loading', 'Memuat materi...');
  PD.loadContent('materials', 'materials.json', { flag: 'is_published' }).then(r => {
    rows = r.data;
    const cats = ['Semua', ...new Set(rows.map(x => x.category))];
    const nav = document.getElementById('mat-cats');
    nav.innerHTML = cats.map(c => '<button class="chip" aria-pressed="' + (c === 'Semua') + '" data-c="' + PD.esc(c) + '">' + PD.esc(c) + '</button>').join('');
    nav.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; nav.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b)); render(); });
    render(); progress();
  }).catch(() => PD.state(list, 'error', 'Materi gagal dimuat. Muat ulang halaman.'));
})();
