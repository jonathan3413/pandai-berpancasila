(function () {
  const PD = (window.PD = window.PD || {});
  PD.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  PD.store = {
    get(k, d) { try { const v = localStorage.getItem('pd:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('pd:' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  PD.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  PD.fmtDate = d => { try { return new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };
  // Markdown ringan: paragraf, daftar "- ", judul "### ", **tebal**. Semua teks di-escape lebih dulu.
  PD.md = function (text) {
    const inline = s => PD.esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    let out = '', list = false, para = [];
    const flush = () => { if (para.length) { out += '<p>' + inline(para.join(' ')) + '</p>'; para = []; } };
    String(text || '').split(/\r?\n/).forEach(l => {
      if (/^\s*-\s+/.test(l)) { flush(); if (!list) { out += '<ul>'; list = true; } out += '<li>' + inline(l.replace(/^\s*-\s+/, '')) + '</li>'; }
      else {
        if (list) { out += '</ul>'; list = false; }
        if (!l.trim()) flush();
        else if (/^###\s+/.test(l)) { flush(); out += '<h4>' + inline(l.replace(/^###\s+/, '')) + '</h4>'; }
        else para.push(l.trim());
      }
    });
    flush(); if (list) out += '</ul>';
    return out;
  };
  PD.toast = function (msg, type) {
    let w = document.querySelector('.toasts');
    if (!w) { w = document.createElement('div'); w.className = 'toasts'; w.setAttribute('role', 'status'); w.setAttribute('aria-live', 'polite'); document.body.appendChild(w); }
    const t = document.createElement('div'); t.className = 'toast' + (type === 'error' ? ' error' : ''); t.textContent = msg; w.appendChild(t);
    setTimeout(() => t.remove(), 4200);
  };
  // Ilustrasi inisial (SVG) sebagai pengganti foto bila photo_url kosong.
  PD.avatar = function (name) {
    const ini = String(name || '?').replace(/^(Ir\.|Dr\.|Prof\.|Mr\.|K\.H\.|H\.C\.|Drs\.|\(H\.C\.\))\s*/gi, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#F9EEEE"/><circle cx="200" cy="120" r="52" fill="#C83232"/><path d="M90 300c0-70 50-100 110-100s110 30 110 100z" fill="#A92727"/><text x="200" y="138" font-family="Arial,sans-serif" font-size="48" font-weight="700" fill="#fff" text-anchor="middle">' + PD.esc(ini) + '</text></svg>';
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  };
  PD.plate = function (label) {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect width="240" height="240" fill="#F9EEEE"/><rect x="0" y="170" width="240" height="70" fill="#C83232"/><text x="120" y="130" font-family="Arial,sans-serif" font-size="34" font-weight="700" fill="#A92727" text-anchor="middle">' + PD.esc(label) + '</text></svg>';
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  };
  // Bila gambar kustom gagal dimuat, kembali ke gambar default (atribut data-fb).
  document.addEventListener('error', function (e) {
    const t = e.target;
    if (t && t.tagName === 'IMG' && t.dataset && t.dataset.fb) { const f = t.dataset.fb; delete t.dataset.fb; t.src = f; }
  }, true);
  PD.safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : null);
  PD.state = (el, kind, msg) => {
    if (kind === 'loading') el.innerHTML = '<div class="state"><div class="spinner" aria-hidden="true"></div>' + PD.esc(msg || 'Memuat...') + '</div>';
    else el.innerHTML = '<div class="state' + (kind === 'error' ? ' error' : '') + '">' + PD.esc(msg) + '</div>';
  };
  PD.modal = function (html, onClose) {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><button class="modal-x" aria-label="Tutup">&times;</button><div class="modal-content"></div></div>';
    bg.querySelector('.modal-content').innerHTML = html;
    const prev = document.activeElement;
    const close = () => { bg.remove(); document.removeEventListener('keydown', esc); if (prev && prev.focus) prev.focus(); if (onClose) onClose(); };
    const esc = e => { if (e.key === 'Escape') close(); };
    bg.addEventListener('click', e => { if (e.target === bg) close(); });
    bg.querySelector('.modal-x').addEventListener('click', close);
    document.addEventListener('keydown', esc);
    document.body.appendChild(bg);
    bg.querySelector('.modal-x').focus();
    return { el: bg.querySelector('.modal-content'), close };
  };

  document.addEventListener('DOMContentLoaded', function () {
    const t = document.querySelector('.nav-toggle'), l = document.getElementById('nav-links');
    if (t && l) {
      t.addEventListener('click', () => { const o = l.classList.toggle('open'); t.setAttribute('aria-expanded', o); });
      l.addEventListener('click', e => { if (e.target.tagName === 'A') { l.classList.remove('open'); t.setAttribute('aria-expanded', 'false'); } });
    }
    const y = document.getElementById('year'); if (y) y.textContent = new Date().getFullYear();
    const page = document.body.getAttribute('data-page');
    if (page && !document.body.classList.contains('admin')) PD.track('page_view', page);
    if (page === 'home') initHome();
  });

  async function initHome() {
    const [ev, fg] = await Promise.allSettled([PD.loadContent('historical_events', 'events.json', { flag: 'is_published' }), PD.loadContent('historical_figures', 'figures.json', { flag: 'is_published' })]);
    const he = document.getElementById('home-events'), hf = document.getElementById('home-figures');
    if (he) {
      if (ev.status === 'fulfilled') {
        const pick = ['pidato-1-juni', 'panitia-sembilan', 'proklamasi', 'sidang-ppki-18-agustus'];
        let rows = ev.value.data.filter(e => pick.includes(e.slug));
        if (!rows.length) rows = ev.value.data.slice(0, 4);
        he.innerHTML = rows.map(e => '<article class="card"><span class="badge">' + PD.esc(e.date_label) + '</span><h3 style="margin-top:10px">' + PD.esc(e.title) + '</h3><p class="muted">' + PD.esc(e.summary) + '</p></article>').join('');
      } else PD.state(he, 'error', 'Peristiwa belum dapat dimuat.');
    }
    if (hf) {
      if (fg.status === 'fulfilled') {
        hf.innerHTML = fg.value.data.slice(0, 3).map(f => '<article class="card"><img src="' + (PD.safeUrl(f.photo_url) || PD.avatar(f.name)) + '" alt="Ilustrasi ' + PD.esc(f.short_name || f.name) + '" data-fb="' + PD.avatar(f.name) + '" width="400" height="300" loading="lazy" style="border-radius:8px;margin-bottom:14px"><h3>' + PD.esc(f.name) + '</h3><p class="muted">' + PD.esc(f.role) + '</p></article>').join('');
      } else PD.state(hf, 'error', 'Tokoh belum dapat dimuat.');
    }
    const box = document.getElementById('home-stats'); if (!box) return;
    let s = null;
    if (PD.sb) { try { const r = await PD.sb.rpc('public_stats'); if (!r.error) s = r.data; } catch (e) {} }
    const items = [];
    if (s) { items.push(['Komentar', s.comments], ['Soal kuis', s.questions], ['Materi', s.materials], ['Tokoh', s.figures], ['Kuis dikerjakan', s.attempts]); }
    else {
      try {
        const [m, f, q] = await Promise.all(['materials.json', 'figures.json', 'questions.json'].map(x => fetch(PD.root + 'data/' + x).then(r => r.json())));
        items.push(['Materi', m.length], ['Tokoh', f.length], ['Soal kuis', q.length]);
      } catch (e) {}
    }
    if (items.length) box.innerHTML = items.map(i => '<div class="stat"><b>' + Number(i[1]).toLocaleString('id-ID') + '</b><span>' + i[0] + '</span></div>').join('');
    else box.closest('section').hidden = true;
  }
})();
