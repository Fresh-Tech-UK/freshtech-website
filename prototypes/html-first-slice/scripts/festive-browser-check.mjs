// Seasonal decorations (src/scripts/festive.ts). Run against a freshly built
// local Astro preview with the browser clock pinned, so the result does not
// depend on the day the gate runs. Every cross-origin request is aborted.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { BLOCKMARK_STUB, isBlockmarkBadge } from './lib/blockmark-stub.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
if (!executablePath) throw new Error('Explicit sandbox Chrome required');
const port = await new Promise((done, reject) => {
  const probe = createServer();
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', () => {
    const port = probe.address().port;
    probe.close(error => error ? reject(error) : done(port));
  });
});
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  cwd: resolve(import.meta.dirname, '..'),
  env: { ...process.env, ASTRO_PREVIEW_BACKGROUND: '0' },
  stdio: 'ignore',
});

// One route from each chrome variant: light hero, dark hero, listing, standalone shell.
const ROUTES = ['/', '/pricing/', '/blog/', '/about/'];
const VIEWPORTS = [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 1366, height: 850 }];
const IN_SEASON = '2026-12-15T10:00:00';
const OUT_OF_SEASON = '2027-02-10T10:00:00';
const DECORATIONS = '.festive-lights, .festive-snow, .festive-toggle, .festive-greeting, style[data-festive]';
const GREETING = 'Merry Christmas and a happy New Year from all of us at Fresh Tech.';

let browser;
let checks = 0;
const check = (value, message) => { assert.ok(value, message); checks++; };

async function open({ time, viewport = VIEWPORTS[2], reducedMotion = 'no-preference', javaScriptEnabled = true, blockStorage = false }) {
  const context = await browser.newContext({ viewport, reducedMotion, javaScriptEnabled });
  const state = { errors: [], scripts: [], aborted: [] };
  await context.route('**/*', route => {
    const url = route.request().url();
    if (new URL(url).origin === origin) {
      if (route.request().resourceType() === 'script') state.scripts.push(new URL(url).pathname);
      return route.continue();
    }
    if (isBlockmarkBadge(url)) return route.fulfill(BLOCKMARK_STUB);
    state.aborted.push(url);
    return route.abort();
  });
  if (blockStorage) await context.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('blocked'); } }));
  const page = await context.newPage();
  page.on('pageerror', error => state.errors.push(error.message));
  if (javaScriptEnabled) await page.clock.setFixedTime(new Date(time));
  return { context, page, state };
}

const visit = async (page, route, festive) => {
  await page.goto(origin + route, { waitUntil: 'load' });
  if (festive) await page.waitForSelector('html.festive', { timeout: 10_000 });
  else await page.waitForTimeout(600);
};

// Positions of the first-screen landmarks the decorations must never move.
// Heights below the fold are left out: they follow image and font loading.
const layout = page => page.evaluate(() => ['.site-header', 'main', 'h1'].map(selector => {
  const box = document.querySelector(selector).getBoundingClientRect();
  const height = selector === 'main' ? '' : Math.round(box.height);
  return [selector, Math.round(box.left), Math.round(box.top + window.scrollY), Math.round(box.width), height].join(':');
}).join('|'));

try {
  for (let attempt = 0; attempt < 360; attempt++) {
    if (server.exitCode !== null) throw new Error(`Owned preview exited: ${server.exitCode}`);
    try { if ((await fetch(origin + '/')).ok) break; } catch {}
    if (attempt === 359) throw new Error('Owned preview did not become ready within 90 seconds');
    await delay(250);
  }
  browser = await chromium.launch({ headless: true, chromiumSandbox: true, executablePath });

  // Out of season: nothing festive is fetched or added. Keep the layout as the baseline.
  const baseline = new Map();
  for (const viewport of VIEWPORTS) {
    const { context, page, state } = await open({ time: OUT_OF_SEASON, viewport });
    for (const route of ROUTES) {
      await visit(page, route, false);
      const label = `${route} @${viewport.width} out of season`;
      check(await page.locator(DECORATIONS).count() === 0, `${label}: decorations present`);
      check(!(await page.evaluate(() => document.documentElement.className.includes('festive'))), `${label}: festive class set`);
      baseline.set(`${route}@${viewport.width}`, await layout(page));
    }
    check(!state.scripts.some(path => path.includes('festive')), `@${viewport.width}: festive module fetched out of season`);
    check(state.errors.length === 0, `out of season page errors: ${state.errors.join(', ')}`);
    await context.close();
  }

  // The window is 1 December to 5 January inclusive.
  for (const [time, expected] of [['2026-11-30T23:59:00', false], ['2026-12-01T00:01:00', true], ['2027-01-05T23:59:00', true], ['2027-01-06T00:01:00', false]]) {
    const { context, page } = await open({ time });
    await visit(page, '/', expected);
    check((await page.locator('.festive-lights').count() === 1) === expected, `${time}: expected festive=${expected}`);
    await context.close();
  }

  // In season: decorations appear without moving or covering anything.
  for (const viewport of VIEWPORTS) {
    const { context, page, state } = await open({ time: IN_SEASON, viewport });
    for (const route of ROUTES) {
      await visit(page, route, true);
      const label = `${route} @${viewport.width}`;
      const placed = await layout(page);
      check(placed === baseline.get(`${route}@${viewport.width}`), `${label}: decorations moved the page layout (${placed} vs ${baseline.get(`${route}@${viewport.width}`)})`);
      check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${label}: horizontal overflow`);
      for (const selector of ['.festive-lights', '.festive-snow']) {
        check(await page.locator(selector).count() === 1, `${label}: ${selector} missing or duplicated`);
        check(await page.locator(selector).getAttribute('aria-hidden') === 'true', `${label}: ${selector} exposed to assistive technology`);
        check(await page.locator(selector).evaluate(el => getComputedStyle(el).pointerEvents === 'none'), `${label}: ${selector} takes pointer events`);
      }
      check(await page.locator('.festive-snow').evaluate(el => el.getBoundingClientRect().height <= window.innerHeight + 1), `${label}: snow extends past the first screen`);
      check(await page.locator('.festive-snow i').count() >= 10, `${label}: too few snowflakes`);
      check(await page.locator('.festive-snow i').first().evaluate(el => getComputedStyle(el).animationName === 'festive-fall'), `${label}: snow is not animated`);

      const greeting = page.locator('.site-footer .festive-greeting');
      check(await greeting.count() === 1 && await greeting.textContent() === GREETING, `${label}: footer greeting missing or reworded`);
      check(await greeting.getAttribute('aria-hidden') === null, `${label}: footer greeting hidden from assistive technology`);
      check(await greeting.evaluate(el => { const box = el.getBoundingClientRect(); return box.width > 0 && box.left >= 0 && box.right <= window.innerWidth; }), `${label}: footer greeting does not fit the screen`);

      const toggle = page.locator('.festive-toggle');
      check(await toggle.count() === 1 && await toggle.isVisible(), `${label}: pause button missing`);
      check(await toggle.getAttribute('aria-label') === 'Pause the snow and lights', `${label}: pause button has the wrong name`);
      const box = await toggle.boundingBox();
      check(box.width >= 44 && box.height >= 44, `${label}: pause button smaller than 44px`);
      // The only decoration that takes clicks must not sit on another control.
      check(await page.evaluate(() => {
        const bauble = document.querySelector('.festive-toggle').getBoundingClientRect();
        return [...document.querySelectorAll('a[href], button, input, select, textarea, summary')].every(control => {
          if (control.classList.contains('festive-toggle') || !control.checkVisibility()) return true;
          const rect = control.getBoundingClientRect();
          return rect.right <= bauble.left || rect.left >= bauble.right || rect.bottom <= bauble.top || rect.top >= bauble.bottom;
        });
      }), `${label}: the pause button overlaps another control`);
    }

    // Open menus paint over the decorations.
    await visit(page, '/', true);
    const menuLink = viewport.width < 1024
      ? (await page.locator('[data-mobile-menu] > summary').click(), page.locator('[data-mobile-menu] nav a').first())
      : (await page.locator('[data-nav-group="resources"] > summary').click(), page.locator('[data-nav-group="resources"] .nav-panel a').first());
    await menuLink.waitFor({ state: 'visible' });
    check(await menuLink.evaluate(link => {
      const rect = link.getBoundingClientRect();
      return link.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
    }), `@${viewport.width}: a decoration covers the open menu`);
    await page.keyboard.press('Escape');

    // Pause by keyboard, keep the choice on the next page, then resume.
    await visit(page, '/pricing/', true);
    const toggle = page.locator('.festive-toggle');
    await toggle.focus();
    await page.keyboard.press('Enter');
    check(await page.evaluate(() => document.documentElement.classList.contains('festive-still')), `@${viewport.width}: Enter did not pause`);
    check(await toggle.getAttribute('aria-label') === 'Play the snow and lights', `@${viewport.width}: paused button has the wrong name`);
    check(!(await page.locator('.festive-snow').isVisible()), `@${viewport.width}: snow still visible when paused`);
    check(await page.locator('.festive-lights span').first().evaluate(el => getComputedStyle(el).animationName === 'none'), `@${viewport.width}: lights still twinkle when paused`);
    await visit(page, '/blog/', true);
    check(await page.evaluate(() => document.documentElement.classList.contains('festive-still')), `@${viewport.width}: pause choice lost on the next page`);
    await page.locator('.festive-toggle').click();
    check(await page.locator('.festive-snow').isVisible(), `@${viewport.width}: snow did not resume`);
    check(await page.evaluate(() => sessionStorage.getItem('ft-festive-motion') === null), `@${viewport.width}: resume left a stored value`);

    check(state.errors.length === 0, `@${viewport.width} page errors: ${state.errors.join(', ')}`);
    check(state.aborted.every(url => !/festive/i.test(url)), `@${viewport.width}: festive assets requested cross-origin`);
    await context.close();
  }

  // Reduced motion: still decorations, no movement, nothing to pause.
  {
    const { context, page, state } = await open({ time: IN_SEASON, reducedMotion: 'reduce' });
    await visit(page, '/', true);
    check(!(await page.locator('.festive-snow').isVisible()), 'reduced motion: snow shown');
    check(!(await page.locator('.festive-toggle').isVisible()), 'reduced motion: pause button shown with nothing to pause');
    check(await page.locator('.festive-lights').isVisible(), 'reduced motion: lights missing');
    check(await page.locator('.festive-lights span').first().evaluate(el => getComputedStyle(el).animationName === 'none'), 'reduced motion: lights twinkle');
    check(state.errors.length === 0, `reduced motion page errors: ${state.errors.join(', ')}`);
    await context.close();
  }

  // Blocked storage: the pause still works for the page in hand.
  {
    const { context, page, state } = await open({ time: IN_SEASON, blockStorage: true });
    await visit(page, '/', true);
    await page.locator('.festive-toggle').click();
    check(await page.evaluate(() => document.documentElement.classList.contains('festive-still')), 'blocked storage: pause failed');
    check(state.errors.length === 0, `blocked storage page errors: ${state.errors.join(', ')}`);
    await context.close();
  }

  // Print and no-JavaScript: plain pages.
  {
    const { context, page } = await open({ time: IN_SEASON });
    await visit(page, '/', true);
    await page.emulateMedia({ media: 'print' });
    for (const selector of ['.festive-lights', '.festive-snow', '.festive-toggle', '.festive-greeting']) check(!(await page.locator(selector).isVisible()), `print: ${selector} shown`);
    await context.close();
    const plain = await open({ time: IN_SEASON, javaScriptEnabled: false });
    await plain.page.goto(origin + '/', { waitUntil: 'load' });
    check(await plain.page.locator(DECORATIONS).count() === 0, 'no JavaScript: decorations present');
    check(await plain.page.locator('h1').isVisible(), 'no JavaScript: heading missing');
    await plain.context.close();
  }

  console.log(`Festive decorations: ${checks} checks passed`);
} finally {
  await browser?.close();
  server.kill();
}
