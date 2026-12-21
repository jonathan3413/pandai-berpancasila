(function () {
  const PD = window.PD, grid = document.getElementById('fig-grid');
  if (!grid) return;
  let rows = [], tag = 'Semua', q = '';
  const img = f => PD.safeUrl(f.photo_url) || PD.avatar(f.name);
  function render() {
    const t = q.toLowerCase();
    const vis = rows.filter(f => (tag === 'Semua' || (f.tags || []).includes(tag)) && (!t || (f.name + ' ' + (f.role || '') + ' ' + (f.bio || '')).toLowerCase().includes(t)));
    if (!vis.length) { PD.state(grid, 'empty', 'Tidak ada tokoh yang cocok.'); return; }
    grid.className = 'grid g3';
    grid.innerHTML = vis.map(f => '<button class="card fig-card" data-id="' + PD.esc(f.id || f.name) + '"><div class="fig-img"><img src="' + img(f) + '" data-fb="' + PD.avatar(f.name) + '" alt="Ilustrasi ' + PD.esc(f.short_name || f.name) + '" loading="lazy" width="400" height="300"></div><div class="fig-info"><h3>' + PD.esc(f.name) + '</h3><p class="muted small" style="margin:0">' + PD.esc(f.life_span || '') + '</p><p class="small" style="margin:8px 0 0">' + PD.esc(f.role || '') + '</p></div></button>').join('');
  }
  grid.addEventListener('click', e => {
    const c = e.target.closest('.fig-card'); if (!c) return;
    const f = rows.find(x => String(x.id || x.name) === c.dataset.id); if (!f) return;
    const contrib = String(f.contributions || '').split(/\r?\n/).filter(Boolean).map(x => '<li>' + PD.esc(x) + '</li>').join('');
    PD.modal('<div class="fig-modal"><div class="fig-modal-top"><img src="' + img(f) + '" data-fb="' + PD.avatar(f.name) + '" alt="Ilustrasi ' + PD.esc(f.short_name || f.name) + '"><div><h2 style="margin-bottom:6px">' + PD.esc(f.name) + '</h2><p class="muted">' + PD.esc(f.life_span || '') + '</p><div class="chips">' + (f.tags || []).map(t => '<span class="badge">' + PD.esc(t) + '</span>').join('') + '</div></div></div><h4>Peran</h4><p>' + PD.esc(f.role || '') + '</p><h4>Biografi</h4><p>' + PD.esc(f.bio || '') + '</p>' + (contrib ? '<h4>Kontribusi</h4><ul>' + contrib + '</ul>' : '') + (f.extra ? '<h4>Informasi tambahan</h4><p>' + PD.esc(f.extra) + '</p>' : '') + '</div>');
  });
  document.getElementById('fig-search').addEventListener('input', PD.debounce(e => { q = e.target.value.trim(); render(); }, 200));
  PD.state(grid, 'loading', 'Memuat tokoh...');
  PD.loadContent('historical_figures', 'figures.json', { flag: 'is_published' }).then(r => {
    rows = r.data;
    const tags = ['Semua', ...new Set(rows.flatMap(x => x.tags || []))];
    const nav = document.getElementById('fig-tags');
    nav.innerHTML = tags.map(t => '<button class="chip" aria-pressed="' + (t === 'Semua') + '" data-t="' + PD.esc(t) + '">' + PD.esc(t) + '</button>').join('');
    nav.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; tag = b.dataset.t; nav.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b)); render(); });
    render();
  }).catch(() => PD.state(grid, 'error', 'Tokoh gagal dimuat. Muat ulang halaman.'));
})();
