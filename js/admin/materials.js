document.addEventListener('DOMContentLoaded', async () => {
  if (!(await AD.guard())) return;
  AD.crud({ table: 'materials', title: 'Materi', singular: 'materi', labelKey: 'title', slugFrom: 'title', sub: 'Kelola materi pembelajaran yang tampil di halaman Materi.',
    columns: [{ k: 'title', label: 'Judul' }, { k: 'category', label: 'Kategori' }],
    fields: [
      { k: 'title', label: 'Judul', req: true, full: true }, { k: 'slug', label: 'Slug (kosongkan untuk otomatis)', hint: 'Dipakai sebagai penanda unik materi.' }, { k: 'category', label: 'Kategori', req: true },
      { k: 'summary', label: 'Deskripsi singkat', full: true }, { k: 'content', label: 'Isi materi', type: 'textarea', rows: 10, req: true, full: true, hint: 'Pisahkan paragraf dengan baris kosong. Awali baris dengan "- " untuk daftar, "### " untuk subjudul, **teks** untuk huruf tebal.' },
      { k: 'sort_order', label: 'Urutan', type: 'number' }, { k: 'is_published', label: 'Terbitkan di website', type: 'checkbox' }] });
});
