document.addEventListener('DOMContentLoaded', async () => {
  if (!(await AD.guard())) return;
  const PD = window.PD, root = document.getElementById('content');
  root.innerHTML = '<h1>Statistik</h1><p class="sub">Data global dari database. "Pengunjung" dihitung dari sesi peramban unik, sehingga merupakan perkiraan.</p><div id="s-body"></div>';
  const body = document.getElementById('s-body'); PD.state(body, 'loading', 'Memuat statistik...');
  const { data: s, error } = await PD.sb.rpc('admin_stats');
  if (error) return PD.state(body, 'error', 'Statistik gagal dimuat: ' + error.message);
  const n = v => (v == null ? '<span class="na">Data belum tersedia</span>' : Number(v).toLocaleString('id-ID'));
  body.innerHTML = '<div class="kpis">' + [['Total pengunjung', s.visitors], ['Tampilan halaman', s.page_views], ['Jumlah komentar', s.comments], ['Pengerjaan kuis', s.attempts], ['Rata-rata nilai kuis', s.avg_score]].map(x => '<div class="kpi"><b>' + n(x[1]) + '</b><span>' + x[0] + '</span></div>').join('') + '</div><div class="panel"><h2>Aktivitas harian (30 hari)</h2><div id="s-d"></div></div><div class="panel"><h2>Aktivitas bulanan (12 bulan)</h2><div id="s-m"></div></div><div class="panel"><h2>Materi paling sering dibuka</h2>' + (s.top_materials && s.top_materials.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Materi (slug)</th><th>Dibuka</th></tr></thead><tbody>' + s.top_materials.map(t => '<tr><td>' + PD.esc(t.ref) + '</td><td>' + t.views + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="na">Data belum tersedia.</p>') + '</div>';
  const ser = a => [{ name: 'Tampilan halaman', color: '#C83232', values: a.map(x => x.views) }, { name: 'Kuis', color: '#202020', values: a.map(x => x.attempts) }, { name: 'Komentar', color: '#8a8a86', values: a.map(x => x.comments) }];
  AD.chart(document.getElementById('s-d'), s.daily.map(x => x.d.slice(5)), ser(s.daily));
  AD.chart(document.getElementById('s-m'), s.monthly.map(x => x.m), ser(s.monthly));
});
