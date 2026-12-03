import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

gsap.registerPlugin(ScrollTrigger);

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

document.body.classList.add('loading');
$('#year').textContent = new Date().getFullYear();

/* yumuşak kaydırma */
const lenis = reducedMotion ? null : new Lenis({ lerp: 0.1 });
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  lenis.stop();
}

/* menü */
const nav = $('.nav');
const burger = $('.burger');
const menu = $('.menu');
function toggleMenu(open) {
  burger.setAttribute('aria-expanded', open);
  menu.classList.toggle('open', open);
  if (open) lenis?.stop(); else lenis?.start();
}
burger.addEventListener('click', () => toggleMenu(burger.getAttribute('aria-expanded') !== 'true'));

$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const el = $(a.getAttribute('href'));
  if (!el) return;
  e.preventDefault();
  toggleMenu(false);
  if (lenis) lenis.scrollTo(el, { duration: 1.4 });
  else el.scrollIntoView();
}));

let lastY = 0;
function onScroll() {
  const y = scrollY;
  nav.classList.toggle('solid', y > 40);
  nav.classList.toggle('hide', y > 500 && y > lastY + 2 && !menu.classList.contains('open'));
  lastY = y;
  const max = document.documentElement.scrollHeight - innerHeight;
  $('.progress i').style.transform = `scaleX(${max > 0 ? y / max : 0})`;
}
addEventListener('scroll', onScroll, { passive: true });

/* 3B sahne */
const loader = $('#loader');
const setProgress = (p) => {
  $('.loader-bar i').style.transform = `scaleX(${p})`;
  $('.loader-pct').textContent = `${Math.round(p * 100)}%`;
};

const hud = $('.hud');
const reticle = $('.reticle');
const reticleText = $('span', reticle);
const sections = $$('[data-state]');
let world = null;
let activeState = 'hero';

/* görev bölümleri: bölüm içinde kaydırdıkça sahne ilerler */
const missions = $$('[data-scrub]').map((el) => ({
  el,
  name: el.dataset.scrub,
  bar: $('.scrub i', el),
  steps: $$('.phases li', el),
}));
function updateMissions() {
  const values = {};
  missions.forEach((m) => {
    const r = m.el.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
    values[m.name] = p;
    m.bar.style.transform = `scaleX(${p})`;
    let active = 0;
    m.steps.forEach((li, i) => { if (p >= +li.dataset.at) active = i; });
    m.steps.forEach((li, i) => {
      li.classList.toggle('on', i === active);
      li.classList.toggle('done', i < active);
    });
    m.step = m.steps[active];
  });
  world.setProgress(values);
}

function updateBlend() {
  // ekran ortasına göre hangi iki bölüm arasındayız?
  const mid = innerHeight / 2;
  const centers = sections.map((s) => {
    const r = s.getBoundingClientRect();
    // uzun bölümlerde durum bir süre sabit kalsın
    return { top: r.top + Math.min(r.height, innerHeight) * 0.4, bottom: r.bottom - Math.min(r.height, innerHeight) * 0.4 };
  });
  let from = 0, to = 0, t = 0;
  for (let i = 0; i < sections.length; i++) {
    if (mid >= centers[i].top) { from = to = i; t = 0; }
    const next = centers[i + 1];
    if (next && mid > centers[i].bottom && mid < next.top) {
      from = i; to = i + 1;
      t = (mid - centers[i].bottom) / (next.top - centers[i].bottom);
      break;
    }
  }
  const smooth = t * t * (3 - 2 * t);
  world.setBlend(sections[from].dataset.state, sections[to].dataset.state, smooth);
  activeState = sections[t > 0.5 ? to : from].dataset.state;
}

async function start() {
  try {
    const { createScene } = await import('./scene.js');
    world = createScene($('#scene'), { onProgress: (p) => setProgress(p * 0.95), reducedMotion });
    // modeller takılırsa sayfa yine de açılsın
    await Promise.race([world.ready, new Promise((r) => setTimeout(r, 12000))]);
  } catch (err) {
    console.error('3B sahne başlatılamadı:', err);
    document.documentElement.classList.add('no-webgl');
    world = null;
  }
  setProgress(1);
  loader.classList.add('done');
  document.body.classList.remove('loading');
  lenis?.start();
  intro();
  ScrollTrigger.refresh();
  onScroll();
}

let last = performance.now();
const nums = { alt: $('#hud-alt'), spd: $('#hud-spd'), hdg: $('#hud-hdg') };
let hudClock = 0;
gsap.ticker.add(() => {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  lenis?.raf(now);
  if (!world) return;
  updateBlend();
  updateMissions();
  const locks = world.frame(now / 1000, dt);

  const lock = locks[activeState];
  const locked = !!lock?.on && innerWidth > 760;
  reticle.style.opacity = locked ? 1 : 0;
  if (lock) reticle.style.transform = `translate(${lock.x}px, ${lock.y}px) scale(${locked ? 1 : 1.8})`;
  const mission = missions.find((m) => m.name === activeState);
  const text = mission?.step?.dataset.lock || 'HEDEF KİLİTLENDİ';
  if (reticleText.textContent !== text) reticleText.textContent = text;
  reticle.classList.toggle('ok', !!mission?.step?.hasAttribute('data-ok'));
  reticle.style.transition = 'opacity .4s, scale .4s';

  hud.classList.toggle('off', !(activeState === 'hero' || activeState === 'savasan'));
  hudClock += dt;
  if (hudClock > 0.18) {
    hudClock = 0;
    const s = now / 1000;
    nums.alt.textContent = String(Math.round(120 + Math.sin(s * 0.5) * 6 + scrollY * 0.05)).padStart(4, '0');
    nums.spd.textContent = String(Math.round(86 + Math.sin(s * 0.9) * 4)).padStart(3, '0');
    nums.hdg.textContent = String(Math.round(41 + Math.sin(s * 0.3) * 3)).padStart(3, '0');
  }
});

/* animasyonlar */
function intro() {
  if (reducedMotion) return;
  gsap.timeline()
    .from('.hero-title span', { yPercent: 70, rotateX: -80, opacity: 0, duration: 1.1, stagger: 0.07, ease: 'expo.out' }, 0.2)
    .from('.hero .eyebrow, .hero .lead, .hero .actions', { y: 30, opacity: 0, duration: 0.9, stagger: 0.12, ease: 'power3.out' }, 0.55)
    .from('.nav, .hud, .scroll-hint', { opacity: 0, duration: 0.8, clearProps: 'opacity' }, 1);
}

if (!reducedMotion) {
  gsap.set('[data-reveal]', { opacity: 0, y: 50 });
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 90%',
    once: true,
    // menüden uzağa atlanınca geride kalanlar sırayı tıkamasın
    onEnter: (els) => {
      const passed = els.filter((el) => el.getBoundingClientRect().bottom < 0);
      const shown = els.filter((el) => !passed.includes(el));
      gsap.set(passed, { opacity: 1, y: 0 });
      gsap.to(shown, { opacity: 1, y: 0, duration: 1, stagger: 0.09, ease: 'power3.out', overwrite: true });
    },
  });
  gsap.to('.hero-copy', { yPercent: -25, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: '75% top', scrub: true } });
}

/* kart eğimi ve ışık takibi */
if (matchMedia('(hover: hover)').matches && !reducedMotion) {
  $$('[data-tilt]').forEach((el) => {
    const max = el.offsetWidth > 700 ? 2 : 7;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', `${x * 100}%`);
      el.style.setProperty('--my', `${y * 100}%`);
      gsap.to(el, { rotateY: (x - 0.5) * max, rotateX: (0.5 - y) * max, transformPerspective: 900, duration: 0.4 });
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { rotateX: 0, rotateY: 0, duration: 0.7 }));
  });
}

/* yazı makinesi */
const words = ['teknolojidir.', 'geliştiricidir.', 'sosyaldir.', 'ailedir.', 'kalitedir.', 'tanınır.'];
const typed = $('#typed');
if (!reducedMotion) {
  let w = 0, n = words[0].length, dir = -1;
  const step = () => {
    n += dir;
    typed.textContent = words[w].slice(0, n);
    let wait = dir > 0 ? 75 : 35;
    if (n === words[w].length) { dir = -1; wait = 1700; }
    else if (n === 0) { dir = 1; w = (w + 1) % words.length; wait = 250; }
    setTimeout(step, wait);
  };
  setTimeout(step, 2200);
}

/* iletişim formu: sunucu yok, e-posta uygulamasını açar */
$('#contact-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const subject = `Web sitesinden mesaj: ${f.get('name')}`;
  const body = `${f.get('message')}\n\n${f.get('name')} <${f.get('email')}>`;
  location.href = `mailto:info@ikarusarge.com.tr?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

start();
