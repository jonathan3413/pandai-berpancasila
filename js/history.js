(function () {
  const PD = window.PD, tl = document.getElementById('timeline');
  if (!tl) return;
  let rows = [], period = 'Semua', q = '', fig = 'Semua';
  const read = new Set(PD.store.get('ev_read', []));
  function progress() {
    const n = rows.filter(r => read.has(r.slug)).length, p = rows.length ? Math.round(n / rows.length * 100) : 0;
    document.getElementById('ev-progress-txt').textContent = n + ' dari ' + rows.length + ' peristiwa sudah dibaca (' + p + '%)';
    const b = document.getElementById('ev-bar'); b.style.width = p + '%'; b.parentElement.setAttribute('aria-valuenow', p);
  }
  function render() {
    const t = q.toLowerCase();
    const vis = rows.filter(r => (period === 'Semua' || r.period === period) && (fig === 'Semua' || (r.figure || '').includes(fig)) && (!t || (r.title + ' ' + r.summary + ' ' + (r.details || '')).toLowerCase().includes(t)));
    if (!vis.length) { PD.state(tl, 'empty', 'Tidak ada peristiwa yang cocok dengan filter.'); return; }
    tl.innerHTML = '<ol class="timeline" style="margin-top:0">' + vis.map(r => '<li class="tl-item' + (read.has(r.slug) ? ' read' : '') + '" data-slug="' + PD.esc(r.slug) + '" id="ev-' + PD.esc(r.slug) + '"><div class="tl-card"><div class="tl-top"><span class="tl-date">' + PD.esc(r.date_label) + '</span><span class="badge gray">' + PD.esc(r.period) + '</span></div><div class="tl-body"><div class="tl-img"><img src="' + (PD.safeUrl(r.image_url) || PD.plate((r.date_label.match(/\d{4}/) || [''])[0])) + '" data-fb="' + PD.plate((r.date_label.match(/\d{4}/) || [''])[0]) + '" alt="Ilustrasi: ' + PD.esc(r.title) + '" loading="lazy" width="120" height="120"></div><div><h3>' + PD.esc(r.title) + '</h3><p class="muted" style="margin:0">' + PD.esc(r.summary) + '</p></div></div><div class="tl-detail prose" hidden>' + PD.md(r.details) + (r.figure ? '<p class="small muted">Tokoh terkait: ' + PD.esc(r.figure) + '</p>' : '') + '</div><div class="tl-actions"><button class="btn btn-outline btn-sm" data-act="toggle" aria-expanded="false">Baca detail</button><button class="btn btn-outline btn-sm" data-act="read">' + (read.has(r.slug) ? 'Tandai belum dibaca' : 'Tandai sudah dibaca') + '</button></div></div></li>').join('') + '</ol>';
  }
  tl.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const li = b.closest('.tl-item'), slug = li.dataset.slug;
    if (b.dataset.act === 'toggle') {
      const d = li.querySelector('.tl-detail'), o = d.hidden; d.hidden = !o; b.setAttribute('aria-expanded', o); b.textContent = o ? 'Tutup detail' : 'Baca detail';
    } else {
      read.has(slug) ? read.delete(slug) : read.add(slug); PD.store.set('ev_read', [...read]); const open = !li.querySelector('.tl-detail').hidden; render(); progress();
      if (open) { const n = document.getElementById('ev-' + slug); if (n) { n.querySelector('.tl-detail').hidden = false; const tb = n.querySelector('[data-act=toggle]'); tb.setAttribute('aria-expanded', 'true'); tb.textContent = 'Tutup detail'; } }
    }
  });
  document.getElementById('ev-search').addEventListener('input', PD.debounce(e => { q = e.target.value.trim(); render(); }, 200));
  document.getElementById('ev-fig').addEventListener('change', e => { fig = e.target.value; render(); });
  PD.state(tl, 'loading', 'Memuat peristiwa...');
  PD.loadContent('historical_events', 'events.json', { flag: 'is_published' }).then(r => {
    rows = r.data;
    const periods = ['Semua', ...new Set(rows.map(x => x.period))];
    const nav = document.getElementById('ev-periods');
    nav.innerHTML = '<h4>Periode</h4>' + periods.map(p => '<button class="chip" aria-pressed="' + (p === 'Semua') + '" data-p="' + PD.esc(p) + '">' + PD.esc(p) + '</button>').join('');
    nav.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; period = b.dataset.p; nav.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b)); render(); });
    const names = [...new Set(rows.flatMap(x => (x.figure || '').split(';').map(s => s.trim()).filter(Boolean)))].sort();
    document.getElementById('ev-fig').innerHTML = '<option value="Semua">Semua tokoh</option>' + names.map(n => '<option>' + PD.esc(n) + '</option>').join('');
    render(); progress();
  }).catch(() => PD.state(tl, 'error', 'Peristiwa gagal dimuat. Muat ulang halaman.'));
})();
