// Navegação: sumário lateral gerado a partir dos títulos e destaque da seção atual.
document.addEventListener('DOMContentLoaded', () => {
  const toc = document.querySelector('.toc ol');
  const main = document.querySelector('main');
  if (toc && main) {
    const hs = main.querySelectorAll('h2[id], h3[id]');
    hs.forEach((h) => {
      const li = document.createElement('li');
      li.className = h.tagName === 'H3' ? 'l3' : 'l2';
      if (h.tagName === 'H3' && !h.dataset.toc) return; // só h3 marcados entram
      const a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.dataset.short || h.childNodes[0].textContent.trim();
      li.appendChild(a);
      toc.appendChild(li);
    });
    const links = [...toc.querySelectorAll('a')];
    const obs = new IntersectionObserver((ents) => {
      ents.forEach((e) => {
        if (e.isIntersecting) {
          links.forEach((l) => l.classList.toggle('on', l.getAttribute('href') === '#' + e.target.id));
        }
      });
    }, { rootMargin: '-80px 0px -70% 0px' });
    hs.forEach((h) => obs.observe(h));
  }
  // botão "abrir todas as soluções" (útil para imprimir)
  document.querySelectorAll('[data-toggle-all]').forEach((b) => {
    b.addEventListener('click', () => {
      const ds = document.querySelectorAll('details');
      const open = [...ds].some((d) => !d.open);
      ds.forEach((d) => (d.open = open));
      b.textContent = open ? 'Recolher todas as respostas' : 'Abrir todas as respostas';
    });
  });
});
