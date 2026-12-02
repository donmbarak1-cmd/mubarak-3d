/**
 * MUBARAK — site bootstrap.
 * Loader, header, mobile menu, scroll reveals, active nav, hero spotlight.
 */
import { createScene } from './scene.js';

/* ---------------- 3D world ---------------- */
const canvas = document.getElementById('webgl');
const app = createScene(canvas, { onReady: () => markSceneReady() });
window.__mubarak = app; // runtime handle (harmless; used for QA measurements)

/* ---------------- loader ---------------- */
const bootAt = performance.now();
let sceneReady = false;
let pageLoaded = document.readyState === 'complete';

function tryFinishLoader() {
  if (!sceneReady || !pageLoaded) return;
  const wait = Math.max(0, 900 - (performance.now() - bootAt));
  setTimeout(() => document.body.classList.add('loaded'), wait);
}
function markSceneReady() {
  sceneReady = true;
  tryFinishLoader();
}
window.addEventListener('load', () => {
  pageLoaded = true;
  tryFinishLoader();
});
// safety net — never trap the user behind the loader
setTimeout(() => {
  sceneReady = true;
  pageLoaded = true;
  tryFinishLoader();
}, 3500);

/* ---------------- header state ---------------- */
const header = document.getElementById('header');
let headerTicking = false;
function updateHeader() {
  header.classList.toggle('scrolled', window.scrollY > 24);
  headerTicking = false;
}
window.addEventListener('scroll', () => {
  if (!headerTicking) {
    headerTicking = true;
    requestAnimationFrame(updateHeader);
  }
}, { passive: true });
updateHeader();

/* ---------------- mobile menu ---------------- */
const burger = document.getElementById('burger');
const menu = document.getElementById('mobile-menu');

function setMenu(open) {
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  menu.classList.toggle('open', open);
  menu.setAttribute('aria-hidden', String(!open));
  document.body.classList.toggle('menu-open', open);
}
burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') setMenu(false);
});

/* ---------------- scroll reveals ---------------- */
const revealEls = document.querySelectorAll('.reveal');
const revealIO = new IntersectionObserver((entries) => {
  for (const en of entries) {
    if (en.isIntersecting) {
      en.target.classList.add('is-visible');
      revealIO.unobserve(en.target);
    }
  }
}, { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
revealEls.forEach((el) => revealIO.observe(el));

/* Safety net: also reveal by direct geometry on scroll — guarantees the effect
   in environments where IntersectionObserver misbehaves (e.g. embedded frames). */
let revealTick = false;
function revealFallback() {
  revealTick = false;
  const vh = window.innerHeight;
  document.querySelectorAll('.reveal:not(.is-visible)').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < vh * 0.92 && r.bottom > 0) el.classList.add('is-visible');
  });
}
window.addEventListener('scroll', () => {
  if (!revealTick) {
    revealTick = true;
    requestAnimationFrame(revealFallback);
  }
}, { passive: true });
window.addEventListener('resize', revealFallback);
revealFallback();

/* ---------------- active nav link ---------------- */
const navLinks = [...document.querySelectorAll('.nav-link')];
const sections = [...document.querySelectorAll('main section[id]')];
const navIO = new IntersectionObserver((entries) => {
  for (const en of entries) {
    if (!en.isIntersecting) continue;
    navLinks.forEach((l) => {
      l.classList.toggle('is-active', l.getAttribute('href') === `#${en.target.id}`);
    });
  }
}, { rootMargin: '-42% 0px -52% 0px' });
sections.forEach((s) => navIO.observe(s));

/* ---------------- hero spotlight follows pointer ---------------- */
const hero = document.querySelector('.hero');
let spotTicking = false;
let spotX = 62, spotY = 42;
hero.addEventListener('pointermove', (e) => {
  const r = hero.getBoundingClientRect();
  spotX = ((e.clientX - r.left) / r.width) * 100;
  spotY = ((e.clientY - r.top) / r.height) * 100;
  if (!spotTicking) {
    spotTicking = true;
    requestAnimationFrame(() => {
      hero.style.setProperty('--mx', `${spotX.toFixed(1)}%`);
      hero.style.setProperty('--my', `${spotY.toFixed(1)}%`);
      spotTicking = false;
    });
  }
}, { passive: true });

/* ---------------- back to top ---------------- */
document.getElementById('toTop').addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});

/* ---------------- footer year ---------------- */
document.getElementById('year').textContent = String(new Date().getFullYear());
