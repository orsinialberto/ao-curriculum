// Bug Invaders: easter egg del Macintosh della hero, caricato da main.js solo al primo clic sul Mac.
// Grafica dal pacchetto "Bug Invaders" (atlas /img/bug-invaders.webp, sprite da 64 px): una formazione di bug scende
// a zig-zag e spara; la navicella in basso li schiaccia. Tank da due colpi, glitch dalla seconda ondata,
// potenziamenti (scudo, sparo rapido, vita) e ogni tre ondate il boss Kernel. Menu in HTML con i font del sito.
// Campo 640×480 (4:3) in una finestra. Sui telefoni niente finestra: il gioco occupa tutto lo schermo e il campo ne prende le
// proporzioni (lato corto 480, lato lungo in proporzione; colonne di bug secondo la larghezza). Le misure si ricalcolano
// a ogni nuova partita e quando lo schermo ruota fuori dalla partita (fit).
const TOP = 66, SZ = 44, GAP = 58;
let W = 640, H = 480, FLOOR = H - 46, COLS = 8, FULL = false;
const C = { ink: '#181819', red: '#ff3439', bg: '#ebedef', paper: '#f7f7f5', slate: '#77808e', dot: '#cfd3d9' };
const EN = document.documentElement.lang === 'en';
const T = EN
  ? { close: 'Close', area: 'Bug Invaders game area', keys: '← → move · space fires · P pause · Esc quit', touch: 'Drag to move, it fires by itself', tag: 'Debug the system.', start: 'Start game', score: 'Score', level: 'Level', lives: 'Lives', best: 'Best', fatal: 'Fatal error', final: 'Final score', record: 'New record!', retry: 'Retry', exit: 'Exit', paused: 'Paused', resume: 'Resume', clear: 'build ok', boss: 'kernel panic', sr: (s, b) => `Game over. Score ${s}, best ${b}.` }
  : { close: 'Chiudi', area: 'Area di gioco di Bug Invaders', keys: '← → muovi · spazio spara · P pausa · Esc esci', touch: 'Trascina per muoverti, spara da solo', tag: 'Debugga il sistema.', start: 'Inizia', score: 'Punti', level: 'Livello', lives: 'Vite', best: 'Record', fatal: 'Fatal error', final: 'Punteggio finale', record: 'Nuovo record!', retry: 'Riprova', exit: 'Esci', paused: 'Pausa', resume: 'Riprendi', clear: 'build ok', boss: 'kernel panic', sr: (s, b) => `Partita finita. Punti ${s}, record ${b}.` };

// Fotogrammi nell'atlas [x, y] (64×64, il boss 128×128)
const F = {
  player: [0, 0], thrust: [64, 0], shot: [0, 64], drop: [64, 64], heart: [320, 64], boss: [640, 0],
  shield: [128, 64], rapid: [192, 64], life: [256, 64],
  beetle: [[128, 0], [192, 0]], mosquito: [[256, 0], [320, 0]], tank: [[384, 0], [448, 0]], glitch: [[512, 0], [576, 0]],
  squash: [[384, 64], [448, 64], [512, 64], [576, 64], [0, 128]],
};
const KINDS = { tank: { p: 30, hp: 2 }, beetle: { p: 20, hp: 1 }, mosquito: { p: 10, hp: 1 }, glitch: { p: 40, hp: 1 } };
const ROWS = ['tank', 'beetle', 'beetle', 'mosquito', 'mosquito'];
const POWERS = ['shield', 'rapid', 'life'];

const INK = C.ink;
const CSS = `
.bugs{margin:auto;padding:0;border:3px solid var(--ink);background:var(--chip);color:var(--ink);box-shadow:var(--shadow);width:min(46rem,calc(100vw - 2rem));max-width:none;max-height:none;overflow:visible}
.bugs::backdrop{background:color-mix(in srgb,var(--ink) 60%,transparent)}
.bugs__bar{height:34px;display:flex;align-items:center;justify-content:center;position:relative;border-bottom:3px solid ${INK};background:${C.paper} repeating-linear-gradient(to bottom,transparent 0 5px,${INK} 5px 7px) 0 7px/100% 20px no-repeat;color:${INK}}
.bugs__bar b{background:${C.paper};padding:0 12px;font:700 .8125rem var(--font-mono)}
.bugs__bar i{position:absolute;left:12px;top:6px;width:20px;height:20px;border:2px solid ${INK};background:${C.paper}}
.bugs__x{position:absolute;left:12px;top:6px;width:20px;height:20px;padding:0;border:2px solid ${INK};background:${C.paper};cursor:pointer}
.bugs__x::after{content:"";position:absolute;inset:-12px}
.bugs__x:hover{background:${INK}}
.bugs__x:focus-visible{outline:3px solid var(--acc-t);outline-offset:2px}
.bugs__stage{position:relative;width:min(calc(100% - 24px),calc((100svh - 150px) * var(--r)));margin:12px auto;container-type:inline-size}
.bugs canvas{display:block;width:100%;height:auto;aspect-ratio:var(--r);border:3px solid ${INK};background:${C.bg};touch-action:none;outline:none}
.bugs__ov{position:absolute;inset:3px;display:grid;place-items:center;background:rgb(235 237 239 / .6)}
.bugs__ov[hidden]{display:none}
.bugs__win{width:min(80%,34rem);background:${C.paper};border:3px solid ${INK};box-shadow:6px 6px 0 ${INK};color:${INK};text-align:center}
.bugs__body{padding:4cqw 4cqw 3.5cqw}
.bugs__head{display:flex;align-items:center;justify-content:center;gap:2cqw}
.bugs__h{font:800 10cqw/.84 var(--font-display);letter-spacing:-.04em;margin:0;text-transform:uppercase}
.bugs__h span{display:block;color:${C.red};text-shadow:.6cqw .6cqw 0 ${INK}}
.bugs__h--one{color:${C.red};text-shadow:.6cqw .6cqw 0 ${INK};font-size:9cqw}
.bugs__spr{width:11cqw;flex:none;aspect-ratio:1;background:url(/img/bug-invaders.webp) no-repeat;background-size:1200% 300%}
.bugs__k{font:700 max(.6875rem,2.3cqw) var(--font-mono);text-transform:uppercase;letter-spacing:.04em;margin:2.5cqw 0}
.bugs__k--soft{color:${C.slate};font-weight:400;margin:1.5cqw 0}
.bugs__field{display:block;width:45%;margin:0 auto 3cqw;padding:1cqw;border:2px solid ${INK};background:${C.bg};font:700 max(.875rem,3.4cqw) var(--font-mono)}
.bugs__btns{display:flex;flex-wrap:wrap;gap:2.5cqw;justify-content:center}
.bugs__b{min-height:44px;padding:1.4cqw 4cqw;font:700 max(.75rem,2.3cqw) var(--font-mono);text-transform:uppercase;color:${INK};background:${C.paper};border:3px solid ${INK};box-shadow:4px 4px 0 ${INK};cursor:pointer;transition:transform 120ms,box-shadow 120ms}
.bugs__b--r{background:${C.red}}
@media (hover:hover){.bugs__b:hover{transform:translate(2px,2px);box-shadow:2px 2px 0 ${INK}}}
.bugs__b:focus-visible{outline:3px solid ${INK};outline-offset:3px}
.bugs__hint{font:400 max(.6875rem,1.9cqw) var(--font-mono);color:${C.slate};text-transform:uppercase;margin:3cqw 0 0}
.bugs__help{margin:0 12px 12px;font:400 .75rem/1.4 var(--font-mono);text-transform:uppercase;letter-spacing:.05em;text-align:center}
/* Telefono: niente finestra, il campo occupa tutto lo schermo; resta solo il pulsante di chiusura, in alto a destra */
.bugs--full{width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;box-shadow:none;background:${C.bg}}
.bugs--full>.bugs__bar{position:absolute;top:0;right:0;z-index:2;height:auto;border:0;background:none}
.bugs--full>.bugs__bar b,.bugs--full .bugs__help{display:none}
.bugs--full .bugs__x{position:fixed;left:auto;top:12px;right:12px;width:32px;height:32px;display:grid;place-items:center;box-shadow:3px 3px 0 ${INK}}
.bugs--full .bugs__x::before{content:"×";font:700 22px/1 var(--font-mono);color:${INK}}
.bugs--full .bugs__x:hover::before{color:${C.paper}}
.bugs--full .bugs__stage{position:fixed;inset:0;width:auto;margin:0;display:grid;place-items:center}
.bugs--full canvas{width:min(100vw,calc(100dvh * var(--r)));border:0}
.bugs--full .bugs__ov{inset:0}
.bugs__sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`;

let dlg, cv, ctx, ov, sr, img, raf = 0, last = 0, st = { mode: 'start' }, keys = {}, drag = null, dragDx = 0, best = 0;
// Trascinamento relativo: drag è l'ultima x del dito (in unità del campo) o null; dragDx lo spostamento non ancora applicato
try { best = +localStorage.getItem('ao-bugs-best') || 0; } catch { /* memoria non disponibile */ }

const spr = (k) => { const [x, y] = Array.isArray(F[k][0]) ? F[k][0] : F[k]; return `style="background-position:${(x / 64 / 11) * 100}% ${(y / 64 / 2) * 100}%"`; };
const bar = (t) => `<div class="bugs__bar"><i></i><b>${t}</b></div>`;

function build() {
  const s = document.createElement('style'); s.textContent = CSS; document.head.append(s);
  FULL = matchMedia('(pointer:coarse) and ((max-width:600px) or (max-height:500px))').matches; // telefono
  dlg = document.createElement('dialog');
  dlg.className = FULL ? 'bugs bugs--full' : 'bugs';
  dlg.style.setProperty('--r', `${W} / ${H}`);
  dlg.setAttribute('aria-labelledby', 'bugs-t');
  const touch = matchMedia('(pointer: coarse)').matches;
  dlg.innerHTML = `<div class="bugs__bar"><button type="button" class="bugs__x" aria-label="${T.close}"></button><b id="bugs-t">bug_invaders.exe</b></div>
<div class="bugs__stage"><canvas tabindex="0" role="img" aria-label="${T.area}"></canvas><div class="bugs__ov"></div></div>
<p class="bugs__help">${touch ? T.touch : T.keys}</p><p class="bugs__sr" aria-live="polite"></p>`;
  document.body.append(dlg);
  cv = dlg.querySelector('canvas'); ov = dlg.querySelector('.bugs__ov'); sr = dlg.querySelector('.bugs__sr');
  ctx = cv.getContext('2d');
  fit();
  img = new Image(); img.src = '/img/bug-invaders.webp';
  dlg.querySelector('.bugs__x').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) return dlg.close(); // clic sullo sfondo
    const b = e.target.closest('[data-do]');
    if (!b) return;
    if (b.dataset.do === 'exit') dlg.close();
    else if (b.dataset.do === 'resume') play();
    else newGame();
  });
  dlg.addEventListener('close', () => { cancelAnimationFrame(raf); raf = 0; keys = {}; drag = null; dragDx = 0; if (st.mode === 'play') pause(); });
  dlg.addEventListener('keydown', onKey);
  dlg.addEventListener('keyup', (e) => { keys[e.key] = false; });
  const x = (e) => { const r = cv.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * W; };
  // la navicella si sposta di quanto si sposta il dito, ovunque lo si appoggi (il dito non la copre)
  cv.addEventListener('pointerdown', (e) => { if (st.mode !== 'play') return; cv.setPointerCapture(e.pointerId); drag = x(e); dragDx = 0; });
  cv.addEventListener('pointermove', (e) => { if (drag === null) return; const nx = x(e); dragDx += nx - drag; drag = nx; });
  const up = () => { drag = null; dragDx = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  document.addEventListener('visibilitychange', () => { if (document.hidden && st.mode === 'play') pause(); });
  // telefono ruotato fuori dalla partita: il campo prende le nuove proporzioni (in partita resta com'è, adattato allo schermo)
  addEventListener('resize', () => { if (FULL && dlg.open && st.mode !== 'play' && st.mode !== 'pause') fit(); });
}

// Misure del campo e del canvas. Sul telefono il campo ha le proporzioni dello schermo: lato corto 480, lato lungo in
// proporzione; le colonne di bug crescono con la larghezza (6 in verticale, fino a 10 in orizzontale).
function fit() {
  if (FULL) {
    const vw = innerWidth, vh = innerHeight;
    if (vh >= vw) { W = 480; H = Math.round(480 * vh / vw); } else { H = 480; W = Math.round(480 * vw / vh); }
    FLOOR = H - 46;
    COLS = W <= 560 ? 6 : Math.min(10, Math.floor((W - 200) / GAP) + 1);
    dlg.style.setProperty('--r', `${W} / ${H}`);
  }
  const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingQuality = 'high';
}

// Menu sopra il campo di gioco: inizio, pausa, game over (bottoni veri, raggiungibili da tastiera)
function menu(mode) {
  if (mode === 'play') { ov.hidden = true; cv.focus(); return; }
  ov.hidden = false;
  if (mode === 'start') {
    ov.innerHTML = `<div class="bugs__win">${bar('bug_invaders.exe')}<div class="bugs__body">
<div class="bugs__head"><span class="bugs__spr" ${spr('player')}></span><p class="bugs__h">Bug <span>Invaders</span></p><span class="bugs__spr" ${spr('beetle')}></span></div>
<p class="bugs__k">${T.tag}</p><div class="bugs__btns"><button type="button" class="bugs__b bugs__b--r" data-do="start">${T.start}</button></div>
${FULL ? `<p class="bugs__hint">${T.touch}</p>` : ''}
${best ? `<p class="bugs__hint">${T.best} ${String(best).padStart(6, '0')}</p>` : ''}</div></div>`;
  } else if (mode === 'pause') {
    ov.innerHTML = `<div class="bugs__win">${bar('paused')}<div class="bugs__body"><p class="bugs__h bugs__h--one">${T.paused}</p>
<p class="bugs__k bugs__k--soft">${T.score} ${st.score}</p><div class="bugs__btns"><button type="button" class="bugs__b bugs__b--r" data-do="resume">${T.resume}</button><button type="button" class="bugs__b" data-do="exit">${T.exit}</button></div></div></div>`;
  } else {
    ov.innerHTML = `<div class="bugs__win">${bar('runtime_exception')}<div class="bugs__body"><p class="bugs__k bugs__k--soft">${T.fatal}</p>
<p class="bugs__h bugs__h--one">Game over</p><p class="bugs__k">${T.final}</p><output class="bugs__field">${String(st.score).padStart(6, '0')}</output>
${st.record ? `<p class="bugs__k" style="color:${C.red}">${T.record}</p>` : ''}<div class="bugs__btns"><button type="button" class="bugs__b bugs__b--r" data-do="start">${T.retry}</button><button type="button" class="bugs__b" data-do="exit">${T.exit}</button></div></div></div>`;
  }
  ov.querySelector('[data-do]').focus();
}

function onKey(e) {
  const k = e.key;
  if (k === 'p' || k === 'P') { if (st.mode === 'play') pause(); else if (st.mode === 'pause') play(); return; }
  if (st.mode !== 'play') return; // nei menu tasti e bottoni funzionano normalmente
  if ([' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'a', 'd', 'w'].includes(k)) e.preventDefault();
  keys[k] = true;
}

function play() { st.mode = 'play'; menu('play'); }
function pause() { st.mode = 'pause'; keys = {}; drag = null; dragDx = 0; menu('pause'); }

function newGame() {
  fit(); // il telefono può essere stato ruotato dall'ultima partita
  st = { mode: 'play', score: 0, lives: 3, wave: 1, shield: false, rapid: 0 };
  wave();
  menu('play');
}

function wave() {
  Object.assign(st, { px: W / 2, shots: [], drops: [], pops: [], powers: [], hurt: 0, cool: 0, dir: 1, tick: 0, fireT: 1.6, msg: 0, boss: null, bugs: [] });
  if (st.wave % 3 === 0) {
    const hp = 24 + (st.wave / 3 - 1) * 10;
    st.boss = { x: W / 2, y: TOP + 74, v: 95, hp, max: hp, flash: 0, fireT: 1.4 };
    return;
  }
  const top = TOP + 34 + Math.min(st.wave - 1, 5) * 8;
  const x0 = W / 2 - ((COLS - 1) * GAP) / 2;
  ROWS.forEach((k, r) => {
    for (let c = 0; c < COLS; c++) {
      const kind = st.wave > 1 && Math.random() < 0.08 + st.wave * 0.02 ? 'glitch' : k;
      st.bugs.push({ x: x0 + c * GAP, y: top + r * 44, k: kind, hp: KINDS[kind].hp, flash: 0 });
    }
  });
}

function hitPlayer() {
  if (st.hurt > 0) return;
  if (st.shield) { st.shield = false; st.hurt = 0.8; return; }
  st.lives--; st.hurt = 1.4;
  if (!st.lives) over();
}

function update(dt, now) {
  const s = st;
  if (s.msg > 0) { s.msg -= dt; if (s.msg <= 0) { s.wave++; wave(); } return; }
  // Navicella: frecce/AD o trascinamento; sparo con spazio/freccia su, automatico al tocco
  const left = keys.ArrowLeft || keys.a, right = keys.ArrowRight || keys.d;
  const before = s.px;
  if (drag !== null) { s.px += dragDx; dragDx = 0; } // trascinamento: segue il dito senza limite di velocità
  else s.px += ((right ? 1 : 0) - (left ? 1 : 0)) * 280 * dt;
  s.px = Math.max(30, Math.min(W - 30, s.px));
  s.moving = Math.abs(s.px - before) > 0.2;
  s.cool -= dt; s.hurt -= dt; s.rapid -= dt;
  const max = s.rapid > 0 ? 4 : 2;
  if ((keys[' '] || keys.ArrowUp || keys.w || drag !== null) && s.cool <= 0 && s.shots.length < max) {
    s.shots.push({ x: s.px, y: FLOOR - 26 }); s.cool = s.rapid > 0 ? 0.13 : 0.3;
  }
  s.shots.forEach((b) => { b.y -= 470 * dt; });
  s.shots = s.shots.filter((b) => b.y > TOP - 10);

  // Formazione a scatti: più veloce con meno bug e a ogni ondata
  const alive = s.bugs.length;
  s.tick -= dt;
  if (alive && s.tick <= 0) {
    s.tick = Math.max(0.05, 0.6 * (alive / (COLS * ROWS.length))) / (1 + (s.wave - 1) * 0.16);
    const edge = s.bugs.some((b) => (s.dir > 0 ? b.x > W - 36 : b.x < 36));
    if (edge) { s.dir *= -1; s.bugs.forEach((b) => { b.y += 16; }); } else s.bugs.forEach((b) => { b.x += 10 * s.dir; });
  }
  // Proiettili nemici dal bug più in basso di una colonna a caso (i glitch sparano più spesso)
  s.fireT -= dt;
  if (s.fireT <= 0 && alive) {
    s.fireT = (0.55 + Math.random() * 0.85) / (1 + (s.wave - 1) * 0.22);
    const glitches = s.bugs.filter((b) => b.k === 'glitch');
    const pool = glitches.length && Math.random() < 0.5 ? glitches : s.bugs;
    const b = pool[Math.floor(Math.random() * pool.length)];
    const low = s.bugs.filter((o) => Math.abs(o.x - b.x) < 5).reduce((a, o) => (o.y > a.y ? o : a), b);
    s.drops.push({ x: low.x, y: low.y + 18, vx: 0 });
  }
  // Boss Kernel: avanti e indietro, raffiche a ventaglio
  const k = s.boss;
  if (k) {
    k.x += k.v * dt;
    if (k.x < 90 || k.x > W - 90) { k.v *= -1; k.x = Math.max(90, Math.min(W - 90, k.x)); }
    k.y = TOP + 74 + Math.sin(now / 700) * 10;
    k.flash -= dt; k.fireT -= dt;
    if (k.fireT <= 0) {
      k.fireT = Math.max(0.6, 1.3 - (k.max - k.hp) * 0.02);
      [-70, 0, 70].forEach((vx) => s.drops.push({ x: k.x, y: k.y + 50, vx }));
    }
  }
  s.drops.forEach((d) => { d.y += (150 + s.wave * 12) * dt; d.x += d.vx * dt; });
  s.drops = s.drops.filter((d) => d.y < H && d.x > 0 && d.x < W);
  s.powers.forEach((p) => { p.y += 110 * dt; });
  s.powers = s.powers.filter((p) => p.y < H);
  s.bugs.forEach((b) => { b.flash -= dt; });

  // Colpi a segno
  for (const sh of s.shots) {
    const b = s.bugs.find((o) => Math.abs(o.x - sh.x) < 22 && Math.abs(o.y - sh.y) < 22);
    if (b) {
      sh.y = -99;
      if (--b.hp > 0) { b.flash = 0.12; continue; }
      s.bugs.splice(s.bugs.indexOf(b), 1);
      s.score += KINDS[b.k].p;
      s.pops.push({ x: b.x, y: b.y, t: now, size: SZ });
      if (Math.random() < 0.07) s.powers.push({ x: b.x, y: b.y, k: POWERS[Math.floor(Math.random() * 3)] });
    } else if (k && s.boss && Math.abs(k.x - sh.x) < 50 && Math.abs(k.y - sh.y) < 52) {
      sh.y = -99; k.hp--; k.flash = 0.08;
      if (k.hp <= 0) {
        s.score += 500; s.pops.push({ x: k.x, y: k.y, t: now, size: 110 });
        s.powers.push({ x: k.x, y: k.y, k: 'life' });
        s.boss = null;
      }
    }
  }
  s.pops = s.pops.filter((p) => now - p.t < 5 * 55);
  // Potenziamenti raccolti
  s.powers = s.powers.filter((p) => {
    if (Math.abs(p.x - s.px) > 30 || Math.abs(p.y - FLOOR) > 28) return true;
    if (p.k === 'shield') s.shield = true;
    else if (p.k === 'rapid') s.rapid = 8;
    else s.lives = Math.min(5, s.lives + 1);
    return false;
  });
  for (const d of s.drops) {
    if (Math.abs(d.x - s.px) < 20 && Math.abs(d.y - FLOOR) < 20) { d.y = H + 9; hitPlayer(); if (s.mode !== 'play') return; }
  }
  if (s.bugs.some((b) => b.y > FLOOR - 40)) return over();
  if (!s.bugs.length && !s.boss) { s.msg = 1.8; s.shots = []; s.drops = []; }
}

function over() {
  st.mode = 'over';
  st.record = st.score > best;
  if (st.record) { best = st.score; try { localStorage.setItem('ao-bugs-best', best); } catch { /* memoria non disponibile */ } }
  sr.textContent = T.sr(st.score, best);
  menu('over');
}

const sprite = (f, x, y, size, src = 64) => { if (img.complete && img.naturalWidth) ctx.drawImage(img, f[0], f[1], src, src, x - size / 2, y - size / 2, size, size); };
const text = (t, x, y, size, color, weight = 700, align = 'left') => { ctx.font = `${weight} ${size}px "IBM Plex Mono", monospace`; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(t, x, y); };

// Sfondo: carta con puntini e tracce di circuito ai lati, che scorrono piano verso il basso
function backdrop(now) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const off = (now / 60) % 24;
  ctx.fillStyle = C.dot;
  for (let y = -24 + off; y < H; y += 24) for (let x = 12; x < W; x += 24) ctx.fillRect(x, y, 1.5, 1.5);
  ctx.strokeStyle = C.dot; ctx.lineWidth = 1.5;
  const toff = (now / 60) % 160;
  for (let y = -160 + toff; y < H; y += 160) {
    ctx.beginPath(); ctx.moveTo(14, y); ctx.lineTo(14, y + 22); ctx.lineTo(40, y + 22); ctx.lineTo(40, y + 46); ctx.lineTo(54, y + 46); ctx.stroke();
    ctx.beginPath(); ctx.arc(57, y + 46, 3, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - 14, y + 80); ctx.lineTo(W - 14, y + 102); ctx.lineTo(W - 40, y + 102); ctx.lineTo(W - 40, y + 126); ctx.lineTo(W - 54, y + 126); ctx.stroke();
    ctx.beginPath(); ctx.arc(W - 57, y + 126, 3, 0, 7); ctx.stroke();
  }
}

// Riquadri in alto: punti, livello, vite, record (come i frame UI del pacchetto)
function hud() {
  const s = st, boxes = [[T.score, String(s.score).padStart(6, '0')], [T.level, String(s.wave).padStart(2, '0')], [T.lives, null], [T.best, String(Math.max(best, s.score)).padStart(6, '0')]];
  // 4 riquadri larghi al massimo 142; sul telefono lasciano spazio a destra per il pulsante di chiusura
  const w = Math.min(142, (W - 28 - (FULL ? 56 : 0) - 3 * 12) / 4), h = 44, y = 10;
  boxes.forEach(([label, value], i) => {
    const x = 14 + i * (w + 12);
    ctx.fillStyle = INK; ctx.fillRect(x + 3, y + 3, w, h);
    ctx.fillStyle = C.paper; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    text(`${label.toUpperCase()} //`, x + 9, y + 15, 9, C.slate);
    ctx.fillStyle = C.dot; ctx.fillRect(x + 9, y + 19, w - 18, 1);
    if (value !== null) text(value, x + 9, y + 36, 15, INK);
    else for (let l = 0; l < s.lives; l++) sprite(F.heart, x + 18 + l * Math.min(22, (w - 30) / 4), y + 31, 20); // fino a 5 vite nel riquadro
  });
}

function draw(now) {
  const s = st;
  backdrop(now);
  if (s.mode === 'start') return;
  hud();
  ctx.fillStyle = C.slate; ctx.fillRect(14, FLOOR + 30, W - 28, 1);
  const fr = Math.floor(now / 160) % 2;
  s.bugs.forEach((b) => { if (b.flash > 0) ctx.globalAlpha = 0.4; sprite(F[b.k][b.k === 'glitch' && Math.random() < 0.06 ? 1 - fr : fr], b.x, b.y, SZ); ctx.globalAlpha = 1; });
  if (s.boss) {
    const k = s.boss;
    if (k.flash > 0) ctx.globalAlpha = 0.45;
    sprite(F.boss, k.x, k.y, 110, 128); ctx.globalAlpha = 1;
    ctx.fillStyle = INK; ctx.fillRect(k.x - 52, k.y - 70, 104, 9);
    ctx.fillStyle = C.red; ctx.fillRect(k.x - 50, k.y - 68, 100 * (k.hp / k.max), 5);
  }
  s.shots.forEach((b) => sprite(F.shot, b.x, b.y, 40));
  s.drops.forEach((d) => sprite(F.drop, d.x, d.y, 34));
  s.powers.forEach((p) => sprite(F[p.k], p.x, p.y, 34));
  s.pops.forEach((p) => sprite(F.squash[Math.min(4, Math.floor((now - p.t) / 55))], p.x, p.y, p.size));
  // Navicella: fiamma che pulsa quando si muove, lampeggia se colpita, anello se ha lo scudo
  if (!(s.hurt > 0 && Math.floor(now / 90) % 2)) {
    sprite(s.moving && Math.floor(now / 90) % 2 ? F.thrust : F.player, s.px, FLOOR, 52);
    if (s.shield) { ctx.strokeStyle = C.red; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(s.px, FLOOR, 32, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  }
  if (s.rapid > 0) text('RAPID', W - 16, FLOOR + 22, 10, C.red, 700, 'right');
  if (s.msg > 0) {
    const next = (s.wave + 1) % 3 === 0;
    text(`[ok] ${T.clear}`, W / 2, H / 2 - 6, 22, INK, 700, 'center');
    text(next ? `>> ${T.boss}` : `${T.level} ${String(s.wave + 1).padStart(2, '0')}`, W / 2, H / 2 + 20, 13, next ? C.red : C.slate, 700, 'center');
  }
}

function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (st.mode === 'play') update(dt, now);
  draw(now);
  raf = requestAnimationFrame(loop);
}

export async function open() {
  if (!dlg) build();
  if (dlg.open) return dlg;
  if (FULL && st.mode !== 'play' && st.mode !== 'pause') fit(); // ruotato a gioco chiuso
  dlg.showModal();
  if (st.mode === 'play') st.mode = 'pause';
  menu(st.mode);
  await document.fonts.load('700 18px "IBM Plex Mono"').catch(() => {});
  last = performance.now();
  if (!raf) raf = requestAnimationFrame(loop);
  return dlg;
}
