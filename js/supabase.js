(function () {
  const C = window.PD_CONFIG || {};
  const PD = (window.PD = window.PD || {});
  PD.root = document.body ? document.body.getAttribute('data-root') || '' : '';
  PD.configured = !!(C.SUPABASE_URL && C.SUPABASE_KEY && !/^ISI_/.test(C.SUPABASE_KEY) && window.supabase && window.supabase.createClient);
  PD.sb = PD.configured
    ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'pd-auth' } })
    : null;

  // Muat konten: Supabase bila tersedia, jika tidak (atau error) pakai berkas data/*.json sebagai cadangan.
  PD.loadContent = async function (table, file, o) {
    o = o || {};
    if (PD.sb) {
      try {
        let rows = [], from = 0;
        for (;;) {
          let q = PD.sb.from(table).select('*');
          if (o.flag) q = q.eq(o.flag, true);
          q = q.order(o.order || 'sort_order', { ascending: true }).range(from, from + 999);
          const { data, error } = await q;
          if (error) throw error;
          rows = rows.concat(data);
          if (data.length < 1000) break;
          from += 1000;
        }
        return { data: rows, source: 'supabase' };
      } catch (e) { console.warn('Supabase gagal, memakai data lokal:', e.message || e); }
    }
    const res = await fetch(PD.root + 'data/' + file);
    if (!res.ok) throw new Error('Gagal memuat data/' + file);
    let data = await res.json();
    if (o.flag) data = data.filter(x => x[o.flag] !== false);
    if (!o.order || o.order === 'sort_order') data.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    return { data, source: 'local' };
  };

  PD.sid = function () {
    let s = null;
    try { s = localStorage.getItem('pd:sid'); } catch (e) {}
    if (!s) {
      s = (window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
      try { localStorage.setItem('pd:sid', s); } catch (e) {}
    }
    return s;
  };
  PD.track = function (type, page, ref) {
    if (!PD.sb) return;
    PD.sb.from('visitor_analytics').insert({ session_id: PD.sid(), event_type: type, page: String(page).slice(0, 100), ref: ref ? String(ref).slice(0, 100) : null }).then(() => {}, () => {});
  };
})();
