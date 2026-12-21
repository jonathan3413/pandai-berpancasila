(function () {
  const PD = window.PD, app = document.getElementById('quiz-app');
  if (!app) return;
  let bank = [], S = null, timerId = null;
  const prefs = Object.assign({ count: 10, mode: 'latihan', category: 'Semua', difficulty: 'Semua' }, PD.store.get('quiz_prefs', {}));
  const mmss = s => { s = Math.max(0, s); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const L = 'ABCD';

  function setup() {
    clearInterval(timerId);
    const cats = [...new Set(bank.map(q => q.category))].sort();
    const hist = PD.store.get('quiz_history', []), cs = PD.store.get('quiz_cat_stats', {});
    const best = hist.reduce((m, h) => Math.max(m, h.score), 0), avg = hist.length ? Math.round(hist.reduce((s, h) => s + h.score, 0) / hist.length) : 0;
    app.innerHTML =
      '<div class="card"><h2>Atur kuis</h2><p class="muted">Bank soal aktif: <b>' + bank.length + '</b> soal.</p>' +
      '<div class="field"><label>Jumlah soal</label><div class="opt-group" id="o-count">' + [10, 20, 50, 100].map(n => '<button type="button" class="chip" data-v="' + n + '" aria-pressed="' + (prefs.count === n) + '">' + n + ' soal</button>').join('') + '</div></div>' +
      '<div class="field"><label>Mode</label><div class="opt-group" id="o-mode"><button type="button" class="chip" data-v="latihan" aria-pressed="' + (prefs.mode === 'latihan') + '">Latihan (jawaban langsung dibahas)</button><button type="button" class="chip" data-v="ujian" aria-pressed="' + (prefs.mode === 'ujian') + '">Ujian (timer, pembahasan di akhir)</button></div></div>' +
      '<div class="grid g2"><div class="field"><label for="o-cat">Kategori</label><select id="o-cat"><option>Semua</option>' + cats.map(c => '<option' + (c === prefs.category ? ' selected' : '') + '>' + PD.esc(c) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="o-diff">Tingkat kesulitan</label><select id="o-diff">' + ['Semua', 'mudah', 'sedang', 'sulit'].map(d => '<option' + (d === prefs.difficulty ? ' selected' : '') + '>' + d + '</option>').join('') + '</select></div></div>' +
      '<p class="hint" id="o-info"></p><button class="btn btn-primary" id="o-start">Mulai kuis</button></div>' +
      '<div class="grid g3" style="margin-top:20px"><div class="stat"><b>' + hist.length + '</b><span>Kuis dikerjakan</span></div><div class="stat"><b>' + (hist.length ? best : '-') + '</b><span>Nilai tertinggi</span></div><div class="stat"><b>' + (hist.length ? avg : '-') + '</b><span>Rata-rata nilai</span></div></div>' +
      (Object.keys(cs).length ? '<div class="card" style="margin-top:20px"><h3>Performa per kategori</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kategori</th><th>Benar</th><th>Akurasi</th></tr></thead><tbody>' + Object.entries(cs).map(([k, v]) => '<tr><td>' + PD.esc(k) + '</td><td>' + v.c + ' / ' + v.t + '</td><td>' + Math.round(v.c / v.t * 100) + '%</td></tr>').join('') + '</tbody></table></div></div>' : '') +
      '<div class="card" style="margin-top:20px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="margin:0">Riwayat kuis</h3>' + (hist.length ? '<button class="btn btn-outline btn-sm" id="h-clear">Hapus riwayat</button>' : '') + '</div>' +
      (hist.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Mode</th><th>Kategori</th><th>Skor</th><th>Durasi</th></tr></thead><tbody>' + hist.slice(0, 15).map(h => '<tr><td>' + PD.esc(PD.fmtDate(h.date)) + '</td><td>' + PD.esc(h.mode) + '</td><td>' + PD.esc(h.category) + '</td><td>' + h.correct + '/' + h.total + ' (' + h.score + ')</td><td>' + mmss(h.duration) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="muted" style="margin:12px 0 0">Belum ada riwayat. Kerjakan kuis pertama Anda.</p>') + '</div>';
    const info = () => { const n = pool().length; document.getElementById('o-info').textContent = n + ' soal cocok dengan pilihan ini' + (n < prefs.count ? '. Kuis akan memakai ' + n + ' soal.' : '.'); document.getElementById('o-start').disabled = n === 0; };
    const group = (id, key, num) => document.getElementById(id).addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; prefs[key] = num ? +b.dataset.v : b.dataset.v; document.querySelectorAll('#' + id + ' .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); PD.store.set('quiz_prefs', prefs); info(); });
    group('o-count', 'count', true); group('o-mode', 'mode', false);
    document.getElementById('o-cat').addEventListener('change', e => { prefs.category = e.target.value; PD.store.set('quiz_prefs', prefs); info(); });
    document.getElementById('o-diff').addEventListener('change', e => { prefs.difficulty = e.target.value; PD.store.set('quiz_prefs', prefs); info(); });
    document.getElementById('o-start').addEventListener('click', start);
    const hc = document.getElementById('h-clear'); if (hc) hc.addEventListener('click', () => { PD.store.set('quiz_history', []); PD.store.set('quiz_cat_stats', {}); setup(); });
    info();
  }
  const pool = () => bank.filter(q => (prefs.category === 'Semua' || q.category === prefs.category) && (prefs.difficulty === 'Semua' || q.difficulty === prefs.difficulty));

  function start() {
    const picked = PD.shuffle(pool()).slice(0, prefs.count); // tanpa pengulangan dalam satu sesi
    S = {
      mode: prefs.mode, i: 0, t0: Date.now(), limit: prefs.mode === 'ujian' ? picked.length * 45 : 0, finished: false,
      qs: picked.map(q => { const opts = PD.shuffle(q.options.map((t, k) => ({ t, ok: k === q.correct_index }))); return { src: q, opts, ans: null }; })
    };
    clearInterval(timerId);
    timerId = setInterval(tick, 1000);
    draw();
  }
  function elapsed() { return Math.round((Date.now() - S.t0) / 1000); }
  function tick() {
    const el = document.getElementById('q-timer'); if (!el || !S) return;
    if (S.limit) { const left = S.limit - elapsed(); el.textContent = mmss(left); if (left <= 0) finish(true); } else el.textContent = mmss(elapsed());
  }
  function draw() {
    const q = S.qs[S.i], n = S.qs.length, answered = S.qs.filter(x => x.ans !== null).length;
    const lock = S.mode === 'latihan' && q.ans !== null;
    app.innerHTML =
      '<div class="card"><div class="q-head"><span>Soal ' + (S.i + 1) + ' dari ' + n + ' &middot; ' + PD.esc(q.src.category) + ' &middot; ' + PD.esc(q.src.difficulty) + '</span><span>' + (S.limit ? 'Sisa waktu ' : 'Waktu ') + '<span class="q-timer" id="q-timer">00:00</span></span></div>' +
      '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + answered + '" aria-label="Progress pengerjaan"><i style="width:' + Math.round(answered / n * 100) + '%"></i></div>' +
      '<p class="q-text">' + PD.esc(q.src.question) + '</p><div class="choices">' +
      q.opts.map((o, k) => { let c = 'choice'; if (lock) { if (o.ok) c += ' right'; else if (q.ans === k) c += ' wrong'; } else if (q.ans === k) c += ' sel'; return '<button type="button" class="' + c + '" data-k="' + k + '"' + (lock ? ' disabled' : '') + '><span class="k">' + L[k] + '</span><span>' + PD.esc(o.t) + '</span></button>'; }).join('') + '</div>' +
      (lock ? '<div class="explain"><b>' + (q.opts[q.ans].ok ? 'Benar.' : 'Kurang tepat.') + '</b> ' + PD.esc(q.src.explanation) + '</div>' : '') +
      '<div class="q-nav"><button class="btn btn-outline" id="q-prev"' + (S.i === 0 ? ' disabled' : '') + '>Sebelumnya</button><button class="btn btn-outline" id="q-quit">Batalkan</button>' + (S.i === n - 1 ? '<button class="btn btn-primary" id="q-finish">Selesai</button>' : '<button class="btn btn-primary" id="q-next">Berikutnya</button>') + '</div>' +
      (S.mode === 'ujian' ? '<div class="q-map" aria-label="Navigasi soal">' + S.qs.map((x, k) => '<button data-go="' + k + '" class="' + (x.ans !== null ? 'ans' : 'un') + (k === S.i ? ' cur' : '') + '" aria-label="Soal ' + (k + 1) + (x.ans === null ? ', belum dijawab' : ', sudah dijawab') + '">' + (k + 1) + '</button>').join('') + '</div><p class="hint">Garis putus-putus berarti soal belum dijawab.</p>' : '') + '</div>';
    tick();
    app.querySelectorAll('.choice').forEach(b => b.addEventListener('click', () => { if (S.mode === 'latihan' && q.ans !== null) return; q.ans = +b.dataset.k; draw(); }));
    const on = (id, f) => { const e = document.getElementById(id); if (e) e.addEventListener('click', f); };
    on('q-prev', () => { S.i--; draw(); }); on('q-next', () => { S.i++; draw(); });
    on('q-quit', () => { clearInterval(timerId); S = null; setup(); });
    on('q-finish', () => {
      const un = S.qs.filter(x => x.ans === null).length;
      if (!un) return finish(false);
      const m = PD.modal('<h3>Selesaikan kuis?</h3><p>Masih ada ' + un + ' soal yang belum dijawab. Soal tersebut dihitung salah.</p><div class="hero-actions" style="margin-top:12px"><button class="btn btn-primary" id="m-yes">Selesaikan</button><button class="btn btn-outline" id="m-no">Kembali mengerjakan</button></div>');
      m.el.querySelector('#m-yes').addEventListener('click', () => { m.close(); finish(false); });
      m.el.querySelector('#m-no').addEventListener('click', m.close);
    });
    app.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { S.i = +b.dataset.go; draw(); }));
  }
  function finish(timeUp) {
    if (!S || S.finished) return; S.finished = true; clearInterval(timerId);
    const total = S.qs.length, correct = S.qs.filter(x => x.ans !== null && x.opts[x.ans].ok).length, score = Math.round(correct / total * 1000) / 10, dur = elapsed();
    const rec = { date: new Date().toISOString(), mode: S.mode, category: prefs.category, total, correct, score, duration: dur };
    const h = PD.store.get('quiz_history', []); h.unshift(rec); PD.store.set('quiz_history', h.slice(0, 50));
    const cs = PD.store.get('quiz_cat_stats', {});
    S.qs.forEach(x => { const c = x.src.category; cs[c] = cs[c] || { c: 0, t: 0 }; cs[c].t++; if (x.ans !== null && x.opts[x.ans].ok) cs[c].c++; });
    PD.store.set('quiz_cat_stats', cs);
    if (PD.sb) PD.sb.from('quiz_attempts').insert({ session_id: PD.sid(), mode: S.mode, category: prefs.category, total, correct, score, duration_sec: dur }).then(() => {}, () => {});
    const R = S; S = null;
    app.innerHTML = '<div class="card" style="text-align:center"><p class="muted" style="margin:0">' + (timeUp ? 'Waktu habis. ' : '') + 'Skor akhir</p><div class="score">' + score + '</div><p>' + correct + ' benar dari ' + total + ' soal &middot; ' + mmss(dur) + '</p><div class="hero-actions" style="justify-content:center"><button class="btn btn-primary" id="r-again">Kuis baru</button></div></div>' +
      '<div class="card" style="margin-top:20px"><h3>Pembahasan</h3>' + R.qs.map((x, k) => { const ok = x.ans !== null && x.opts[x.ans].ok, right = x.opts.find(o => o.ok).t; return '<div class="rev ' + (ok ? 'ok' : 'no') + '"><h4>' + (k + 1) + '. ' + PD.esc(x.src.question) + '</h4><p class="small" style="margin:0 0 4px">Jawaban Anda: ' + (x.ans === null ? '<i>tidak dijawab</i>' : PD.esc(x.opts[x.ans].t)) + '</p>' + (ok ? '' : '<p class="small" style="margin:0 0 4px">Jawaban benar: <b>' + PD.esc(right) + '</b></p>') + '<p class="small muted" style="margin:0">' + PD.esc(x.src.explanation) + '</p></div>'; }).join('') + '</div>';
    document.getElementById('r-again').addEventListener('click', setup);
    window.scrollTo({ top: 0 });
  }
  PD.state(app, 'loading', 'Memuat bank soal...');
  PD.loadQuestions().then(q => { bank = q; if (!bank.length) return PD.state(app, 'empty', 'Belum ada soal aktif.'); setup(); }).catch(() => PD.state(app, 'error', 'Bank soal gagal dimuat. Muat ulang halaman.'));
})();
