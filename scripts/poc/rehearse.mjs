// Exercise the actual guided kit. The offline fallback contains captured states only.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

export async function rehearse(directory, output) {
  const { server, origin } = await import(pathToFileURL(join(directory, 'start.mjs')).href);
  const frames = new Map();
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
    for (const width of [1280, 390]) {
      const capture = async caption => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const bytes = await page.screenshot({ animations: 'disabled', fullPage: true });
        if (!frames.has(caption)) frames.set(caption, {});
        frames.get(caption)[width] = 'data:image/png;base64,' + bytes.toString('base64');
      };
      await page.setViewportSize({ width, height: 844 });
      await page.goto(origin + '/playground/');
      await page.waitForSelector('#film .scene');
      await capture('What should an agent be allowed to request? This illustration shows three examples. Its timing is illustrative.');
      await step('a.try-link', '#run');
      await step('#run', '#cancel');
      await capture('Sign in requires consent. Each example uses a separate local fixture.');
      await step('#run', '#stage[data-phase="complete"]');
      await step('#run', '#stage[data-scenario="payment"]');
      await step('#invalid', '#stage[data-phase="error"]');
      assert.match(await page.innerText('#feedback'), /exactly €24/);
      await capture('The request for €25 fails. The contract only accepts the original €24 invoice.');
      await step('#run', '#cancel');
      await step('#cancel', '#stage[data-phase="idle"]');
      assert.equal(await page.innerText('#feedback'), 'Cancelled. Unpaid.');
      assert.equal(await page.textContent('#record'), 'No action executed.');
      await capture('Cancelling the review leaves the invoice unpaid. No handler ran.');
      await step('#run', '#cancel');
      await step('#run', '#stage[data-phase="complete"]');
      assert.equal(await page.innerText('#feedback'), 'Paid locally');
      await capture('Owner approval applies to the exact request. Only the local fixture changes. No money moves.');
      await step('#run', '#stage[data-scenario="settings"]');
      await step('#run', '#stage[data-phase="complete"]');
      await capture('This app knows the preference change is reversible. How much could we learn from the form alone?');
      await step('#run', '#check');
      await step('#check', '#try-policy');
      assert.equal(await page.innerText('#positive-result'), 'Accepted');
      assert.match(await page.innerText('#negative-result'), /Rejected.*boolean/);
      await capture('The checkbox accepts a boolean and rejects text. HTML alone cannot establish reversibility.');
      await step('#inspect', '#tool');
      assert.equal(JSON.parse(await page.innerText('#tool')).name, 'preferences');
      await capture('The generated MCP description is a draft for review. It grants no permissions.');
      await page.keyboard.press('Escape');
      await step('#try-policy', '#change');
      await step('#change', '#simulation[data-stage="blocked"]');
      assert.deepEqual(await page.locator('#format,#rule').allInnerTexts(), ['Valid', 'Blocked']);
      await capture('A separate reviewed contract still validates without consent. The team rule catches the change.');
      await step('#change', '#simulation[data-stage="restored"]');
      assert.equal(await page.innerText('#rule'), 'Passed');
      await capture('Restore consent and both checks pass. Developers can put the same policy test in their project.');
      await step('a.try-link', '.next summary');
      await step('.next summary', 'a[href="./measurement.html"]');
      await step('a[href="./measurement.html"]', '#change');
      assert.equal(await page.innerText('#verdict'), 'Blocked');
      await capture('A browser receipt misses delegated purchases. The planner blocks this comparison.');
      await step('#change', '#verdict[data-ready="true"]');
      assert.equal(await page.innerText('#count'), '2 of 2 routes');
      await capture('The synthetic ledger covers both paths. This makes the design ready for review. No events were collected.');
    }
    const html = await readFile(new URL('replay.html', import.meta.url), 'utf8');
    const pictures = Array.from(frames, ([caption, image]) =>
      `<picture hidden><source media="(max-width:760px)" srcset="${image[390]}"><img alt="${caption}" src="${image[1280]}"></picture>`);
    await writeFile(output, html.replace('<!-- captures -->', pictures.join('\n')));
    const replay = await browser.newPage();
    replay.on('pageerror', e => errors.push(e.message));
    await replay.context().setOffline(true);
    await replay.goto(pathToFileURL(output).href);
    assert.equal(await replay.locator('img').count(), frames.size);
    for (const width of [1280, 390]) {
      await replay.setViewportSize({ width, height: 844 });
      for (let i = 0; i < frames.size; ++i) {
        assert.equal(await replay.innerText('#position'), (i + 1) + ' / ' + frames.size);
        await replay.waitForFunction(w => document.querySelector('picture:not([hidden]) img').naturalWidth === w, width);
        await replay.keyboard.press('ArrowRight');
      }
      await replay.click('#next');
      assert.equal(await replay.innerText('#position'), '1 / ' + frames.size);
    }
    assert.deepEqual(errors, []);
    return browser.version();
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}
