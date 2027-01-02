// Exercise the actual guided kit. The replay receives only fixed sample results and stills.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { checkReplay } from './check-replay.mjs';

export async function rehearse(directory, output) {
  const { server, origin } = await import(pathToFileURL(join(directory, 'start.mjs')).href);
  const frames = {};
  const errors = [];
  let browser;
  try {
    browser = await chromium.launch(process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
    const page = await browser.newPage({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => {
      const request = route.request();
      if (new URL(request.url()).origin === origin && request.method() === 'GET') return route.continue();
      errors.push('Unexpected request in the guided demo');
      return route.abort();
    });
    const step = async (target, visible) => {
      await page.click(target);
      await page.waitForSelector(visible);
    };
    const text = selector => page.innerText(selector);
    const png = bytes => 'data:image/png;base64,' + bytes.toString('base64');
    for (const width of [1280, 390]) {
      const capture = async (id, result = {}, detail) => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const frame = frames[id] ??= { result };
        assert.deepEqual(frame.result, result, id + ' differs between layouts');
        frame[width] = png(await page.screenshot({ animations: 'disabled', fullPage: true }));
        if (detail && width === 1280) {
          frame.detail = png(await page.locator(detail).screenshot({ animations: 'disabled' }));
        }
      };
      const action = async id => capture(id, {
        label: await text('#object-title'), status: await text('#feedback'),
      }, '#scene');
      const policy = async id => capture(id, {
        consent: await text('#confirmation'), format: await text('#format'), rule: await text('#rule'),
      });
      const checkout = async id => capture(id, {
        source: await text('#source'), count: await text('#count'), verdict: await text('#verdict'),
      }, '#routes');

      await page.setViewportSize({ width, height: 844 });
      await page.goto(origin + '/playground/');
      await page.waitForSelector('#film .scene');
      await capture('intro');
      await step('a.try-link', '#run');
      await step('#run', '#cancel');
      await action('consent');
      await step('#run', '#stage[data-phase="complete"]');
      await step('#run', '#stage[data-scenario="payment"]');
      const invoice = await text('#object-title');
      assert.equal(invoice, '€24.00');
      await step('#invalid', '#stage[data-phase="error"]');
      assert.match(await text('#feedback'), /exactly €24/);
      assert.equal(JSON.parse(await page.textContent('#request')).amount, 2500);
      await capture('rejected', { invoice, status: await text('#feedback') });
      await step('#run', '#cancel');
      await step('#cancel', '#stage[data-phase="idle"]');
      assert.equal(await text('#feedback'), 'Cancelled. Unpaid.');
      assert.equal(await page.textContent('#record'), 'No action executed.');
      await capture('cancelled', { invoice, status: await text('#feedback') });
      await step('#run', '#cancel');
      await step('#run', '#stage[data-phase="complete"]');
      assert.equal(await text('#feedback'), 'Paid locally');
      await capture('paid', { invoice, status: await text('#feedback') });
      await step('#run', '#stage[data-scenario="settings"]');
      await step('#run', '#stage[data-phase="complete"]');
      await action('preference');
      await step('#run', '#check');
      await step('#check', '#try-policy');
      assert.equal(await text('#positive-result'), 'Accepted');
      assert.match(await text('#negative-result'), /Rejected.*boolean/);
      const value = async selector => JSON.parse(await page.inputValue(selector)).marketingEmails;
      const inputs = { accepted: await value('#positive'), rejected: await value('#negative') };
      assert.deepEqual(inputs, { accepted: false, rejected: 'false' });
      await capture('inputs', inputs);
      await step('#inspect', '#tool');
      const tool = JSON.parse(await text('#tool'));
      assert.equal(tool.name, 'preferences');
      assert.equal(tool.inputSchema.properties.marketingEmails.type, 'boolean');
      await capture('tool', { name: tool.name, type: tool.inputSchema.properties.marketingEmails.type });
      await page.keyboard.press('Escape');
      await step('#try-policy', '#change');
      await step('#change', '#simulation[data-stage="blocked"]');
      assert.deepEqual(await page.locator('#format,#rule').allInnerTexts(), ['Valid', 'Blocked']);
      await policy('blocked');
      await step('#change', '#simulation[data-stage="restored"]');
      assert.equal(await text('#rule'), 'Passed');
      await policy('restored');
      await step('a.try-link', '.next summary');
      await step('.next summary', 'a[href="./measurement.html"]');
      await step('a[href="./measurement.html"]', '#change');
      assert.equal(await text('#verdict'), 'Blocked');
      await checkout('receipt');
      await step('#change', '#routes[data-source="ledger"]');
      assert.equal(await text('#verdict'), 'Ready for review');
      assert.equal(await text('#count'), '2 of 2 routes');
      await checkout('ledger');
    }
    assert.deepEqual(errors, []);
    const html = await readFile(new URL('replay.html', import.meta.url), 'utf8');
    // Keep evidence inert, including any markup in captured text.
    const data = JSON.stringify(frames).replaceAll('<', '\\u003c');
    await writeFile(output, html.replace('<!-- captures -->', () => data));
    await checkReplay(browser, output, frames);
    return browser.version();
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}
