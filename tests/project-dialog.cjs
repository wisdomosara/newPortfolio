// Run against the README preview server with Playwright available to Node.
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');

async function checkCardImages(page) {
  const expected = [
    'properties-haven.jpg', 'parallel.jpg', 'worlds.jpg', 'growlarge-digital.jpg',
    'wisdom-osara.jpg', 'procure.jpg', 'fredelle-homepage.webp', 'ember.png',
  ];
  const rendered = await page.locator('.work-track .project-link').evaluateAll(links =>
    Promise.all(links.map(async link => {
      const image = link.querySelector('img');
      image.loading = 'eager';
      await image.decode();
      const art = image.getBoundingClientRect();
      const text = link.querySelector('.project-info').getBoundingClientRect();
      return {
        path: new URL(image.currentSrc).pathname,
        uncropped: image.clientHeight > 0 &&
          Math.abs(image.clientWidth - image.clientHeight * image.naturalWidth / image.naturalHeight) < 2,
        separate: art.top >= text.bottom || art.bottom <= text.top ||
          art.left >= text.right || art.right <= text.left,
      };
    })));
  assert.deepEqual(rendered, expected.map(name => ({
    path: '/assets/images/projects/' + name, uncropped: true, separate: true,
  })));
}

(async () => {
  const engine = process.env.TEST_BROWSER === 'webkit' ? webkit : chromium;
  const browser = await engine.launch({
    executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
  });
  try {
    const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    desktop.setDefaultTimeout(8000);
    await desktop.goto('http://127.0.0.1:4173/#work');
    await desktop.evaluate(() => document.fonts.ready);
    await checkCardImages(desktop);
    const haven = desktop.locator('[data-project="haven"]');
    await haven.evaluate(link => link.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await haven.locator('.project-view').click();
    const dialog = desktop.locator('.project-dialog');
    const close = dialog.getByRole('button', { name: 'Close project details' });
    assert.equal(await dialog.getByRole('heading').textContent(), 'Properties Haven');
    assert.equal(await close.evaluate(button => button === document.activeElement), true);
    assert.equal(await dialog.getByRole('link', { name: 'App Store' }).getAttribute('href'),
      'https://apps.apple.com/app/id6826087133');
    await dialog.locator('img').evaluate(image => image.decode());
    await desktop.waitForFunction(() => getComputedStyle(document.querySelector('dialog')).opacity === '1');

    const scrollY = await desktop.evaluate(() => window.scrollY);
    await desktop.mouse.move(4, 4);
    await desktop.mouse.wheel(0, 350);
    assert.equal(await desktop.evaluate(() => window.scrollY), scrollY);

    await dialog.evaluate(element => {
      element.addEventListener('cancel', () => {
        element.dataset.exit = JSON.stringify({
          open: element.open,
          fading: element.getAnimations().some(animation => animation.transitionProperty === 'opacity'),
          scrollLocked: getComputedStyle(document.documentElement).overflowY === 'hidden',
        });
      }, { once: true });
    });
    await desktop.keyboard.press('Escape');
    await desktop.waitForFunction(() => document.querySelector('.project-dialog').dataset.exit);
    assert.deepEqual(JSON.parse(await dialog.getAttribute('data-exit')),
      { open: true, fading: true, scrollLocked: true });
    await dialog.waitFor({ state: 'hidden' });
    await desktop.waitForFunction(() => getComputedStyle(document.documentElement).overflowY !== 'hidden');
    assert.equal(await haven.evaluate(link => link === document.activeElement), true);
    assert.equal(await desktop.evaluate(() => window.scrollY), scrollY);

    await haven.press('Enter');
    await dialog.waitFor({ state: 'visible' });
    await desktop.waitForFunction(() => getComputedStyle(document.querySelector('dialog')).opacity === '1');
    await desktop.mouse.click(4, 4);
    await dialog.waitFor({ state: 'hidden' });
    await desktop.close();

    const phone = await browser.newPage({
      viewport: { width: 320, height: 430 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
    });
    phone.setDefaultTimeout(8000);
    await phone.goto('http://127.0.0.1:4173/#work');
    await checkCardImages(phone);
    const phoneDialog = phone.locator('.project-dialog');
    await phone.locator('[data-project="haven"] .project-view').tap();
    await phone.evaluate(() => document.fonts.ready);
    await phoneDialog.locator('img').evaluate(image => image.decode());
    const scroller = phoneDialog.locator('.dialog-scroll');
    assert.ok(await scroller.evaluate(element => {
      element.scrollTop = element.scrollHeight;
      return element.scrollTop > 0 && element.scrollWidth === element.clientWidth;
    }), 'the short phone layout scrolls vertically without clipping links horizontally');
    await phoneDialog.getByRole('button', { name: 'Close project details' }).tap();
    assert.equal(await phoneDialog.evaluate(element => element.open), false);

    await phone.locator('[data-project="growlarge"] .project-view').tap();
    assert.equal(await phoneDialog.getByRole('heading').textContent(), 'GrowLarge Digital');
    assert.equal(await phoneDialog.getByRole('link', { name: 'App Store' }).count(), 0);
    assert.equal(await phoneDialog.locator('#dialog-tech').isVisible(), false);
    assert.equal(await scroller.evaluate(element => element.scrollTop), 0);
    await phone.close();

    console.log(`PASS ${engine.name()}: project details, scroll lock, animated Escape and backdrop dismissal, focus restoration, phone scrolling, and reduced motion`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
