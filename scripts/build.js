// Validasi proyek dan pembuatan supabase/seed.sql dari berkas data/*.json.
// Pemakaian: npm run build   (membuat seed.sql + validasi)   |   npm test   (hanya validasi)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const errors = [], ok = m => console.log('  ok  ' + m), fail = m => { errors.push(m); console.log('  GAGAL ' + m); };

// --- 1. Validasi bank soal ---
const qs = read('data/questions.json');
const seen = new Set(), codes = new Set(), cats = {};
qs.forEach((q, i) => {
  const w = 'soal #' + (i + 1) + ' (' + q.code + ')';
  if (!q.code || codes.has(q.code)) fail(w + ': kode kosong/duplikat'); codes.add(q.code);
  const key = String(q.question).toLowerCase().replace(/\W+/g, ' ').trim();
  if (seen.has(key)) fail(w + ': pertanyaan duplikat'); seen.add(key);
  if (!Array.isArray(q.options) || q.options.length !== 4 || new Set(q.options).size !== 4 || q.options.some(o => !String(o).trim())) fail(w + ': harus punya 4 pilihan unik');
  if (!Number.isInteger(q.correct_index) || q.correct_index < 0 || q.correct_index > 3) fail(w + ': correct_index tidak valid');
  if (!q.explanation || !q.question || !q.category) fail(w + ': pembahasan/pertanyaan/kategori kosong');
  if (!['mudah', 'sedang', 'sulit'].includes(q.difficulty)) fail(w + ': difficulty tidak valid');
  cats[q.category] = (cats[q.category] || 0) + 1;
});
qs.length >= 300 ? ok('bank soal: ' + qs.length + ' soal, ' + Object.keys(cats).length + ' kategori, tanpa duplikat kode/pertanyaan') : fail('jumlah soal kurang dari 300: ' + qs.length);

// --- 2. Validasi konten lain ---
const ev = read('data/events.json'), fg = read('data/figures.json'), mt = read('data/materials.json');
[['events', ev, ['slug', 'period', 'date_label', 'title', 'summary']], ['figures', fg, ['name', 'role', 'bio']], ['materials', mt, ['slug', 'title', 'content']]].forEach(([n, a, req]) => {
  a.forEach((x, i) => req.forEach(k => { if (!x[k]) fail(n + ' #' + (i + 1) + ': field ' + k + ' kosong'); }));
  const slugs = a.map(x => x.slug).filter(Boolean); if (new Set(slugs).size !== slugs.length) fail(n + ': slug duplikat');
});
fg.length === 10 ? ok('10 tokoh wajib tersedia') : fail('jumlah tokoh bukan 10: ' + fg.length);
ok('konten: ' + ev.length + ' peristiwa, ' + mt.length + ' materi');

// --- 3. Periksa tautan dan aset lokal pada HTML ---
const htmls = [];
(function walk(d) { fs.readdirSync(d, { withFileTypes: true }).forEach(e => { if (['node_modules', '.git'].includes(e.name)) return; const p = path.join(d, e.name); e.isDirectory() ? walk(p) : p.endsWith('.html') && htmls.push(p); }); })(root);
let links = 0;
htmls.forEach(f => {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/(?:href|src)="([^"#?]+)(?:[#?][^"]*)?"/g)) {
    const u = m[1]; if (/^(https?:|mailto:|data:|\/\/)/.test(u)) continue;
    links++; if (!fs.existsSync(path.join(path.dirname(f), u))) fail(path.relative(root, f) + ': berkas tidak ditemukan -> ' + u);
  }
});
ok(links + ' tautan/aset lokal diperiksa pada ' + htmls.length + ' halaman HTML');

// --- 4. Pemindaian rahasia pada kode yang dikirim ke browser ---
let leaks = 0;
const scan = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) return scan(p); if (!/\.(js|html|css|json)$/.test(e.name)) return; const t = fs.readFileSync(p, 'utf8'); if (/sb_secret_|service_role|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\./.test(t)) { leaks++; fail('kemungkinan rahasia di ' + path.relative(root, p)); } });
['js', 'css', 'data', 'admin'].forEach(d => scan(path.join(root, d))); ['index', 'sejarah', 'materi', 'tokoh', 'kuis'].forEach(n => { const t = fs.readFileSync(path.join(root, n + '.html'), 'utf8'); if (/sb_secret_|service_role/.test(t)) { leaks++; fail('rahasia di ' + n + '.html'); } });
if (!leaks) ok('tidak ada Secret/service key di frontend');

// --- 5. Buat seed.sql ---
if (!process.argv.includes('--check')) {
  const L = v => v == null ? 'null' : '$q$' + String(v) + '$q$';
  const B = v => (v === false ? 'false' : 'true');
  let s = '-- Dibuat otomatis oleh scripts/build.js dari data/*.json. Jalankan SETELAH schema.sql. Aman dijalankan ulang.\n';
  s += 'insert into public.materials (slug, category, title, summary, content, sort_order, is_published) values\n' + mt.map(m => '(' + [L(m.slug), L(m.category), L(m.title), L(m.summary), L(m.content), m.sort_order, B(m.is_published)].join(', ') + ')').join(',\n') + '\non conflict (slug) do nothing;\n\n';
  s += 'insert into public.historical_events (slug, period, date_label, title, summary, details, figure, image_url, sort_order, is_published) values\n' + ev.map(e => '(' + [L(e.slug), L(e.period), L(e.date_label), L(e.title), L(e.summary), L(e.details), L(e.figure), L(e.image_url), e.sort_order, B(e.is_published)].join(', ') + ')').join(',\n') + '\non conflict (slug) do nothing;\n\n';
  s += 'insert into public.historical_figures (name, short_name, life_span, tags, role, bio, contributions, extra, photo_url, sort_order, is_published)\nselect * from (values\n' + fg.map(f => '(' + [L(f.name), L(f.short_name), L(f.life_span), 'array[' + f.tags.map(L).join(', ') + ']::text[]', L(f.role), L(f.bio), L(f.contributions), L(f.extra), L(f.photo_url), f.sort_order, B(f.is_published)].join(', ') + ')').join(',\n') + '\n) as v(name, short_name, life_span, tags, role, bio, contributions, extra, photo_url, sort_order, is_published)\nwhere not exists (select 1 from public.historical_figures);\n\n';
  s += 'insert into public.quiz_questions (code, category, difficulty, question, options, correct_index, explanation, is_active) values\n' + qs.map(q => '(' + [L(q.code), L(q.category), L(q.difficulty), L(q.question), L(JSON.stringify(q.options)) + '::jsonb', q.correct_index, L(q.explanation), B(q.is_active)].join(', ') + ')').join(',\n') + '\non conflict (code) do nothing;\n';
  fs.writeFileSync(path.join(root, 'supabase/seed.sql'), s);
  ok('supabase/seed.sql dibuat (' + Math.round(s.length / 1024) + ' KB)');
}
if (errors.length) { console.log('\n' + errors.length + ' masalah ditemukan.'); process.exit(1); }
console.log('\nSemua pemeriksaan lolos.');
