(function () {
  const PD = window.PD, KEY = 'tut_done';
  const done = new Set(PD.store.get(KEY, []));
  const boxes = [...document.querySelectorAll('[data-done]')];
  function refresh() {
    boxes.forEach(b => { b.checked = done.has(b.dataset.done); b.closest('.step').classList.toggle('done', b.checked); });
    const n = boxes.filter(b => b.checked).length, p = Math.round(n / boxes.length * 100);
    document.getElementById('tut-txt').textContent = n + ' dari ' + boxes.length;
    const bar = document.getElementById('tut-bar'); bar.style.width = p + '%'; bar.parentElement.setAttribute('aria-valuenow', n);
  }
  boxes.forEach(b => b.addEventListener('change', () => { b.checked ? done.add(b.dataset.done) : done.delete(b.dataset.done); PD.store.set(KEY, [...done]); refresh(); }));
  document.querySelectorAll('.code').forEach(c => {
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'copy'; btn.textContent = 'Salin'; btn.setAttribute('aria-label', 'Salin kode');
    btn.addEventListener('click', async () => {
      const text = c.querySelector('code').textContent.replace(/\n$/, '');
      const add = c.querySelectorAll('.add'); const out = add.length ? [...add].map(a => a.textContent.trim()).join('\n') : text;
      try { await navigator.clipboard.writeText(out); } catch (e) { const t = document.createElement('textarea'); t.value = out; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (er) {} t.remove(); }
      btn.textContent = 'Tersalin'; setTimeout(() => (btn.textContent = 'Salin'), 1500);
    });
    c.appendChild(btn);
  });
  refresh();
})();
