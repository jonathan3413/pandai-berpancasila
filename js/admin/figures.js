document.addEventListener('DOMContentLoaded', async () => {
  if (!(await AD.guard())) return;
  AD.crud({ table: 'historical_figures', title: 'Tokoh', singular: 'tokoh', labelKey: 'name', sub: 'Kelola profil tokoh perumus Pancasila.',
    columns: [{ k: 'name', label: 'Nama' }, { k: 'life_span', label: 'Tahun' }, { k: 'tags', label: 'Kategori' }],
    fields: [
      { k: 'name', label: 'Nama lengkap', req: true }, { k: 'short_name', label: 'Nama singkat' }, { k: 'life_span', label: 'Lahir - wafat' }, { k: 'tags', label: 'Kategori (pisahkan koma)', type: 'tags', hint: 'Contoh: Panitia Sembilan, Proklamator' },
      { k: 'role', label: 'Peran dalam perumusan Pancasila', req: true, full: true }, { k: 'bio', label: 'Biografi', type: 'textarea', rows: 6, full: true },
      { k: 'contributions', label: 'Kontribusi (satu per baris)', type: 'textarea', rows: 5, full: true }, { k: 'extra', label: 'Informasi tambahan', type: 'textarea', rows: 3, full: true },
      { k: 'photo_url', label: 'URL foto (opsional)', type: 'url', nullable: true, full: true, hint: 'Kosongkan untuk memakai ilustrasi inisial.' },
      { k: 'sort_order', label: 'Urutan tampilan', type: 'number' }, { k: 'is_published', label: 'Terbitkan di website', type: 'checkbox' }] });
});
