// Exercise the participant's entry point in a separately extracted pilot kit.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const directory = process.argv[2];
if (!directory) throw new Error('Supply the extracted Hardwire directory.');
const { server, task, origin } = await import(pathToFileURL(resolve(directory, 'start.mjs')).href);
let browser;
try {
  assert.equal(new URL(task).hostname, '127.0.0.1');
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
    await page.goto(task);
    await page.getByRole('button', { name: 'Check inputs' }).click();
    assert.equal(await page.textContent('#positive-result'), 'Accepted');
    assert.match(await page.textContent('#negative-result'), /Rejected.*boolean/);
    await page.getByRole('button', { name: 'Contract and MCP tool' }).click();
    const tool = JSON.parse(await page.locator('#tool:visible').innerText());
    assert.equal(tool.name, 'preferences');
    assert.equal(tool.inputSchema.properties.marketingEmails.type, 'boolean');
  }
  assert.deepEqual(errors, []);
  console.log('The extracted pilot completed the sample input checks and displayed the matching MCP tool at both widths.');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
