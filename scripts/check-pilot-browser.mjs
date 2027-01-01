// Check the sample and shop without external requests in either extracted kit.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const directory = process.argv[2];
if (!directory) throw new Error('Supply the extracted Hardwire directory.');
const { server, task, origin } = await import(pathToFileURL(resolve(directory, 'start.mjs')).href);
let browser;
try {
  const form = task ?? origin + '/playground/form.html';
  assert.equal(new URL(form).hostname, '127.0.0.1');
  browser = await chromium.launch(process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const errors = [];
  await context.route('**/*', route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    errors.push('The participant task requested an external resource.');
    return route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(form);
    await page.getByRole('button', { name: 'Check inputs' }).click();
    assert.equal(await page.textContent('#positive-result'), 'Accepted');
    assert.match(await page.textContent('#negative-result'), /Rejected.*boolean/);
    await page.getByRole('button', { name: 'Contract and MCP tool' }).click();
    const tool = JSON.parse(await page.locator('#tool:visible').innerText());
    assert.equal(tool.name, 'preferences');
    assert.equal(tool.inputSchema.properties.marketingEmails.type, 'boolean');
    await page.keyboard.press('Escape');
    await page.press('.next summary', 'Enter');
    await page.press('a[href="./invoice.html?sample=shop"]', 'Enter');
    await page.waitForSelector('#advance');
    await page.press('.try-link', 'Enter');
    await page.waitForURL(form + '?sample=shop');
    await page.waitForSelector('#check');
    await page.press('#check', 'Enter');
    assert.equal(await page.textContent('#positive-result'), 'Accepted');
    assert.match(await page.textContent('#negative-result'), /Rejected.*qty/);
    const shop = JSON.parse(await page.textContent('#panel'));
    assert.deepEqual(shop.ports.map(p => p.id), ['newsletter', 'place-order', 'search']);
    assert.equal(shop.ports.find(p => p.id === 'place-order').confirmation, 'owner');
    await page.press('.next summary', 'Enter');
    await page.press('a[href="./measurement.html"]', 'Enter');
    await page.waitForSelector('#change');
    assert.equal(await page.getAttribute('#verdict', 'data-ready'), 'false');
    await page.press('#change', 'Enter');
    assert.equal(await page.getAttribute('#verdict', 'data-ready'), 'true');
  }
  assert.deepEqual(errors, []);
  console.log('The extracted kit passed the preference, shop and measurement checks at both widths.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
