(() => {
'use strict';
const $ = id => document.getElementById(id);
const all = (s, root = document) => [...root.querySelectorAll(s)];
const slides = all('.slide'), home = $('home'), audio = $('audio'), music = $('music');
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
let now = 0, entered = false, lastMove = 0, noAudio = false;

/* ---------- Text & reveal setup ---------- */
all('[data-split]').forEach(el => {
  let i = 0;
  const words = el.textContent.trim().split(/\s+/);
  el.setAttribute('aria-label', words.join(' '));
  el.textContent = '';
  words.forEach(word => {
    const outer = document.createElement('span'), inner = document.createElement('span');
    outer.className = 'w'; outer.setAttribute('aria-hidden', 'true');
    inner.textContent = word; inner.style.setProperty('--i', i++);
    outer.append(inner); el.append(outer, ' ');
  });
});

all('.frame img').forEach(img => {
  const clip = document.createElement('span');
  clip.className = 'clip'; img.before(clip); clip.append(img);
});
all('.letter p').forEach((p, i) => p.style.setProperty('--i', i));
all('.card').forEach(c => c.classList.add('tilt'));

// Each slide reveals its blocks as they come into view, staggered.
const observers = slides.map(slide => {
  const items = all('.wrap > :not(h2,.grid,ul,.story,#msg,.letter), .card, li, .story p', slide);
  items.forEach(el => el.classList.add('r'));
  return { items, io: new IntersectionObserver(entries => {
    entries.filter(e => e.isIntersecting).forEach((e, i) => {
      e.target.style.setProperty('--d', 250 + i * 110);
      e.target.classList.add('in');
      // drop the stagger delay afterwards so hover feels instant
      setTimeout(() => e.target.style.setProperty('--d', 0), 1800 + i * 110);
      observers[slides.indexOf(slide)].io.unobserve(e.target);
    });
  }, { root: slide, threshold: .08 }) };
});

/* ---------- Loading: tracks real assets ---------- */
(() => {
  const loader = $('loader'), arc = $('arc'), pct = $('pct');
  const images = all('img').map(img => img.complete ? Promise.resolve() :
    new Promise(res => { img.addEventListener('load', res, { once: true }); img.addEventListener('error', res, { once: true }); }));
  const tasks = [...images, document.fonts ? document.fonts.ready : Promise.resolve()];
  let done = 0, target = 0, shown = 0, finished = false;
  tasks.forEach(t => t.then(() => { target = ++done / tasks.length * 100; }));
  const finish = () => {
    if (finished) return;
    finished = true;
    pct.textContent = '100%'; arc.style.strokeDashoffset = 0;
    loader.classList.add('done');
    home.classList.add('intro');
  };
  const tick = () => {
    if (finished) return;
    shown = Math.min(target, shown + Math.max(2, (target - shown) * .2));
    pct.textContent = Math.round(shown) + '%';
    arc.style.strokeDashoffset = 100 - shown;
    shown >= 100 ? finish() : requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  setTimeout(finish, 6000); // safety net for a very slow connection
})();

/* ---------- Music ---------- */
function label() {
  const playing = !audio.paused && !noAudio;
  music.classList.toggle('playing', playing);
  music.setAttribute('aria-pressed', playing);
  $('mlabel').textContent = noAudio ? 'Press Untuk On/Off' : playing ? 'Pause music' : 'Play music';
}
const lost = () => { noAudio = true; label(); };
const play = () => { const p = audio.play(); if (p) p.catch(label); };
audio.addEventListener('error', lost);
audio.addEventListener('play', label);
audio.addEventListener('pause', label);
if (audio.error || audio.networkState === 3) lost();
music.addEventListener('click', () => audio.paused ? play() : audio.pause());

/* ---------- Slides ---------- */
function go(n) {
  n = Math.max(0, Math.min(slides.length - 1, n));
  const first = !slides[n].classList.contains('on');
  if (!first) return;
  const focused = document.activeElement;
  now = n;
  slides.forEach((s, i) => {
    const on = i === now;
    if (on) {
      s.scrollTop = 0;
      observers[i].items.forEach(el => el.classList.remove('in'));
      observers[i].items.forEach(el => { observers[i].io.unobserve(el); observers[i].io.observe(el); });
    } else observers[i].io.disconnect();
    s.classList.toggle('on', on);
    s.classList.toggle('past', i < now);
    s.inert = !on;
  });
  const two = x => String(x).padStart(2, '0');
  $('count').textContent = `${two(now + 1)} / ${two(slides.length)}`;
  $('prog').style.transform = `scaleX(${(now + 1) / slides.length})`;
  $('prev').disabled = now === 0;
  $('next').disabled = now === slides.length - 1;
  if (focused === $('next') && $('next').disabled) $('prev').focus();
  if (focused === $('prev') && $('prev').disabled) $('next').focus();
  const night = slides[now].classList.contains('final');
  document.body.classList.toggle('is-night', night);
  fx.night(night);
}
// ignore rapid repeats so a double tap or held key never skips a chapter
function step(dir) {
  const t = performance.now();
  if (!entered || t - lastMove < 480) return;
  lastMove = t;
  go(now + dir);
}

$('enter').addEventListener('click', () => {
  if (entered) return;
  entered = true;
  play(); label();
  fx.burst(innerWidth / 2, innerHeight * .7, 26);
  home.classList.add('leaving');
  home.inert = true;
  $('story').hidden = false;
  music.hidden = false;
  slides.forEach((s, i) => { s.inert = i !== 0; });
  void $('story').offsetWidth;
  go(0);
  $('next').focus({ preventScroll: true });
  setTimeout(() => { home.hidden = true; }, calm ? 0 : 950);
});
$('prev').addEventListener('click', () => step(-1));
$('next').addEventListener('click', () => step(1));
addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});

let sx = null, sy = 0, st = 0;
addEventListener('touchstart', e => {
  if (e.touches.length !== 1) { sx = null; return; }
  sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = e.timeStamp;
}, { passive: true });
addEventListener('touchcancel', () => { sx = null; }, { passive: true });
addEventListener('touchend', e => {
  if (sx === null) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && e.timeStamp - st < 800) step(-Math.sign(dx));
  sx = null;
}, { passive: true });

/* ---------- Letter ---------- */
$('open').addEventListener('click', () => {
  const env = $('open');
  if (env.classList.contains('opening')) return;
  env.classList.add('opening');
  env.setAttribute('aria-expanded', 'true');
  setTimeout(() => {
    env.hidden = true;
    $('letter').hidden = false;
    $('letter').focus({ preventScroll: true });
  }, calm ? 0 : 900);
});

/* ---------- New Year kiss ---------- */
$('kiss').addEventListener('click', () => {
  const msg = $('msg');
  msg.hidden = false;
  const r = $('kiss').getBoundingClientRect();
  fx.burst(r.left + r.width / 2, r.top, 70);
  fx.firework(innerWidth * .22, innerHeight * .28);
  fx.firework(innerWidth * .78, innerHeight * .22);
  requestAnimationFrame(() => msg.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' }));
});

/* ---------- Pointer: parallax, tilt, magnetic ---------- */
if (fine && !calm) {
  let ev = null, queued = false, tilted = null, pulled = null;
  const reset = el => {
    if (!el) return;
    el.classList.remove('live');
    ['--rx', '--ry', '--lift', 'translate'].forEach(p => el.style.removeProperty(p));
  };
  const apply = () => {
    queued = false;
    root.style.setProperty('--mx', (ev.clientX / innerWidth * 2 - 1).toFixed(3));
    root.style.setProperty('--my', (ev.clientY / innerHeight * 2 - 1).toFixed(3));
    const card = ev.target.closest?.('.tilt.in'), btn = ev.target.closest?.('.magnetic');
    if (card !== tilted) { reset(tilted); tilted = card; }
    if (btn !== pulled) { reset(pulled); pulled = btn; }
    if (card) {
      const r = card.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      const k = card.classList.contains('frame') ? 6 : 9;
      card.classList.add('live');
      card.style.setProperty('--rx', `${(.5 - y) * k}deg`);
      card.style.setProperty('--ry', `${(x - .5) * k}deg`);
      card.style.setProperty('--lift', '-6px');
      card.style.setProperty('--x', `${x * 100}%`);
      card.style.setProperty('--y', `${y * 100}%`);
    }
    if (btn) {
      const r = btn.getBoundingClientRect();
      btn.style.translate = `${(ev.clientX - r.left - r.width / 2) * .14}px ${(ev.clientY - r.top - r.height / 2) * .24}px`;
    }
  };
  addEventListener('pointermove', e => { ev = e; if (!queued) { queued = true; requestAnimationFrame(apply); } }, { passive: true });
  root.addEventListener('pointerleave', () => { reset(tilted); reset(pulled); tilted = pulled = null; });
}

/* ---------- Particles: one canvas, one loop ---------- */
var fx = (() => {
  const noop = { burst() {}, firework() {}, night() {} };
  const canvas = $('fx'), c = canvas.getContext('2d');
  if (calm || !c) return noop;
  const heart = new Path2D('M16 28C6 21 1 15.5 1 9.2 1 4.6 4.5 1 9 1c2.9 0 5.5 1.6 7 4.2C17.5 2.6 20.1 1 23 1c4.5 0 8 3.6 8 8.2C31 15.5 26 21 16 28Z');
  const rand = (a, b) => a + Math.random() * (b - a);
  let w, h, floaters = [], sparks = [], night = false, frame = 0, last = 0, nextShot = 0;

  const make = anyY => ({ x: rand(0, w), y: anyY ? rand(0, h) : h + 20, s: rand(.25, .7), v: rand(12, 30), p: rand(0, 6.3), a: rand(.14, .4), dot: Math.random() < .6 });
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * d; canvas.height = h * d;
    c.setTransform(d, 0, 0, d, 0, 0);
    floaters = Array.from({ length: w < 600 ? 16 : 34 }, () => make(true));
  };
  const draw = (x, y, s, rot, alpha, color, dot) => {
    c.globalAlpha = alpha; c.fillStyle = color;
    if (dot) { c.beginPath(); c.arc(x, y, s * 6, 0, 6.3); c.fill(); return; }
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.translate(-16, -15); c.fill(heart); c.restore();
  };
  const firework = (x, y) => {
    const color = ['#F6D58E', '#F6CBD6', '#DCD3F4'][Math.floor(rand(0, 3))];
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * 6.283, v = rand(60, 190);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 55, life: 1, fade: rand(.55, .8), s: rand(.3, .5), color, dot: true });
    }
  };
  const burst = (x, y, n) => {
    for (let i = 0; i < n; i++) {
      sparks.push({ x, y, vx: rand(-260, 260), vy: rand(-560, -140), g: 420, life: 1, fade: rand(.35, .6), s: rand(.35, 1), r: rand(-.6, .6),
        color: ['#E9728F', '#F6CBD6', '#F6D58E', '#9B4565'][i % 4], dot: false });
    }
  };
  const loop = t => {
    const dt = Math.min(.05, (t - last) / 1000 || 0);
    last = t;
    c.clearRect(0, 0, w, h);
    for (const f of floaters) {
      f.y -= f.v * dt; f.p += dt * .8;
      if (f.y < -20) Object.assign(f, make(false));
      draw(f.x + Math.sin(f.p) * 22, f.y, f.s, Math.sin(f.p * .7) * .35, f.a, night ? '#F6D58E' : '#C9788E', f.dot);
    }
    if (night && t > nextShot) { firework(rand(w * .08, w * .92), rand(h * .08, h * .4)); nextShot = t + rand(1300, 2600); }
    sparks = sparks.filter(p => (p.life -= p.fade * dt) > 0);
    for (const p of sparks) {
      p.vy += p.g * dt; p.vx *= 1 - dt * .9;
      p.x += p.vx * dt; p.y += p.vy * dt;
      draw(p.x, p.y, p.s, p.r || 0, p.life, p.color, p.dot);
    }
    frame = requestAnimationFrame(loop);
  };
  const run = () => { cancelAnimationFrame(frame); if (!document.hidden) { last = performance.now(); frame = requestAnimationFrame(loop); } };
  size(); run();
  let resizeTimer;
  addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(size, 150); });
  document.addEventListener('visibilitychange', run);
  return { burst, firework, night(on) { night = on; if (on) nextShot = performance.now() + 700; } };
})();
})();
