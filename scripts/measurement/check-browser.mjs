import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Pass the actual browser downloads to the agent's harness. Both views must
// tell the same story, including when a valid design cannot support comparison.
export async function checkReview(browser, downloads, plan) {
  const temp = await mkdtemp(join(tmpdir(), 'hardwire browser '));
  const page = await browser.newPage({ offline: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (!request.url().startsWith('file:')) errors.push('Unexpected request in the review');
  });
  try {
    const harness = fileURLToPath(new URL('review.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [harness, downloads.brief, '--plan', downloads.plan, '--out', 'review'],
      { cwd: temp, encoding: 'utf8', timeout: 10000 });
    assert.equal(result.status, plan.ready ? 0 : 1, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout).nextReview, plan.nextReview);
    const report = join(temp, 'review/review.html');
    assert.ok((await readFile(report)).equals(await readFile(downloads.html)));
    const { signals, qa } = plan.goals[0];
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('about:blank');
      await page.goto(pathToFileURL(report).href);
      assert.equal(await page.textContent('h1'), plan.decision.question);
      assert.equal(await page.locator('script,form,iframe,img,link').count(), 0);
      assert.equal(await page.locator('details[open]').count(), 0);
      assert.equal(await page.locator('td.Missing').count(), plan.ready ? 0 : 1);
      assert.equal(await page.locator('td.Proposed').count(), plan.ready ? 2 : 0);
      assert.equal(await page.locator('td.Pending').count(), plan.ready ? 0 : 2);
      assert.deepEqual(await page.locator('.key li').allTextContents(),
        plan.ready ? ['Listed', 'Proposed'] : ['Listed', 'Pending', 'Missing']);
      assert.equal(await page.locator('.metric').count(), plan.ready ? 1 : 0);
      const target = plan.ready ? 'resolution' : 'outcome';
      await page.press('aside a', 'Enter');
      await page.waitForSelector('[data-role=' + target + '] summary:target');
      await page.keyboard.press('Enter');
      assert.ok(await page.isVisible('[data-role=' + target + '] dl'));
      for (const role of ['start', 'outcome', 'resolution']) {
        const row = page.locator('[data-role=' + role + ']');
        if (!await row.locator('dl').isVisible()) await row.locator('summary').press('Enter');
        const details = await row.locator('dd').allTextContents();
        assert.ok(details.includes(signals[role].rule));
        if (signals[role].contract) assert.ok(details.includes(signals[role].contract.event));
      }
      if (plan.ready) {
        await page.press('.metric summary', 'Enter');
        assert.equal(await page.locator('.metric li:visible').count(), qa.length);
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
    await rm(temp, { recursive: true, force: true });
  }
}
