import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

// Exercise the delivered file offline. The walkthrough must work without the demo server.
export async function checkReplay(browser, output, frames) {
  const page = await browser.newPage({ offline: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', request => {
    if (/^https?:/.test(request.url())) errors.push('Unexpected request in the replay');
  });
  const ids = Object.keys(frames);
  const current = () => page.getAttribute('article', 'data-frame');
  const press = key => page.keyboard.press(key);
  assert.equal(ids.length, 12);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: width === 390 ? 'reduce' : 'no-preference' });
    await page.goto(pathToFileURL(output).href);
    for (const [i, id] of ids.entries()) {
      assert.equal(await current(), id);
      assert.equal(await page.innerText('#position'), String(i + 1).padStart(2, '0') + ' / ' + ids.length);
      assert.equal(await page.isDisabled('#back'), i === 0);
      assert.equal(await page.locator('nav [aria-current] .current').count(), 1);
      assert.equal(await page.locator('.track i').nth(i).getAttribute('class'), 'current');
      assert.equal(await page.locator('#visual > :visible').count(), 1);
      const { result, detail } = frames[id];
      if (detail) {
        await page.locator('#detail img').evaluate(image => image.decode());
        assert.ok((await page.innerText('#result')).includes(result.label ?? result.count));
        assert.ok((await page.innerText('#result')).includes(result.status ?? result.verdict));
      } else if (result.invoice) {
        assert.equal(await page.textContent('#amount'), result.invoice);
        const mark = { rejected: '#cross', cancelled: '#lock', paid: '#check' };
        assert.ok(await page.isVisible(mark[id]));
        assert.equal(await page.isVisible('#stamp'), id === 'paid');
      } else if (id === 'inputs') {
        assert.deepEqual(await page.locator('#rows dt').allTextContents(), ['false', '"false"']);
      } else if (id !== 'intro') {
        assert.deepEqual(await page.locator('#rows dd').allTextContents(), Object.values(result));
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector('#next').getBoundingClientRect().bottom <= innerHeight), id);
      if (width === 390) assert.equal(await page.evaluate(() => document.getAnimations().length), 0);

      await page.press('#inspect', 'Enter');
      assert.ok(await page.isVisible('#original[open]'));
      assert.equal(await page.locator('picture img').evaluate(async (img, id) => {
        await img.decode();
        const expected = JSON.parse(document.querySelector('#evidence').textContent)[id];
        return img.currentSrc === expected[img.naturalWidth] ? img.naturalWidth : 0;
      }, id), width);
      await press('ArrowRight');
      await press('Escape');
      await page.waitForSelector('#original', { state: 'hidden' });
      assert.equal(await current(), id);
      assert.ok(await page.isVisible('#inspect:focus'));
      await press('ArrowRight');
    }
    assert.equal(await current(), 'ledger');
    await page.click('#next');
    assert.equal(await current(), 'intro');
    for (const [i, id] of ['intro', 'consent', 'preference', 'blocked', 'receipt'].entries()) {
      await page.locator('nav button').nth(i).click();
      assert.equal(await current(), id);
    }
    await press('End');
    assert.equal(await current(), 'ledger');
    await press('ArrowLeft');
    assert.equal(await current(), 'receipt');
    await press('Home');
    await page.press('#next', 'Enter');
    assert.equal(await current(), 'consent');
    await page.press('#back', 'Enter');
    assert.equal(await current(), 'intro');
    assert.ok(await page.isVisible('#next:focus'));
  }
  assert.deepEqual(errors, []);
  await page.close();
}
