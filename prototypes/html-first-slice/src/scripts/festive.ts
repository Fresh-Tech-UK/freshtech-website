// Seasonal decorations, loaded on demand by enhance.ts only while
// isFestiveSeason() is true. Every node added here is decorative
// (aria-hidden, no pointer events) except the pause button and the footer
// greeting. The styles ship
// inside this chunk rather than in the page HTML, so the rest of the year no
// page carries them. A failure anywhere leaves the page exactly as delivered.
import css from '../styles/festive.css?inline';

const STORAGE_KEY = 'ft-festive-motion';
const PAUSE_LABEL = 'Pause the snow and lights';
const PLAY_LABEL = 'Play the snow and lights';
const GREETING = 'Merry Christmas and a happy New Year from all of us at Fresh Tech.';

/** The visitor's own pause choice, kept for this browser tab only. */
function readPaused(): boolean {
  try { return window.sessionStorage.getItem(STORAGE_KEY) === 'off'; } catch { return false; }
}
function writePaused(paused: boolean): void {
  try {
    if (paused) window.sessionStorage.setItem(STORAGE_KEY, 'off');
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch { /* Storage blocked: the choice still holds for this page. */ }
}

function buildSnow(doc: Document): HTMLElement {
  const snow = doc.createElement('div');
  snow.className = 'festive-snow';
  snow.setAttribute('aria-hidden', 'true');
  const count = Math.max(10, Math.min(34, Math.round(window.innerWidth / 40)));
  for (let index = 0; index < count; index++) {
    const flake = doc.createElement('i');
    const crystal = index % 3 === 0;
    if (crystal) flake.className = 'festive-crystal';
    const size = crystal ? 14 + Math.random() * 10 : 5 + Math.random() * 5;
    const duration = 9 + Math.random() * 9;
    flake.style.setProperty('--x', `${(Math.random() * 100).toFixed(2)}%`);
    flake.style.setProperty('--s', `${size.toFixed(1)}px`);
    flake.style.setProperty('--d', `${duration.toFixed(2)}s`);
    // A negative delay starts each flake part-way down, so the sky is full at once.
    flake.style.setProperty('--w', `${(-Math.random() * duration).toFixed(2)}s`);
    flake.style.setProperty('--dx', `${(Math.random() * 120 - 60).toFixed(0)}px`);
    flake.style.setProperty('--r', `${crystal ? (Math.random() * 360 - 180).toFixed(0) : 0}deg`);
    snow.append(flake);
  }
  return snow;
}

export function initFestive(doc: Document = document): void {
  const root = doc.documentElement;
  const header = doc.querySelector<HTMLElement>('.site-header');
  if (!header || root.classList.contains('festive')) return;

  const style = doc.createElement('style');
  style.dataset.festive = '';
  style.textContent = css;
  doc.head.append(style);

  const lights = doc.createElement('div');
  lights.className = 'festive-lights';
  lights.setAttribute('aria-hidden', 'true');
  lights.append(doc.createElement('span'), doc.createElement('span'));

  const toggle = doc.createElement('button');
  toggle.type = 'button';
  toggle.className = 'festive-toggle';
  toggle.append(doc.createElement('span'));

  const snow = buildSnow(doc);
  // Straight after the header and layered beneath it, so its menus open over
  // the decorations and the pause button follows the navigation in tab order.
  header.after(lights, toggle, snow);

  const apply = (paused: boolean) => {
    root.classList.toggle('festive-still', paused);
    const label = paused ? PLAY_LABEL : PAUSE_LABEL;
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
  };
  apply(readPaused());
  toggle.addEventListener('click', () => {
    const paused = !root.classList.contains('festive-still');
    writePaused(paused);
    apply(paused);
  });

  // The one piece of seasonal copy: real text, so it is not hidden from anyone.
  const footerMain = doc.querySelector<HTMLElement>('.site-footer .footer-main');
  if (footerMain) {
    const greeting = doc.createElement('p');
    greeting.className = 'festive-greeting';
    greeting.textContent = GREETING;
    footerMain.prepend(greeting);
  }

  // Stop animating flakes nobody can see once the first screen scrolls away.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      snow.classList.toggle('festive-idle', !entry?.isIntersecting);
    }).observe(snow);
  }

  root.classList.add('festive');
}
