document.addEventListener('DOMContentLoaded', async () => {
  if (!(await AD.guard())) return;
  AD.crud({ table: 'historical_events', title: 'Sejarah', singular: 'peristiwa', labelKey: 'title', slugFrom: 'title', sub: 'Kelola peristiwa pada timeline sejarah. Urutan menentukan posisi pada timeline.',
    columns: [{ k: 'date_label', label: 'Tanggal' }, { k: 'title', label: 'Judul' }, { k: 'period', label: 'Periode' }],
    fields: [
      { k: 'title', label: 'Judul', req: true, full: true }, { k: 'date_label', label: 'Tanggal (teks)', req: true, hint: 'Contoh: 22 Juni 1945' }, { k: 'period', label: 'Periode', req: true, hint: 'Contoh: Perumusan Dasar Negara' },
      { k: 'slug', label: 'Slug (kosongkan untuk otomatis)' }, { k: 'figure', label: 'Tokoh terkait', hint: 'Pisahkan dengan titik koma (;)' },
      { k: 'summary', label: 'Ringkasan', type: 'textarea', rows: 3, req: true, full: true }, { k: 'details', label: 'Detail peristiwa', type: 'textarea', rows: 8, full: true, hint: 'Paragraf dipisah baris kosong; "- " untuk daftar.' },
      { k: 'image_url', label: 'URL gambar (opsional)', type: 'url', nullable: true, full: true },
      { k: 'sort_order', label: 'Urutan timeline', type: 'number' }, { k: 'is_published', label: 'Terbitkan di website', type: 'checkbox' }] });
});
