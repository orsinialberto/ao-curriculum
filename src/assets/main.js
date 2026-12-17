// Voce "Home" quando si è già nella home: si risale in cima senza ricaricare la pagina.
document.querySelector('a[data-home]')?.addEventListener('click', (e) => {
  const link = e.currentTarget;
  if (link.pathname !== location.pathname || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (location.hash) history.replaceState(null, '', location.pathname);
  scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
});

// Selettore della palette: pallino con la palette attiva che apre un menu di scelta.
// La palette salvata viene applicata prima del disegno da uno script inline in <head> (vedi pages.mjs).
(() => {
  const root = document.documentElement;
  const pal = document.querySelector('.pal');
  if (!pal) return;
  const trigger = pal.querySelector('.pal__btn');
  const menu = pal.querySelector('.pal__menu');
  const options = [...menu.querySelectorAll('button[data-p]')];
  const meta = document.querySelector('meta[name="theme-color"]');
  const fallback = options[0].dataset.p;
  // Link "Scarica il CV": puntano al PDF con la palette scelta (generati da npm run cv in /cv/; la predefinita resta nella radice)
  const cvLinks = [...document.querySelectorAll('a[download][href*="cv-alberto-orsini-"]')];
  cvLinks.forEach((a) => { a.dataset.cvBase = a.getAttribute('href'); });
  const cvHref = (base, id) => (id === fallback ? base : base.replace(/\/cv-alberto-orsini-(\w+)\.pdf$/, `/cv/cv-alberto-orsini-$1-${id}.pdf`));

  // Allinea pallino, etichetta e stato dei bottoni alla palette corrente
  const sync = (id) => {
    const current = options.find((o) => o.dataset.p === id) || options[0];
    options.forEach((o) => o.setAttribute('aria-pressed', String(o === current)));
    trigger.replaceChildren(current.querySelector('.pal__sw').cloneNode());
    trigger.setAttribute('aria-label', `${trigger.dataset.label}: ${current.dataset.name}`);
    cvLinks.forEach((a) => { a.href = cvHref(a.dataset.cvBase, current.dataset.p); });
  };
  const apply = (option) => {
    const id = option.dataset.p;
    if (id === fallback) delete root.dataset.palette;
    else root.dataset.palette = id;
    if (meta) meta.content = option.dataset.bg;
    sync(id);
    try { localStorage.setItem('ao-palette', id); } catch { /* memoria non disponibile: la scelta vale solo per questa pagina */ }
  };

  let transition = null;
  const open = (state) => {
    if (state) pal.dataset.open = '';
    else delete pal.dataset.open;
    trigger.setAttribute('aria-expanded', String(state));
  };

  sync(root.dataset.palette || fallback);
  pal.hidden = false;

  trigger.addEventListener('click', (e) => {
    const willOpen = !('open' in pal.dataset);
    open(willOpen);
    // Da tastiera (detail = 0) il focus passa all'opzione attiva; col mouse resta sul pallino
    if (willOpen && e.detail === 0) (options.find((o) => o.getAttribute('aria-pressed') === 'true') || options[0]).focus();
  });
  // Il menu resta aperto dopo la scelta, così si possono confrontare le palette
  menu.addEventListener('click', (e) => {
    const option = e.target.closest('button[data-p]');
    if (!option || option.getAttribute('aria-pressed') === 'true') return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduce) return apply(option);
    // Un cambio ravvicinato chiude subito la dissolvenza precedente invece di accodarsi
    if (transition) transition.skipTransition();
    root.classList.add('pal-vt');
    const t = (transition = document.startViewTransition(() => apply(option)));
    t.ready.catch(() => {});
    t.finished.finally(() => { if (transition === t) { transition = null; root.classList.remove('pal-vt'); } });
  });
  document.addEventListener('click', (e) => { if (!pal.contains(e.target)) open(false); });
  pal.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && 'open' in pal.dataset) { open(false); trigger.focus(); }
  });
  // Chiude quando il focus va altrove con la tastiera (relatedTarget nullo = clic: lo gestisce il listener sul documento)
  pal.addEventListener('focusout', (e) => { if (e.relatedTarget && !pal.contains(e.relatedTarget)) open(false); });
})();

// Macintosh della hero: la faccina ASCII guarda verso il puntatore e cambia espressione
// (contenta sopra il Mac, stupita se il mouse corre, addormentata dopo un po' di calma, > < al clic).
(() => {
  const mac = document.querySelector('.mac');
  if (!mac) return;
  const face = mac.querySelector('.mac__face'), eyes = mac.querySelector('.mac__eyes');
  const [eyeL, eyeR] = eyes.children, mouth = mac.querySelector('.mac__mouth');
  const FACES = { calm: '^^-', happy: '^^w', wow: 'OOo', sleep: '--_', squeeze: '><w', blink: '--' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let mood = '', hold = 0, idle, last = { x: 0, y: 0, t: 0 }, cur = { x: 0, y: 0 }, aim = { x: 0, y: 0 }, raf = 0, hover = false;

  const draw = (f) => { const s = FACES[f]; eyeL.textContent = s[0]; eyeR.textContent = s[1]; if (s[2]) mouth.textContent = s[2]; };
  const set = (m) => { if (m !== mood) { mood = m; mac.dataset.face = m; draw(m); } };
  const settle = () => { if (performance.now() >= hold) set(hover ? 'happy' : 'calm'); };
  const wake = () => { clearTimeout(idle); idle = setTimeout(() => set('sleep'), 6000); };

  // Inseguimento morbido: occhi e bocca scivolano verso la direzione del puntatore, gli occhi un po' di più
  const step = () => {
    cur.x += (aim.x - cur.x) * 0.18; cur.y += (aim.y - cur.y) * 0.18;
    face.setAttribute('transform', `translate(${cur.x.toFixed(2)} ${cur.y.toFixed(2)})`);
    eyes.setAttribute('transform', `translate(${(cur.x * 0.35).toFixed(2)} ${(cur.y * 0.35).toFixed(2)})`);
    raf = Math.abs(aim.x - cur.x) + Math.abs(aim.y - cur.y) > 0.05 ? requestAnimationFrame(step) : 0;
  };

  addEventListener('pointermove', (e) => {
    const r = mac.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.3);
    const d = Math.hypot(dx, dy) || 1, k = Math.min(d / 260, 1);
    aim = reduce.matches ? { x: 0, y: 0 } : { x: (dx / d) * k * 26, y: (dy / d) * k * 18 };
    if (!raf) raf = requestAnimationFrame(step);
    hover = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
    const speed = Math.hypot(e.clientX - last.x, e.clientY - last.y) / Math.max(e.timeStamp - last.t, 1);
    last = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    if (speed > 2.5 && !hover && e.pointerType === 'mouse') { set('wow'); hold = performance.now() + 700; setTimeout(settle, 720); }
    else settle();
    wake();
  }, { passive: true });
  mac.addEventListener('pointerdown', () => { set('squeeze'); hold = performance.now() + 600; setTimeout(settle, 620); wake(); });
  document.documentElement.addEventListener('pointerleave', () => { hover = false; aim = { x: 0, y: 0 }; if (!raf) raf = requestAnimationFrame(step); settle(); });

  // Battito di ciglia ogni tanto, solo quando è tranquilla
  const blink = () => {
    if (!reduce.matches && (mood === 'calm' || mood === 'happy') && !document.hidden) { draw('blink'); setTimeout(() => draw(mood), 140); }
    setTimeout(blink, 2500 + Math.random() * 3500);
  };
  set('calm'); wake(); setTimeout(blink, 3000);

  // Easter egg: clic, Invio o spazio sul Mac aprono Bug Invaders (il gioco si scarica solo ora).
  // Ogni tanto il prompt suggerisce di giocare.
  // Alla chiusura il browser riporta il focus sul Mac: se il gioco era stato aperto col mouse lo togliamo,
  // così non compare il riquadro del focus; da tastiera resta, per sapere dove si è.
  const play = (key) => import('/js/game.js').then(async (g) => {
    const d = await g.open();
    if (!key) d.addEventListener('close', () => mac.blur(), { once: true });
  });
  mac.addEventListener('click', () => play(false));
  mac.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set('squeeze'); play(true); } });
  const prompt = mac.querySelector('.mac__cur').previousSibling;
  setInterval(() => { if (!document.hidden) { prompt.data = 'ao:~$ play?'; setTimeout(() => { prompt.data = 'ao:~$'; }, 2500); } }, 9000);
})();

// Hero alla prima visita della sessione: il testo si scrive da solo, con il cursore che lo segue; alla fine il cursore
// sparisce e i bottoni compaiono. Un clic, un tasto o lo scroll completano subito la scrittura.
(() => {
  const root = document.documentElement, hero = document.querySelector('.hero');
  if (!hero || !root.classList.contains('hero-intro')) return;
  const parts = [...hero.querySelectorAll('.tag,h1,.role,.lead')];
  let cur = hero.querySelector('.cur'), done = false;
  const end = () => {
    if (done) return;
    done = true;
    parts.forEach((el, i) => { el.innerHTML = saved[i]; });
    root.classList.remove('hero-intro', 'tw-on');
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((t) => removeEventListener(t, end));
  };
  if (!cur || matchMedia('(prefers-reduced-motion: reduce)').matches) return root.classList.remove('hero-intro');
  const saved = parts.map((el) => el.innerHTML);
  // Ogni carattere in un <i> nascosto; il cursore non va avvolto
  const groups = parts.map((el) => {
    const out = [];
    const wrap = (node) => {
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 3) {
          const f = document.createDocumentFragment();
          for (const ch of n.data) { const c = document.createElement('i'); c.className = 'tw'; c.textContent = ch; f.append(c); out.push(c); }
          n.replaceWith(f);
        } else if (n !== cur) wrap(n);
      }
    };
    wrap(el);
    return out;
  });
  root.classList.add('tw-on');
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((t) => addEventListener(t, end, { passive: true }));
  // [pausa prima, ms per carattere]: il nome a ritmo umano, il resto veloce
  const plan = [[350, () => 24], [250, (c) => (c === ' ' ? 260 : 55 + Math.random() * 100)], [250, () => 20], [180, () => 5]];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  (async () => {
    for (const [g, chars] of groups.entries()) {
      const [pause, speed] = plan[g];
      chars[0]?.before(cur);
      await wait(pause);
      for (const c of chars) {
        if (done) return;
        c.style.visibility = 'visible';
        c.after(cur);
        await wait(speed(c.textContent));
      }
    }
    await wait(300);
    end();
  })();
})();

// Cursore personalizzato (solo mouse, no "riduci movimento"): anello che insegue il puntatore e puntino.
// Su link e bottoni l'anello si allarga; sui titoli diventa un disco che inverte i colori (vedi .mc in style.css).
(() => {
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const root = document.documentElement, ring = document.createElement('div'), dot = document.createElement('div');
  ring.className = 'mc'; dot.className = 'mc-dot'; ring.append(document.createElement('i'));
  document.body.append(ring, dot);
  let x = 0, y = 0, rx = 0, ry = 0, raf = 0;
  const move = (el, a, b) => { el.style.transform = `translate(${a}px,${b}px)`; };
  const loop = () => {
    rx += (x - rx) / 5; ry += (y - ry) / 5; move(ring, rx, ry);
    raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 && requestAnimationFrame(loop);
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY; move(dot, x, y);
    if (!root.classList.contains('has-mc')) { root.classList.add('has-mc'); rx = x; ry = y; }
    const t = e.target.closest ? e.target : root;
    ring.classList.toggle('is-lens', !!t.closest('h1,h2,h3'));
    ring.classList.toggle('is-link', !!t.closest('a,button,[role=button],label'));
    raf ||= requestAnimationFrame(loop);
  }, { passive: true });
  root.addEventListener('mouseleave', () => root.classList.remove('has-mc'));
})();

// Ritratto su touch: senza hover, un tocco porta la foto a colori e un secondo la riporta in b/n.
// Solo decorativo: la foto a colori è aria-hidden e la foto non diventa un controllo per la tastiera.
(() => {
  const f = document.querySelector('.pic__f');
  if (!f) return;
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  f.addEventListener('click', () => { if (!fine.matches) f.classList.toggle('is-col'); });
})();
