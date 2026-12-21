document.addEventListener('DOMContentLoaded', async () => {
  if (!(await AD.guard())) return;
  const PD = window.PD, root = document.getElementById('content'), SIZE = 15;
  let page = 1, q = '', from = '', to = '', total = 0, rows = [];
  root.innerHTML = '<h1>Komentar</h1><p class="sub">Penghapusan komentar menghapus data dari database sehingga hilang untuk semua pengunjung.</p><div class="kpis" id="c-kpi"></div><div class="panel"><div class="toolbar"><div class="grow"><label class="hp" for="c-q">Cari</label><input id="c-q" type="search" placeholder="Cari nama atau isi komentar..."></div><div><label class="hp" for="c-from">Dari</label><input id="c-from" type="date" aria-label="Dari tanggal"></div><div><label class="hp" for="c-to">Sampai</label><input id="c-to" type="date" aria-label="Sampai tanggal"></div><button class="btn btn-outline" id="c-refresh">Muat ulang</button><button class="btn btn-danger" id="c-bulk" disabled>Hapus terpilih</button></div><div id="c-list"></div><div class="pager" id="c-pager"></div></div>';
  const list = document.getElementById('c-list'), bulk = document.getElementById('c-bulk');
  async function kpi() {
    const d0 = new Date(); d0.setHours(0, 0, 0, 0); const d7 = new Date(Date.now() - 7 * 864e5);
    const c = async s => (await PD.sb.from('comments').select('id', { count: 'exact', head: true }).gte('created_at', s)).count;
    const [all, today, week] = await Promise.all([c('1970-01-01'), c(d0.toISOString()), c(d7.toISOString())]);
    document.getElementById('c-kpi').innerHTML = [['Total komentar', all], ['Hari ini', today], ['7 hari terakhir', week]].map(k => '<div class="kpi"><b>' + (k[1] == null ? '-' : k[1]) + '</b><span>' + k[0] + '</span></div>').join('');
  }
  async function load() {
    PD.state(list, 'loading', 'Memuat komentar...'); bulk.disabled = true;
    let qb = PD.sb.from('comments').select('*', { count: 'exact' }).order('created_at', { ascending: false });
    if (q) { const t = q.replace(/[%,()]/g, ' '); qb = qb.or('name.ilike.%' + t + '%,message.ilike.%' + t + '%'); }
    if (from) qb = qb.gte('created_at', new Date(from + 'T00:00:00').toISOString());
    if (to) qb = qb.lte('created_at', new Date(to + 'T23:59:59').toISOString());
    const { data, error, count } = await qb.range((page - 1) * SIZE, page * SIZE - 1);
    if (error) { PD.state(list, 'error', 'Komentar gagal dimuat: ' + error.message); return; }
    rows = data; total = count || 0;
    if (!rows.length) { PD.state(list, 'empty', 'Tidak ada komentar yang cocok.'); document.getElementById('c-pager').innerHTML = ''; return; }
    list.innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th><input type="checkbox" id="c-all" aria-label="Pilih semua"></th><th>Nama</th><th>Komentar</th><th>Waktu</th><th>Aksi</th></tr></thead><tbody>' + rows.map(r => '<tr data-id="' + PD.esc(r.id) + '"><td><input type="checkbox" class="c-ck" aria-label="Pilih komentar"></td><td>' + PD.esc(r.name) + '</td><td class="msg">' + PD.esc(r.message) + '</td><td>' + PD.esc(PD.fmtDate(r.created_at)) + '</td><td class="act"><button class="btn btn-danger btn-sm" data-del>Hapus</button></td></tr>').join('') + '</tbody></table></div>';
    AD.pager(document.getElementById('c-pager'), page, SIZE, total, p => { page = p; load(); });
  }
  async function del(ids) {
    if (!ids.length) return;
    if (!(await AD.confirm('Hapus ' + ids.length + ' komentar secara permanen? Komentar akan hilang dari website publik.', 'Hapus'))) return;
    const { data, error } = await PD.sb.from('comments').delete().in('id', ids).select('id');
    if (error) return PD.toast('Gagal menghapus: ' + error.message, 'error');
    if (!data || data.length !== ids.length) PD.toast('Sebagian atau seluruh komentar tidak terhapus (' + (data ? data.length : 0) + ' dari ' + ids.length + ').', 'error');
    else PD.toast(data.length + ' komentar dihapus.');
    if (page > 1 && ids.length >= rows.length) page--;
    load(); kpi();
  }
  list.addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (b) del([b.closest('tr').dataset.id]); });
  list.addEventListener('change', e => {
    if (e.target.id === 'c-all') list.querySelectorAll('.c-ck').forEach(c => (c.checked = e.target.checked));
    bulk.disabled = !list.querySelector('.c-ck:checked');
  });
  bulk.addEventListener('click', () => del([...list.querySelectorAll('.c-ck:checked')].map(c => c.closest('tr').dataset.id)));
  document.getElementById('c-refresh').addEventListener('click', () => { load(); kpi(); });
  document.getElementById('c-q').addEventListener('input', PD.debounce(e => { q = e.target.value.trim(); page = 1; load(); }, 300));
  document.getElementById('c-from').addEventListener('change', e => { from = e.target.value; page = 1; load(); });
  document.getElementById('c-to').addEventListener('change', e => { to = e.target.value; page = 1; load(); });
  load(); kpi();
});
