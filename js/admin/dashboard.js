document.addEventListener('DOMContentLoaded', async () => {
  if (!(await AD.guard())) return;
  const PD = window.PD, root = document.getElementById('content');
  root.innerHTML = '<h1>Dashboard</h1><p class="sub">Ringkasan data dari database Supabase.</p><div id="d-body"></div>';
  const body = document.getElementById('d-body'); PD.state(body, 'loading', 'Memuat statistik...');
  const [st, cm, lg] = await Promise.all([PD.sb.rpc('admin_stats'), PD.sb.from('comments').select('name,message,created_at').order('created_at', { ascending: false }).limit(5), PD.sb.from('admin_activity_logs').select('action,entity,detail,created_at').order('created_at', { ascending: false }).limit(8)]);
  if (st.error) return PD.state(body, 'error', 'Statistik gagal dimuat: ' + st.error.message + '. Pastikan schema.sql sudah dijalankan.');
  const s = st.data, n = v => (v == null ? '<span class="na">Data belum tersedia</span>' : Number(v).toLocaleString('id-ID'));
  const k = [['Total komentar', s.comments], ['Total soal', s.questions], ['Total materi', s.materials], ['Total tokoh', s.figures], ['Pengunjung (sesi unik)', s.visitors], ['Kuis dikerjakan', s.attempts]];
  body.innerHTML = '<div class="kpis">' + k.map(x => '<div class="kpi"><b>' + n(x[1]) + '</b><span>' + x[0] + '</span></div>').join('') + '</div><div class="panel"><h2>Aktivitas 30 hari terakhir</h2><div id="d-chart"></div></div><div class="grid g2"><div class="panel"><h2>Komentar terbaru</h2>' + (cm.data && cm.data.length ? cm.data.map(c => '<div class="comment"><b>' + PD.esc(c.name) + '</b><time>' + PD.esc(PD.fmtDate(c.created_at)) + '</time><p>' + PD.esc(c.message) + '</p></div>').join('') : '<p class="na">Belum ada komentar.</p>') + '</div><div class="panel"><h2>Aktivitas admin terbaru</h2>' + (lg.data && lg.data.length ? '<ul class="log-list">' + lg.data.map(l => '<li><span>' + PD.esc(l.action + ' ' + (l.entity || '') + (l.detail && l.detail.label ? ': ' + l.detail.label : '')) + '</span><span class="muted small">' + PD.esc(PD.fmtDate(l.created_at)) + '</span></li>').join('') + '</ul>' : '<p class="na">Belum ada aktivitas.</p>') + '</div></div>';
  const d = s.daily || [];
  AD.chart(document.getElementById('d-chart'), d.map(x => x.d.slice(5)), [{ name: 'Tampilan halaman', color: '#C83232', values: d.map(x => x.views) }, { name: 'Kuis', color: '#202020', values: d.map(x => x.attempts) }, { name: 'Komentar', color: '#8a8a86', values: d.map(x => x.comments) }]);
});
