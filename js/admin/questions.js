document.addEventListener('DOMContentLoaded', async () => {
  if (!(await AD.guard())) return;
  const PD = window.PD, root = document.getElementById('content'), SIZE = 15, L = 'ABCD';
  let all = [], page = 1, f = { q: '', cat: 'Semua', diff: 'Semua', st: 'Semua' };
  root.innerHTML = '<h1>Bank soal</h1><p class="sub">Perubahan langsung tersedia di kuis publik.</p><div class="kpis" id="q-kpi"></div><div class="panel"><div class="toolbar"><div class="grow"><label class="hp" for="q-q">Cari</label><input id="q-q" type="search" placeholder="Cari soal atau kode..."></div><select id="q-cat" aria-label="Kategori"></select><select id="q-diff" aria-label="Kesulitan"><option>Semua</option><option>mudah</option><option>sedang</option><option>sulit</option></select><select id="q-st" aria-label="Status"><option>Semua</option><option>Aktif</option><option>Nonaktif</option></select></div><div class="toolbar"><button class="btn btn-primary" id="q-add">Tambah soal</button><button class="btn btn-outline" id="q-import">Impor JSON</button><button class="btn btn-outline" id="q-export">Ekspor JSON</button><input type="file" id="q-file" accept="application/json,.json" hidden></div><div id="q-list"></div><div class="pager" id="q-pager"></div></div>';
  const list = document.getElementById('q-list');
  async function load() {
    PD.state(list, 'loading', 'Memuat soal...');
    let rows = [], s = 0;
    for (;;) { const { data, error } = await PD.sb.from('quiz_questions').select('*').order('code').range(s, s + 999); if (error) return PD.state(list, 'error', 'Soal gagal dimuat: ' + error.message); rows = rows.concat(data); if (data.length < 1000) break; s += 1000; }
    all = rows;
    const cats = [...new Set(all.map(x => x.category))].sort();
    document.getElementById('q-cat').innerHTML = '<option>Semua</option>' + cats.map(c => '<option' + (c === f.cat ? ' selected' : '') + '>' + PD.esc(c) + '</option>').join('');
    document.getElementById('q-kpi').innerHTML = [['Total soal', all.length], ['Aktif', all.filter(x => x.is_active).length], ['Kategori', cats.length]].map(k => '<div class="kpi"><b>' + k[1] + '</b><span>' + k[0] + '</span></div>').join('');
    draw();
  }
  function filtered() { const t = f.q.toLowerCase(); return all.filter(x => (f.cat === 'Semua' || x.category === f.cat) && (f.diff === 'Semua' || x.difficulty === f.diff) && (f.st === 'Semua' || (f.st === 'Aktif') === x.is_active) && (!t || (x.question + ' ' + x.code).toLowerCase().includes(t))); }
  function draw() {
    const v = filtered(), total = v.length;
    if (!total) { PD.state(list, 'empty', all.length ? 'Tidak ada soal yang cocok.' : 'Bank soal kosong. Impor data/questions.json atau tambah soal.'); document.getElementById('q-pager').innerHTML = ''; return; }
    list.innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode</th><th>Soal</th><th>Kategori</th><th>Level</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' + v.slice((page - 1) * SIZE, page * SIZE).map(x => '<tr data-id="' + x.id + '"><td>' + PD.esc(x.code) + '</td><td class="msg">' + PD.esc(x.question) + '</td><td>' + PD.esc(x.category) + '</td><td>' + PD.esc(x.difficulty) + '</td><td><span class="badge' + (x.is_active ? '' : ' gray') + '">' + (x.is_active ? 'Aktif' : 'Nonaktif') + '</span></td><td class="act"><button class="btn btn-outline btn-sm" data-a="view">Lihat</button> <button class="btn btn-outline btn-sm" data-a="edit">Edit</button> <button class="btn btn-outline btn-sm" data-a="tog">' + (x.is_active ? 'Nonaktifkan' : 'Aktifkan') + '</button> <button class="btn btn-danger btn-sm" data-a="del">Hapus</button></td></tr>').join('') + '</tbody></table></div>';
    AD.pager(document.getElementById('q-pager'), page, SIZE, total, p => { page = p; draw(); });
  }
  const preview = x => PD.modal('<h3>' + PD.esc(x.code) + '</h3><p><b>' + PD.esc(x.question) + '</b></p>' + x.options.map((o, i) => '<p style="margin:0 0 6px">' + L[i] + '. ' + PD.esc(o) + (i === x.correct_index ? ' <span class="badge">Benar</span>' : '') + '</p>').join('') + '<p class="muted" style="margin-top:10px">' + PD.esc(x.explanation) + '</p>');
  function form(x) {
    const isNew = !x, v = x || { category: '', difficulty: 'sedang', options: ['', '', '', ''], correct_index: 0, is_active: true, question: '', explanation: '' };
    const cats = [...new Set(all.map(a => a.category))];
    const m = PD.modal('<h3>' + (isNew ? 'Tambah' : 'Edit') + ' soal</h3><form id="q-form" novalidate><div class="field"><label for="qf-q">Pertanyaan</label><textarea id="qf-q" rows="3">' + PD.esc(v.question) + '</textarea></div><div class="form-grid"><div class="field"><label for="qf-cat">Kategori</label><input id="qf-cat" list="qf-cats" type="text" value="' + PD.esc(v.category) + '"><datalist id="qf-cats">' + cats.map(c => '<option value="' + PD.esc(c) + '">').join('') + '</datalist></div><div class="field"><label for="qf-d">Tingkat kesulitan</label><select id="qf-d">' + ['mudah', 'sedang', 'sulit'].map(d => '<option' + (d === v.difficulty ? ' selected' : '') + '>' + d + '</option>').join('') + '</select></div></div><label>Pilihan jawaban (pilih yang benar)</label>' + v.options.map((o, i) => '<div class="radio-row"><input type="radio" name="qf-c" value="' + i + '" id="qf-r' + i + '" ' + (i === v.correct_index ? 'checked' : '') + ' aria-label="Jawaban benar ' + L[i] + '"><input type="text" id="qf-o' + i + '" value="' + PD.esc(o) + '" aria-label="Pilihan ' + L[i] + '" placeholder="Pilihan ' + L[i] + '"></div>').join('') + '<div class="field" style="margin-top:12px"><label for="qf-e">Pembahasan</label><textarea id="qf-e" rows="3">' + PD.esc(v.explanation) + '</textarea></div><div class="field"><label><input type="checkbox" id="qf-a" ' + (v.is_active ? 'checked' : '') + '> Aktif di kuis publik</label></div><div class="err" id="qf-err" role="alert"></div><div class="hero-actions"><button class="btn btn-primary" type="submit">Simpan</button><button class="btn btn-outline" type="button" id="qf-cancel">Batal</button></div></form>');
    m.el.querySelector('#qf-cancel').addEventListener('click', m.close);
    m.el.querySelector('#q-form').addEventListener('submit', async e => {
      e.preventDefault(); const g = id => m.el.querySelector('#' + id), err = g('qf-err');
      const out = { question: g('qf-q').value.trim(), category: g('qf-cat').value.trim(), difficulty: g('qf-d').value, options: [0, 1, 2, 3].map(i => g('qf-o' + i).value.trim()), correct_index: +m.el.querySelector('input[name=qf-c]:checked').value, explanation: g('qf-e').value.trim(), is_active: g('qf-a').checked };
      if (!out.question || !out.category || !out.explanation) { err.textContent = 'Pertanyaan, kategori, dan pembahasan wajib diisi.'; return; }
      if (out.options.some(o => !o) || new Set(out.options).size !== 4) { err.textContent = 'Keempat pilihan harus diisi dan tidak boleh sama.'; return; }
      if (all.some(a => a.question.trim().toLowerCase() === out.question.toLowerCase() && (!x || a.id !== x.id))) { err.textContent = 'Soal dengan pertanyaan yang sama sudah ada.'; return; }
      if (isNew) out.code = 'ADM-' + Date.now().toString(36).toUpperCase();
      const res = isNew ? await PD.sb.from('quiz_questions').insert(out) : await PD.sb.from('quiz_questions').update(out).eq('id', x.id);
      if (res.error) { err.textContent = 'Gagal menyimpan: ' + res.error.message; return; }
      m.close(); PD.toast('Soal tersimpan.'); load();
    });
  }
  list.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const x = all.find(a => a.id === b.closest('tr').dataset.id); if (!x) return;
    if (b.dataset.a === 'view') preview(x);
    else if (b.dataset.a === 'edit') form(x);
    else if (b.dataset.a === 'tog') { const { error } = await PD.sb.from('quiz_questions').update({ is_active: !x.is_active }).eq('id', x.id); if (error) PD.toast(error.message, 'error'); else { PD.toast('Status diubah.'); load(); } }
    else if (await AD.confirm('Hapus soal ' + x.code + ' secara permanen?', 'Hapus')) { const { data, error } = await PD.sb.from('quiz_questions').delete().eq('id', x.id).select('id'); if (error || !data.length) PD.toast('Gagal menghapus.', 'error'); else { PD.toast('Soal dihapus.'); load(); } }
  });
  document.getElementById('q-add').addEventListener('click', () => form(null));
  document.getElementById('q-export').addEventListener('click', () => { AD.download('bank-soal.json', JSON.stringify(all.map(({ code, category, difficulty, question, options, correct_index, explanation, is_active }) => ({ code, category, difficulty, question, options, correct_index, explanation, is_active })), null, 1)); PD.sb.rpc('log_admin_event', { p_action: 'export', p_entity: 'quiz_questions', p_detail: { count: all.length } }); });
  document.getElementById('q-import').addEventListener('click', () => document.getElementById('q-file').click());
  document.getElementById('q-file').addEventListener('change', async e => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    let items; try { items = JSON.parse(await file.text()); } catch (er) { return PD.toast('Berkas bukan JSON yang valid.', 'error'); }
    if (!Array.isArray(items) || !items.length) return PD.toast('JSON harus berupa array soal.', 'error');
    const seen = new Set(), bad = [];
    items = items.map((x, i) => { x = Object.assign({}, x); if (!x.code) x.code = 'IMP-' + Date.now().toString(36).toUpperCase() + '-' + (i + 1); return x; });
    items.forEach((x, i) => {
      const ok = x && typeof x.question === 'string' && x.question.trim() && typeof x.category === 'string' && x.category && ['mudah', 'sedang', 'sulit'].includes(x.difficulty) && Array.isArray(x.options) && x.options.length === 4 && new Set(x.options).size === 4 && x.options.every(o => typeof o === 'string' && o.trim()) && Number.isInteger(x.correct_index) && x.correct_index >= 0 && x.correct_index <= 3 && typeof x.explanation === 'string' && x.explanation.trim();
      const key = x.question && x.question.trim().toLowerCase();
      if (!ok || seen.has(key) || seen.has('c:' + x.code)) bad.push(i + 1); seen.add(key); seen.add('c:' + x.code);
    });
    if (bad.length) return PD.toast('Impor dibatalkan. Soal bermasalah (nomor): ' + bad.slice(0, 15).join(', ') + (bad.length > 15 ? ' ...' : ''), 'error');
    if (!(await AD.confirm('Impor ' + items.length + ' soal? Soal dengan kode yang sama akan diperbarui.', 'Impor'))) return;
    let n = 0;
    for (let i = 0; i < items.length; i += 100) {
      const { data, error } = await PD.sb.rpc('admin_import_questions', { p_items: items.slice(i, i + 100) });
      if (error) { PD.toast('Impor berhenti: ' + error.message + ' (' + n + ' soal tersimpan).', 'error'); load(); return; } n += data;
    }
    PD.toast(n + ' soal diimpor.'); load();
  });
  const bind = (id, k) => document.getElementById(id).addEventListener(id === 'q-q' ? 'input' : 'change', PD.debounce(e => { f[k] = e.target.value.trim ? e.target.value.trim() : e.target.value; page = 1; draw(); }, 150));
  bind('q-q', 'q'); bind('q-cat', 'cat'); bind('q-diff', 'diff'); bind('q-st', 'st');
  load();
});
