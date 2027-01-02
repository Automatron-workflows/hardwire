// A real Chrome check for the experiment's keyboard, focus, live-region and
// layout primitives. The built playground is served locally; no site is visited.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { validateMeasurement } from '../src/measurement.mjs';
import { measurementReport } from '../playground/measurement-report.mjs';
import { checkReview } from './measurement/check-browser.mjs';

const root = resolve(fileURLToPath(new URL('../output/playground/', import.meta.url)));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

// GitHub Pages serves this project below the account root.
const prefix = '/hardwire/';
const server = createServer(async (request, response) => {
  try {
    let pathname = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    if (!pathname.startsWith(prefix)) return response.writeHead(404).end();
    pathname = pathname.slice(prefix.length);
    if (!pathname || pathname.endsWith('/')) pathname += 'index.html';
    const target = resolve(root, pathname);
    if (target !== root && !target.startsWith(root + sep)) {
      response.writeHead(403).end('forbidden');
      return;
    }
    const body = await readFile(target);
    response.writeHead(200, {
      'content-type': types[extname(target)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    response.end(body);
  } catch {
    response.writeHead(404).end('not found');
  }
});

const focus = page => page.evaluate(() => ({
  id: document.activeElement.id,
  scenario: document.activeElement.dataset?.scenario ?? null,
  insideDialog: Boolean(document.activeElement.closest?.('dialog')),
}));
const feedback = page => page.textContent('#feedback');
async function checkExample(page) {
  const layout = await page.evaluate(() => {
    const heading = document.querySelector('h1');
    const action = document.querySelector('section button:not([hidden])').getBoundingClientRect();
    const visual = document.querySelector('.visual').getBoundingClientRect();
    return {
      white: [heading, ...heading.children].every(node => getComputedStyle(node).color === 'rgb(255, 255, 255)'),
      announced: !!heading.closest('[role="status"][aria-atomic="true"]'),
      separate: visual.bottom <= action.top || visual.left >= action.right,
      reachable: action.height >= 44 && action.left >= 0 && action.right <= innerWidth,
      fits: document.documentElement.scrollWidth <= innerWidth,
    };
  });
  assert.ok(Object.values(layout).every(Boolean), JSON.stringify(layout));
}
const filmState = page => page.evaluate(() => ({
  label: document.querySelector('#playback').getAttribute('aria-label'),
  phase: document.querySelector('#film').dataset.phase,
  paused: document.querySelector('#film').classList.contains('paused'),
  hidden: document.querySelector('#demo-details').hidden,
  expanded: document.querySelector('#info').getAttribute('aria-expanded'),
  scenes: document.querySelectorAll('#film .scene').length,
  described: [...document.querySelectorAll('#film .scene')]
    .every(figure => figure.getAttribute('role') === 'img' && (figure.getAttribute('aria-label') || '').length > 0),
}));
const waitPhase = (page, phase) => page.waitForFunction(
  value => document.querySelector('#stage').dataset.phase === value, phase);
const waitIdle = page => page.waitForFunction(
  () => !document.querySelector('#run').disabled && !document.querySelector('#invalid').disabled);

async function checkPhone(browser, url) {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, reducedMotion: 'reduce', viewport: { width: 320, height: 568 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const visibleControl = async selector => {
    const box = await page.locator(selector).boundingBox();
    const { width, height } = page.viewportSize();
    assert.ok(box && box.height >= 44 && box.y >= 0 && box.y + box.height <= height &&
      box.x >= 0 && box.x + box.width <= width, JSON.stringify({ selector, width, height, box }));
    return box;
  };
  try {
    await page.goto(new URL('.', url).href);
    await page.waitForSelector('#film .current');
    for (const [width, height] of [[320, 460], [320, 568], [375, 667], [390, 664], [568, 320], [844, 390]]) {
      await page.setViewportSize({ width, height });
      let end = 0;
      for (const selector of ['#info', '#playback', '#replay', '#github']) {
        const box = await visibleControl(selector);
        assert.ok(box.x >= end);
        end = box.x + box.width;
      }
    }
    await page.tap('#info');
    await page.tap('h1');
    assert.equal((await filmState(page)).expanded, 'false');
    await page.tap('#chapters button:nth-child(2)');
    await page.tap('.try-link');
    await page.waitForSelector('#stage[data-scenario="payment"]');
    for (const [width, height] of [[844, 390], [320, 568]]) {
      await page.setViewportSize({ width, height });
      const before = await visibleControl('#run');
      await page.tap('#run');
      await waitPhase(page, 'review');
      assert.deepEqual(await visibleControl('#run'), before);
      await visibleControl('#cancel');
      await page.tap('#cancel');
      await waitPhase(page, 'idle');
    }
    await page.tap('button[data-scenario="settings"]');
    await page.tap('.try-link');
    await page.waitForSelector('#film .settings.current');
    assert.equal(await page.locator('.scene:visible').count(), 1);
    await page.goto(new URL('form.html?sample=shop', url).href);
    await page.waitForSelector('#check');
    await visibleControl('#check');
    await page.setViewportSize({ width: 844, height: 390 });
    for (const [path, selector] of [['policy', '#change'], ['choices', '#advance'], ['invoice', '#advance'], ['measurement', '#change']]) {
      await page.goto(new URL(path + '.html', url).href);
      await page.waitForSelector(selector);
      await visibleControl(selector);
    }
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

async function reload(page, url) {
  await page.goto(url);
  await page.waitForSelector('#run');
}

async function checkApprovalGestures(page, url) {
  for (const scenario of ['signin', 'payment']) {
    await reload(page, url + '#' + scenario);
    const before = await page.textContent('#readback');
    const assertPending = async () => {
      assert.equal(await page.getAttribute('#stage', 'data-phase'), 'review');
      assert.equal(await page.textContent('#readback'), before);
      assert.equal(await page.textContent('#record'), 'No action executed.');
      assert.equal(await page.isVisible('#cancel'), true);
    };
    await page.dblclick('#run');
    await assertPending();
    await page.press('#cancel', 'Enter');
    assert.equal((await focus(page)).id, 'run');
    assert.equal(await page.textContent('#readback'), before);
    assert.equal(await page.textContent('#record'), 'No action executed.');
    assert.equal(await page.isVisible('#cancel'), false);

    // A held key sends repeated keydown events before the first keyup.
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await assertPending();
    await page.click('#inspect');
    await page.keyboard.press('Escape');
    await assertPending();
    await page.keyboard.press('Escape');
    await waitPhase(page, 'idle');
    assert.equal((await focus(page)).id, 'run');
    assert.equal(await page.textContent('#record'), 'No action executed.');
    await page.keyboard.press('Enter');
    await assertPending();
    await page.keyboard.press('Enter');
    await waitPhase(page, 'complete');
    assert.notEqual(await page.textContent('#readback'), before);
  }
}

async function checkForm(page, url) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(url + '#settings');
  await page.click('#run');
  await waitPhase(page, 'complete');
  await page.click('#replay-scenes');
  assert.equal(await page.getAttribute('button[data-scenario="signin"]', 'aria-pressed'), 'true');
  await page.click('button[data-scenario="settings"]');
  await page.click('#run');
  await waitPhase(page, 'complete');
  await page.press('#run', 'Enter');
  await page.waitForURL(new URL('form.html', url).href);
  await page.waitForSelector('#check');
  assert.equal(await page.textContent('#name'), 'preferences');
  assert.equal(await page.isVisible('#source'), false);
  await page.press('#check', 'Enter');
  assert.equal(await page.textContent('#positive-result'), 'Accepted');
  assert.match(await page.textContent('#negative-result'), /Rejected.*boolean/);
  await page.press('#inspect', 'Enter');
  assert.equal(await page.isVisible('#output'), true);
  assert.equal((await focus(page)).id, 'close');
  assert.equal(await page.isVisible('#tool'), true);
  assert.equal(await page.isVisible('#panel'), false);
  assert.equal(JSON.parse(await page.textContent('#tool')).name, 'preferences');
  assert.equal(JSON.parse(await page.textContent('#panel')).ports[0].confirmation, 'user');
  for (const width of [1280, 640, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
  }

  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    configurable: true, value: { writeText: async text => { window.copied = text; } },
  }));
  for (const id of ['tool', 'panel']) {
    await page.press('#output [aria-controls="' + id + '"]', 'Enter');
    const box = await page.locator('#' + id).boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= 850);
    assert.equal(await page.textContent('#copied'), '');
    await page.click('#copy');
    assert.equal(await page.evaluate(() => window.copied), await page.textContent('#' + id));
  }
  await page.evaluate(() => { delete navigator.clipboard; delete window.copied; });
  await page.keyboard.press('Escape');
  assert.equal((await focus(page)).id, 'inspect');
  await page.click('#inspect');
  assert.ok(await page.isVisible('#tool'));
  await page.click('#close');
  assert.ok(await page.isVisible('#try-policy'));
  await page.fill('#negative', '{');
  assert.equal(await page.isVisible('#try-policy'), false);
  assert.equal(await page.textContent('#outcome'), '');
  await page.click('#check');
  assert.match(await page.textContent('#negative-result'), /valid JSON/);
  await page.fill('#negative', '{}');
  await page.click('#check');
  assert.match(await page.textContent('#negative-result'), /Accepted/);
  await page.press('#editor summary', 'Enter');
  await page.fill('#origin', 'invalid');
  assert.equal(await page.textContent('#panel'), '');
  await page.click('#review');
  await page.waitForSelector('#status[data-state="error"]');
  assert.match(await page.textContent('#status'), /origin/);
  await page.fill('#origin', 'https://example.com');
  await page.fill('#source', '<main>No form</main>');
  await page.click('#review');
  await page.waitForSelector('#status[data-state="error"]');
  assert.match(await page.textContent('#status'), /No action/);

  const requests = [];
  const record = request => requests.push(request.url());
  page.on('request', record);
  await page.fill('#source', '<img src="/never"><form id="one" action="/never"><input name="q" required></form>' +
    '<form id="two" action="https://elsewhere.example/orders" method="post"><input name="amount" type="number"><input name="order-id" required></form>');
  await page.press('#review', 'Enter');
  await page.waitForSelector('#ports');
  assert.equal((await focus(page)).id, 'ports');
  assert.equal(await page.isVisible('#check'), false);
  await page.selectOption('#ports', 'one');
  await page.click('#check');
  assert.equal(await page.textContent('#positive-result'), 'Accepted');
  await page.selectOption('#ports', 'two');
  assert.equal(await page.textContent('#outcome'), '');
  assert.equal(JSON.parse(await page.textContent('#tool')).name, 'two');
  await page.click('#check');
  assert.equal(await page.textContent('#positive-result'), 'Accepted');
  assert.match(await page.textContent('#omissions'), /order-id/);
  assert.match(await page.textContent('#omissions'), /destination/);
  assert.doesNotMatch(await page.textContent('#omissions'), /elsewhere/);
  assert.match(await page.textContent('#outcome'), /draft only/);
  assert.equal(await page.isVisible('#try-policy'), false);
  await page.selectOption('#ports', 'one');
  assert.equal(await page.textContent('#omissions'), '');
  assert.equal(await page.textContent('#outcome'), '');
  assert.equal(await page.locator('img, form').count(), 0);
  page.off('request', record);
  assert.ok(requests.every(address => address.startsWith(new URL('.', url).href) && address.endsWith('.mjs')), JSON.stringify(requests));

  // The invoice samples fit the guessed schema, even though the actual
  // controls require a fixed amount, a currency choice and a hidden ID.
  assert.equal(await page.isVisible('#source'), false);
  await page.press('#editor summary', 'Enter');
  await page.fill('#source', await readFile(new URL('../examples/corpus/invoice/page.html', import.meta.url), 'utf8'));
  await page.click('#review');
  await page.click('#check');
  assert.equal(await page.textContent('#name'), 'pay-invoice');
  assert.match(await page.textContent('#policy'), /Inferred payment.*Owner confirmation/);
  assert.match(await page.textContent('#omissions'), /financial/);
  assert.match(await page.textContent('#omissions'), /hidden inputs/);
  assert.match(await page.textContent('#omissions'), /limits/);
  assert.match(await page.textContent('#omissions'), /choices/);
  assert.match(await page.textContent('#outcome'), /draft only/);
  assert.equal(await page.isVisible('#try-policy'), false);
  assert.equal(await page.textContent('#positive-result'), 'Accepted');

  await page.press('#editor summary', 'Enter');
  await page.fill('#source', '<form action="/topics"><select name="topics" multiple required></select></form>');
  await page.click('#review');
  await page.click('#check');
  assert.equal(await page.textContent('#positive-result'), 'Accepted');
  assert.match(await page.textContent('#negative-result'), /Rejected.*array/);
  assert.match(await page.textContent('#omissions'), /choices/);

  await page.press('#editor summary', 'Enter');
  // A synchronously edited capture must never be replaced by the previous task.
  await page.evaluate(() => {
    const source = document.querySelector('#source');
    source.dispatchEvent(new Event('input'));
    document.querySelector('#review').click();
    source.value = 'é'.repeat(262145);
    source.dispatchEvent(new Event('input'));
  });
  await page.click('#review');
  assert.match(await page.textContent('#status'), /512 KiB/);
  await page.click('#restore');
  await page.waitForSelector('#check');
  assert.equal(await page.textContent('#name'), 'preferences');
  assert.equal(await page.textContent('#outcome'), '');
  assert.equal(await page.isVisible('#ports'), false);
  assert.equal(await page.textContent('#omissions'), '');
}

async function checkMeasurement(page, url) {
  await page.goto(new URL('invoice.html?sample=shop', url).href);
  await page.press('#measure', 'Enter');
  await page.waitForURL(new URL('measurement.html', url).href);
  await page.waitForSelector('#change');
  const sample = JSON.parse(await readFile(new URL('../examples/measurement/coverage.json', import.meta.url)));
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
    const initial = await page.locator('#change').boundingBox();
    for (const source of ['receipt', 'ledger']) {
      const ready = source === 'ledger';
      assert.equal(await page.getAttribute('#routes', 'data-source'), source);
      assert.equal(await page.getAttribute('#verdict', 'data-ready'), String(ready));
      assert.equal(await page.textContent('#count'), ready ? '2 of 2 routes' : '1 of 2 routes');
      assert.ok(await page.locator('h1').evaluate(title =>
        [title, ...title.children].every(node => getComputedStyle(node).color === 'rgb(255, 255, 255)')));
      assert.equal(await page.isVisible('#verdict'), false);
      assert.equal(await page.getByRole('button', { name: ready ? 'View receipt' : 'View ledger', exact: true })
        .getAttribute('id'), 'change');
      assert.deepEqual(await page.locator('.actions .primary:visible').evaluateAll(nodes => nodes.map(n => n.id)),
        [ready ? 'inspect-plan' : 'change']);
      assert.equal((await page.locator('#change').boundingBox()).y, initial.y);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width === 320) assert.equal(await page.evaluate(() => document.getAnimations().length), 0);

      await page.press('#inspect-plan', 'Enter');
      assert.equal((await focus(page)).id, 'close');
      assert.ok(await page.isVisible('#decisions'));
      assert.ok(await page.isVisible('#verdict'));
      assert.ok(await page.isVisible('#count'));
      assert.equal(await page.locator('#signals [data-ruling="design"]:visible').count(), ready ? 1 : 0);
      assert.equal(await page.locator('#signals details[open]').count(), 0);
      assert.equal(await page.locator('#decisions').evaluate(view => view.scrollTop), 0);
      const finalStatus = page.locator('#signals details').last();
      await finalStatus.locator('summary').press('Enter');
      assert.ok(await finalStatus.locator('dl').isVisible());
      const review = await finalStatus.locator('dd').allTextContents();
      assert.ok(await page.locator('#decisions').evaluate(view => view.scrollWidth <= view.clientWidth));
      const files = {};
      const downloads = {};
      // Check each file once. Chrome throttles bursts of repeated downloads.
      async function download(selector, file) {
        const pending = page.waitForEvent('download');
        await page.press(selector, 'Enter');
        const item = await pending;
        assert.equal(item.suggestedFilename(), source + '-' + file);
        return item.path();
      }
      if (width === 390) downloads.html = await download('#review-file', 'review.html');
      for (const view of ['brief', 'plan']) {
        await page.press('[aria-controls="' + view + '"]', 'Enter');
        assert.ok(await page.isVisible('#' + view));
        assert.equal(await page.isVisible('#review-file'), false);
        assert.equal(await page.locator('#inspector pre:visible').count(), 1);
        assert.ok(await page.evaluate(() => {
          const dialog = document.querySelector('#inspector');
          return dialog.scrollWidth <= dialog.clientWidth && dialog.getBoundingClientRect().right <= innerWidth;
        }));
        files[view] = JSON.parse(await page.textContent('#' + view));
        if (width === 390) {
          downloads[view] = await download('#download', view + '.json');
          assert.deepEqual(JSON.parse(await readFile(downloads[view])), files[view]);
        }
      }
      const { brief, plan } = files;
      assert.deepEqual(validateMeasurement(plan, brief), { valid: true, ready, issues: [] });
      assert.deepEqual(brief.decision, sample.decision);
      if (!ready) {
        assert.deepEqual(brief, sample);
        assert.deepEqual(plan.nextReview.missing, ['delegated']);
      }
      const { start, outcome, resolution } = plan.goals[0].signals;
      assert.deepEqual([start, outcome, resolution].map(s => s.disposition),
        ready ? ['reuse', 'reuse', 'design'] : ['reuse', 'block', 'ask']);
      assert.equal(Boolean(resolution.contract), ready);
      assert.ok(review.includes(resolution.rule) && review.includes(resolution.rationale));
      if (ready) {
        const { event, trigger, deduplicateBy } = resolution.contract;
        assert.ok([event, trigger, deduplicateBy].every(detail => review.includes(detail)));
      } else {
        assert.deepEqual(review, [resolution.source, resolution.rationale, resolution.rule, resolution.next]);
      }
      await page.press('[aria-controls="decisions"]', 'Enter');
      await page.locator('#decisions').evaluate(view => { view.scrollTop = view.scrollHeight; });
      await page.keyboard.press('Escape');
      await page.press('#inspect-plan', 'Enter');
      assert.equal(await page.locator('#decisions').evaluate(view => view.scrollTop), 0);
      await page.press('[aria-controls="coverage"]', 'Enter');
      assert.ok(await page.isVisible('#coverage'));
      assert.ok(await page.isVisible('#review-file'));
      assert.equal(await page.isVisible('#download'), false);
      assert.equal(await page.locator('#inspector pre:visible').count(), 0);
      const evidence = await page.locator('#coverage tbody tr').evaluateAll(rows => rows.map(row =>
        [...row.querySelectorAll('td')].map(cell => cell.textContent)));
      const lastState = ready ? 'Proposed' : 'Pending';
      assert.deepEqual(evidence, [
        ['Listed', 'Listed'],
        ['Listed', ready ? 'Listed' : 'Missing'],
        [lastState, lastState],
      ]);
      assert.deepEqual(await page.locator('#signals dl dd:first-of-type').allTextContents(),
        [start.source, outcome.source, resolution.source]);
      assert.ok(await page.locator('#inspector').evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth));
      // Switching in place must refresh both the visible evidence and the active export.
      const panel = await page.locator('#inspector').boundingBox();
      for (const view of ['coverage', 'brief', 'plan', 'decisions']) {
        await page.press('[aria-controls="' + view + '"]', 'Enter');
        if (view === 'decisions') await finalStatus.locator('summary').press('Enter');
        for (const current of [!ready, ready]) {
          await page.press('#swap', 'Enter');
          assert.equal((await focus(page)).id, 'swap');
          assert.equal(await page.locator('#inspector').getByRole('button', {
            name: current ? 'View receipt' : 'View ledger', exact: true,
          }).getAttribute('id'), 'swap');
          assert.ok(await page.isVisible('#' + view));
          assert.deepEqual(await page.locator('#inspector').boundingBox(), panel);
          assert.equal(await page.getAttribute('#verdict', 'data-ready'), String(current));
          assert.equal(await page.locator('#coverage [data-state="Missing"]').count(), current ? 0 : 1);
          const json = view === 'brief' || view === 'plan';
          const link = page.locator(json ? '#download' : '#review-file');
          assert.ok(await link.isVisible());
          const name = (current ? 'ledger-' : 'receipt-') + (json ? view + '.json' : 'review.html');
          assert.equal(await link.getAttribute('download'), name);
          const data = decodeURIComponent((await link.getAttribute('href')).split(',')[1]);
          const currentPlan = JSON.parse(await page.textContent('#plan'));
          assert.equal(currentPlan.ready, current);
          if (view === 'decisions') {
            assert.ok(await finalStatus.locator('dl').isVisible());
            const details = await finalStatus.locator('dd').allTextContents();
            assert.ok(details.includes(currentPlan.goals[0].signals.resolution.rule));
          }
          if (json) assert.deepEqual(JSON.parse(data), JSON.parse(await page.textContent('#' + view)));
          else assert.equal(data, measurementReport(currentPlan));
        }
      }
      await page.keyboard.press('Escape');
      assert.equal((await focus(page)).id, 'inspect-plan');
      await page.press('#change', 'Enter');
      assert.equal((await focus(page)).id, 'change');
      if (width === 390) await checkReview(page.context().browser(), downloads, plan);
    }
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const action = await page.locator('#change').boundingBox();
  assert.ok(action.y + action.height <= 568);
  await page.press('#inspect-plan', 'Enter');
  for (const selector of ['#close', '#swap', '#review-file']) {
    const box = await page.locator(selector).boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= 568 && box.x >= 0 && box.x + box.width <= 320);
  }
  await page.keyboard.press('Escape');
  // An unusable sample must never leave an apparently ready plan or export.
  await page.route('**/measurement/coverage.json', route => route.fulfill({ json: {} }), { times: 1 });
  await page.reload();
  await page.waitForSelector('#description:not(:empty)');
  assert.equal(await page.isVisible('#change'), false);
  assert.equal(await page.isVisible('#inspect-plan'), false);
  // A valid but different gap would reverse the meaning of the illustration.
  const reversed = structuredClone(sample);
  reversed.goals[0].outcome.paths = ['delegated'];
  await page.route('**/measurement/coverage.json', route => route.fulfill({ json: reversed }), { times: 1 });
  await page.press('#retry', 'Enter');
  await page.waitForSelector('#retry');
  assert.equal(await page.isVisible('#routes'), false);
  await page.press('#retry', 'Enter');
  await page.waitForSelector('#change');
  assert.equal(await page.getAttribute('#routes', 'data-source'), 'receipt');
  assert.equal(await page.isVisible('#retry'), false);
}

async function checkPilot(page, url) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(new URL('form.html', url).href);
  await page.waitForSelector('#check');
  assert.equal(await page.isVisible('#source'), false);
  const button = await page.locator('#check').boundingBox();
  assert.ok(button.y + button.height <= 844);
  await page.press('#editor summary', 'Enter');
  await page.fill('#origin', 'invalid');
  await page.click('#review');
  await page.waitForSelector('#status[data-state="error"]');
  await page.click('#restore');
  await page.waitForSelector('#check');
  await page.click('#editor summary');
  await page.click('#check');
  await page.click('#inspect');
  assert.equal(JSON.parse(await page.textContent('#tool')).name, 'preferences');
  await page.keyboard.press('Escape');
  assert.equal((await focus(page)).id, 'inspect');

  // The observer file runs separately, even without the preview server.
  const sheet = new URL('./offline-demo/observer.html', import.meta.url).href;
  await page.goto(sheet);
  assert.equal(await page.locator('fieldset').count(), 5);
  assert.equal(await page.locator('fieldset:visible').count(), 1);
  assert.equal(await page.locator('#totals strong').first().textContent(), '0');
  for (const [i, outcome] of ['Completed alone', 'Blocked in task'].entries()) {
    await page.locator('#slots button').nth(i).press('Enter');
    const fields = page.locator('fieldset').nth(i).locator('select');
    await fields.nth(0).selectOption(outcome);
    await fields.nth(1).selectOption('Reading the result');
  }
  assert.deepEqual(await page.locator('#totals strong').allTextContents(), ['2', '1', '0', '0', '1']);
  assert.match(await page.textContent('#hint'), /Reading the result/);
  const pending = page.waitForEvent('download');
  await page.click('#save');
  const file = await (await pending).path();
  await page.goto('about:blank');
  await page.goto(sheet);
  await page.setInputFiles('#file', file);
  await page.waitForSelector('#hint:has-text("Reading the result")');
  assert.equal(await page.locator('fieldset:visible').getAttribute('id'), 'trial-2');
  for (let i = 2; i < 5; i++) {
    await page.locator('#slots button').nth(i).press('Enter');
    await page.locator('fieldset:visible select').first().selectOption('Completed with help');
  }
  await page.press('#progress', 'Enter');
  assert.deepEqual(await page.locator('#totals strong').allTextContents(), ['5', '1', '3', '0', '1']);
  assert.equal(await page.locator('#slots [data-done="true"]').count(), 5);
  await page.setInputFiles('#file', { name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.waitForSelector('#notice:has-text("unchanged")');
  assert.deepEqual(await page.locator('#totals strong').allTextContents(), ['5', '1', '3', '0', '1']);
}

async function main() {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}${prefix}experiment.html`;
  let browser;
  try {
    // Use the installed Google Chrome instead of downloading another browser.
    // Set CHROME_PATH when Chrome is not in its default location.
    const executablePath = process.env.CHROME_PATH;
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : { channel: 'chrome' }),
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') pageErrors.push(message.text());
    });

    await reload(page, url);
    assert.equal(await feedback(page), 'Signed out');
    assert.equal(await page.getAttribute('button[data-scenario="signin"]', 'aria-pressed'), 'true');
    assert.deepEqual(await page.evaluate(() => {
      const region = document.querySelector('#feedback');
      return { role: region.getAttribute('role'), live: region.getAttribute('aria-live') };
    }), { role: 'status', live: 'polite' });
    assert.equal(await page.getAttribute('#scene', 'aria-hidden'), 'true');
    assert.equal(await page.getAttribute('#inspect', 'aria-haspopup'), 'dialog');
    assert.equal(await page.getAttribute('#developer', 'aria-labelledby'), 'developer-title');

    // Keyboard order reaches every control with a visible focus outline.
    const tabOrder = [];
    for (let index = 0; index < 11; index++) {
      await page.keyboard.press('Tab');
      tabOrder.push(await page.evaluate(() => {
        const element = document.activeElement;
        const style = getComputedStyle(element);
        return {
          label: element.id === 'reset'
            ? element.getAttribute('aria-label')
            : (element.textContent || '').trim() || element.id,
          outline: `${style.outlineStyle} ${style.outlineWidth}`,
        };
      }));
    }
    assert.deepEqual(tabOrder.map(entry => entry.label), [
      'hardwire', 'Watch', 'Sign in', 'Invoice', 'Settings',
      'Review sign in', 'Try invalid input', 'Inputs & code', 'Reset experiment', 'Review a form', 'GitHub',
    ]);
    assert.ok(tabOrder.every(entry => entry.outline === 'solid 2px'), JSON.stringify(tabOrder));

    // Scene selection is keyboard driven and keeps focus on the selection.
    await page.locator('button[data-scenario="payment"]').focus();
    await page.keyboard.press('Enter');
    assert.deepEqual(await focus(page), { id: '', scenario: 'payment', insideDialog: false });
    assert.equal(await page.getAttribute('button[data-scenario="payment"]', 'aria-pressed'), 'true');
    assert.equal(await page.getAttribute('button[data-scenario="signin"]', 'aria-pressed'), 'false');
    assert.equal(await page.textContent('#object-title'), '€24.00');
    assert.equal(await feedback(page), 'Unpaid');

    // A hidden state preview must not churn the live region while typing.
    await reload(page, url);
    await page.locator('#inspect').focus();
    await page.keyboard.press('Enter');
    await page.locator('#account').focus();
    await page.evaluate(() => {
      window.__mutations = [];
      window.__observer = new MutationObserver(() => {
        window.__mutations.push(document.querySelector('#feedback').textContent);
      });
      window.__observer.observe(document.querySelector('#feedback'),
        { childList: true, characterData: true, subtree: true });
    });
    await page.keyboard.type('abcde');
    assert.deepEqual(await page.evaluate(() => window.__mutations), []);
    await page.keyboard.press('Escape');

    // Repeating the same rejection must write the status again.
    await reload(page, url);
    await page.locator('#invalid').focus();
    await page.evaluate(() => {
      window.__errors = [];
      window.__observer = new MutationObserver(() => {
        window.__errors.push(document.querySelector('#feedback').textContent);
      });
      window.__observer.observe(document.querySelector('#feedback'),
        { childList: true, characterData: true, subtree: true });
    });
    await page.keyboard.press('Enter');
    await waitPhase(page, 'error');
    await waitIdle(page);
    await page.keyboard.press('Enter');
    await waitPhase(page, 'error');
    await waitIdle(page);
    const errors = await page.evaluate(() => window.__errors);
    assert.equal(errors.length, 2);
    assert.equal(errors[0], 'Only the sample account “demo” can sign in.');
    assert.equal(errors[1], errors[0]);
    assert.deepEqual(await focus(page), { id: 'invalid', scenario: null, insideDialog: false });

    // Editing a pending request cancels review and the new input is revalidated.
    await reload(page, url);
    await page.locator('#run').focus();
    await page.keyboard.press('Enter');
    await waitPhase(page, 'review');
    await page.locator('#inspect').focus();
    await page.keyboard.press('Enter');
    await page.locator('#account').fill('other');
    await page.keyboard.press('Escape');
    assert.equal(await feedback(page), 'Signed out');
    assert.equal(await page.textContent('#run'), 'Review sign in');
    await page.locator('#run').focus();
    await page.keyboard.press('Enter');
    await waitPhase(page, 'error');
    assert.equal(await feedback(page), 'Only the sample account “demo” can sign in.');

    // Sign in review and approval, then the next example.
    await reload(page, url);
    await page.locator('#run').focus();
    await page.keyboard.press('Enter');
    await waitPhase(page, 'review');
    assert.equal(await feedback(page), 'Your consent is required.');
    assert.equal(await page.textContent('#run'), 'Allow demo sign in');
    await page.keyboard.press('Enter');
    await waitPhase(page, 'complete');
    assert.equal(await feedback(page), 'Signed in');
    assert.equal(await page.textContent('#run'), 'Next example');
    await page.keyboard.press('Enter');
    await waitPhase(page, 'idle');
    assert.equal(await page.textContent('#object-title'), '€24.00');
    assert.equal(await page.getAttribute('button[data-scenario="payment"]', 'aria-pressed'), 'true');

    // Invoice rejection, review and approval.
    await page.locator('#invalid').focus();
    await page.keyboard.press('Enter');
    await waitPhase(page, 'error');
    assert.match(await feedback(page), /€25\.00.*blocked.*€24\.00/);
    assert.equal(JSON.parse(await page.textContent('#request')).amount, 2500);
    assert.equal(await page.inputValue('#amount'), '24.00');
    assert.equal(await page.textContent('#record'), 'No action executed.');
    await page.locator('#run').focus();
    await page.keyboard.press('Enter');
    await waitPhase(page, 'review');
    assert.equal(await feedback(page), 'Owner approval required. No money moves.');
    assert.equal(await page.textContent('#run'), 'Approve €24.00 locally');
    await page.keyboard.press('Enter');
    await waitPhase(page, 'complete');
    assert.equal(await feedback(page), 'Paid locally');
    await page.press('button[data-scenario="payment"]', 'Enter');
    assert.equal(await feedback(page), 'Paid locally', 'Selecting the current example must not reset its result');
    await page.press('#inspect', 'Enter');
    assert.ok(await page.isVisible('#result'));
    assert.equal(await page.textContent('#state'), 'Paid locally');
    assert.equal(await page.isVisible('#record'), false);
    await page.press('#result summary', 'Enter');
    assert.equal(JSON.parse(await page.textContent('#record')).params.amount, 2400);
    await page.keyboard.press('Escape');
    await page.press('#run', 'Enter');
    await waitPhase(page, 'idle');
    assert.equal(await page.textContent('#object-title'), 'Marketing emails');
    assert.equal(await page.getAttribute('button[data-scenario="settings"]', 'aria-pressed'), 'true');

    // Settings complete without approval, then reset.
    await page.locator('#run').focus();
    await page.keyboard.press('Enter');
    await waitPhase(page, 'complete');
    assert.equal(await feedback(page), 'Off');
    assert.equal(await page.textContent('#run'), 'Review a form');
    assert.equal(await page.isVisible('#replay-scenes'), true);
    await page.locator('#reset').focus();
    await page.keyboard.press('Enter');
    await waitPhase(page, 'idle');
    assert.equal(await feedback(page), 'On');
    assert.equal(await page.textContent('#run'), 'Turn emails off');
    assert.deepEqual(await focus(page), { id: 'reset', scenario: null, insideDialog: false });

    // The inspector traps Tab, Escape closes it and returns focus to its opener.
    await reload(page, url);
    await page.locator('#inspect').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.querySelector('#developer').open), true);
    assert.equal((await focus(page)).insideDialog, true);
    await page.keyboard.press('Shift+Tab');
    assert.equal((await focus(page)).id, 'use-inputs');
    await page.keyboard.press('Tab');
    assert.equal((await focus(page)).id, 'close');
    for (let index = 0; index < 6; index++) {
      await page.keyboard.press('Tab');
      assert.equal((await focus(page)).insideDialog, true);
    }
    await page.keyboard.press('Shift+Tab');
    assert.equal((await focus(page)).insideDialog, true);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.querySelector('#developer').open), false);
    assert.deepEqual(await focus(page), { id: 'inspect', scenario: null, insideDialog: false });

    // Use these inputs returns focus to the primary action.
    await page.keyboard.press('Enter');
    await page.locator('#use-inputs').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.querySelector('#developer').open), false);
    assert.deepEqual(await focus(page), { id: 'run', scenario: null, insideDialog: false });

    // Reduced motion removes the route and artwork transitions.
    await reload(page, url);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reduced = await page.evaluate(() => {
      const style = selector => getComputedStyle(document.querySelector(selector));
      return {
        media: matchMedia('(prefers-reduced-motion: reduce)').matches,
        route: style('.route-progress').transitionDuration,
        art: style('.result-art').transitionDuration,
      };
    });
    assert.equal(reduced.media, true);
    assert.equal(reduced.route, '0s');
    assert.equal(reduced.art, '0s');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    assert.notEqual(await page.evaluate(() => getComputedStyle(document.querySelector('.route-progress')).transitionDuration), '0s');

    // The primary action and utility controls stay usable at narrow widths.
    for (const width of [640, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      const layout = await page.evaluate(() => {
        const run = document.querySelector('#run').getBoundingClientRect();
        const utilities = [...document.querySelectorAll('.utilities button:not([hidden])')]
          .map(button => Math.round(button.getBoundingClientRect().height));
        return {
          viewport: innerWidth,
          scroll: document.scrollingElement.scrollWidth,
          runHeight: Math.round(run.height),
          utilities,
        };
      });
      assert.equal(layout.scroll, layout.viewport);
      assert.equal(layout.runHeight, 48);
      assert.ok(layout.utilities.every(height => height >= 44));
      await page.locator('#inspect').click();
      assert.equal(await page.isVisible('#request'), false);
      assert.ok(await page.isVisible('#fields'));
      await page.press('[aria-controls="code"]', 'Enter');
      for (const id of ['request', 'tool', 'panel']) {
        await page.selectOption('#format', id);
        assert.ok(await page.isVisible('#' + id));
        assert.equal(await page.locator('#code pre:visible').count(), 1);
      }
      await page.press('[aria-controls="result"]', 'Enter');
      assert.equal(await page.textContent('#execution'), 'No action executed.');
      const dialog = await page.evaluate(() => {
        const rect = document.querySelector('#developer').getBoundingClientRect();
        return { left: rect.left, right: rect.right, viewport: innerWidth };
      });
      assert.ok(dialog.left >= 0 && dialog.right <= dialog.viewport);
      await page.keyboard.press('Escape');
    }

    // A user edit, unlike the invalid sample, needs a direct recovery path.
    // Neither the route nor the receipt should complete during a review.
    await reload(page, url + '#payment');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const receipt = () => page.locator('#scene .after-mark').evaluate(el => getComputedStyle(el).opacity);
    const top = async id => (await page.locator(id).boundingBox()).y;
    const initialTop = await top('#run');
    await page.press('#inspect', 'Enter');
    const closeTop = await top('#close');
    await page.press('[aria-controls="code"]', 'Enter');
    assert.equal(await top('#close'), closeTop);
    await page.press('[aria-controls="inputs"]', 'Enter');
    await page.fill('#amount', '26');
    await page.press('#use-inputs', 'Enter');
    await page.press('#run', 'Enter');
    await waitPhase(page, 'error');
    assert.match(await feedback(page), /€26\.00.*blocked.*€24\.00/);
    assert.equal(await receipt(), '0');
    assert.equal(await top('#run'), initialTop);
    await page.press('#run', 'Enter');
    assert.equal((await focus(page)).id, 'amount');
    assert.equal(await page.getAttribute('#amount', 'aria-invalid'), 'true');
    await page.fill('#amount', '24.00');
    assert.equal(await page.getAttribute('#amount', 'aria-invalid'), 'false');
    await page.press('#use-inputs', 'Enter');
    await page.press('#run', 'Enter');
    await waitPhase(page, 'review');
    assert.equal(await top('#run'), initialTop);
    assert.equal(await receipt(), '0');
    assert.equal(await page.textContent('#record'), 'No action executed.');
    await page.press('#run', 'Enter');
    await waitPhase(page, 'complete');
    assert.equal(await receipt(), '1');
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    assert.deepEqual(pageErrors, []);

    await checkApprovalGestures(page, url);
    await checkForm(page, url);
    await page.press('#check', 'Enter');
    assert.equal(await page.getAttribute('#outcome', 'role'), 'status');
    assert.ok(await page.textContent('#outcome'));
    assert.equal((await focus(page)).id, 'inspect');
    await page.keyboard.press('Tab');
    assert.equal((await focus(page)).id, 'try-policy');
    await page.keyboard.press('Enter');
    await page.waitForURL(new URL('policy.html', url).href);
    await page.waitForSelector('#change');
    assert.equal(await page.getAttribute('#rule', 'data-state'), 'good');
    await page.press('#change', 'Enter');
    assert.match(await page.textContent('#confirmation'), /No consent/);
    assert.equal(await page.getAttribute('#rule', 'data-state'), 'error');
    assert.match(await page.textContent('#format'), /Valid/);
    await page.press('#change', 'Enter');
    assert.equal(await page.getAttribute('#rule', 'data-state'), 'good');
    for (const width of [1280, 640, 390, 320]) {
      await page.setViewportSize({ width, height: 850 });
      await checkExample(page);
    }
    assert.equal((await focus(page)).id, 'get-starter');
    assert.equal(await page.locator('a[download]').first().isVisible(), false);
    await page.keyboard.press('Enter');
    assert.equal(await page.isVisible('#starter pre'), false);
    await page.press('#commands summary', 'Enter');
    assert.ok(await page.isVisible('#starter pre'));
    for (const name of ['preferences.json', 'action.test.mjs']) {
      const pending = page.waitForEvent('download');
      await page.click(`a[download][href$="${name}"]`);
      const file = await pending;
      assert.equal(file.suggestedFilename(), name);
      assert.deepEqual(await readFile(await file.path()), await readFile(new URL('../examples/ci/' + name, import.meta.url)));
    }

    await page.press('#again', 'Enter');
    assert.equal((await focus(page)).id, 'change');
    assert.equal(await page.isVisible('#starter pre'), false);
    await page.keyboard.press('Enter');
    assert.equal(await page.getAttribute('#rule', 'data-state'), 'error');

    // A stale sample must never show a successful simulation.
    const starterUrl = new URL('examples/ci/preferences.json', url).href;
    await page.route(starterUrl, async route => {
      const sample = await (await route.fetch()).json();
      sample.ports[0].confirmation = 'none';
      await route.fulfill({ json: sample });
    });
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#reason').textContent.includes('Reload'));
    assert.equal(await page.isVisible('#change'), false);
    assert.equal(await page.textContent('#rule'), '');
    await page.unroute(starterUrl);

    await page.goto(new URL('form.html', url).href);
    await page.press('.next summary', 'Enter');
    await page.press('#other-sample', 'Enter');
    await page.waitForURL(new URL('form.html?sample=profile', url).href);
    await page.waitForSelector('#check');
    assert.match(await page.textContent('#omissions'), /user\[name\].*fullName/);
    assert.match(await page.textContent('#omissions'), /destination/);
    assert.equal(await page.isVisible('#fields'), false);
    await page.press('#field-count', 'Enter');
    assert.ok(await page.isVisible('#fields'));
    assert.equal(await page.locator('#fields li').count(), 2);
    await page.press('#field-count', 'Enter');
    await page.press('#check', 'Enter');
    assert.equal(await page.textContent('#positive-result'), 'Accepted');
    assert.match(await page.textContent('#negative-result'), /Rejected.*fullName/);
    assert.equal(await page.isVisible('#try-policy'), false);
    await page.press('#inspect', 'Enter');
    assert.deepEqual(JSON.parse(await page.textContent('#tool')).inputSchema.required, ['email', 'fullName']);
    await page.keyboard.press('Escape');
    await page.press('.next summary', 'Enter');
    await page.press('a[href="./invoice.html"]', 'Enter');
    await page.waitForURL(new URL('invoice.html', url).href);
    await page.waitForSelector('#advance');
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
      for (const kind of ['write', 'payment']) {
        await checkExample(page);
        assert.equal(await page.textContent('#approval'), 'Owner confirmation required');
        if (kind === 'write') await page.press('#evidence summary', 'Enter');
        await page.press('[aria-controls="markup"]', 'Enter');
        assert.ok((await page.textContent('#markup')).includes(await page.textContent('#label')));
        await page.press('[aria-controls="schema"]', 'Enter');
        const draft = JSON.parse(await page.textContent('#schema'));
        assert.equal(draft.revision, 'inferred/1');
        assert.equal(draft.ports[0].kind, kind);
        assert.equal(draft.ports[0].confirmation, 'owner');
        assert.equal(await page.locator('#evidence pre:visible').count(), 1);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (width === 320) assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
        await page.press('#advance', 'Enter');
      }
      assert.equal(await page.isVisible('#schema'), false);
      assert.equal(await page.textContent('#verdict'), 'Prices disagree');
    }
    await page.goto(new URL('form.html', url).href);
    await page.press('.next summary', 'Enter');
    await page.press('a[href="./invoice.html?sample=shop"]', 'Enter');
    await page.waitForURL(new URL('invoice.html?sample=shop', url).href);
    await page.waitForSelector('#advance');
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
      await page.press('#evidence summary', 'Enter');
      const original = await page.textContent('#markup');
      assert.equal(await page.textContent('#approval'), 'User confirmation required');
      await page.press('#advance', 'Enter');
      assert.equal(await page.textContent('#markup'), original.replace('Review cart', 'Buy'));
      assert.equal(await page.textContent('#approval'), 'Owner confirmation required');
      assert.match(await page.textContent('#explanation'), /price is unknown/);
      await checkExample(page);
      await page.press('[aria-controls="schema"]', 'Enter');
      const { ports } = JSON.parse(await page.textContent('#schema'));
      assert.deepEqual(ports.map(port => [port.id, port.kind, port.confirmation]), [['place-order', 'payment', 'owner']]);
      assert.deepEqual(Object.keys(ports[0].parameters.properties), ['qty']);
      assert.equal(await page.locator('#evidence pre:visible').count(), 1);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width === 320) assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
      await page.press('#advance', 'Enter');
      const competing = JSON.parse(await page.textContent('#schema')).ports;
      assert.deepEqual(competing.map(port => [port.kind, port.confirmation]), [['write', 'owner']]);
      assert.match(await page.textContent('#markup'), /Get a quote/);
      assert.equal(await page.getAttribute('#scene-result', 'data-state'), 'error');
      assert.equal(await page.textContent('#approval'), 'Owner confirmation required');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (width === 320) assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
      await page.press('#advance', 'Enter');
      assert.equal(await page.isVisible('#schema'), false);
      assert.equal(await page.textContent('#markup'), original);
      assert.equal((await focus(page)).id, 'advance');
    }
    await page.press('.try-link', 'Enter');
    await page.waitForURL(new URL('form.html?sample=shop', url).href);
    await page.waitForSelector('#check');
    const shopHtml = await readFile(new URL('../examples/corpus/shop/page.html', import.meta.url), 'utf8');
    assert.equal(await page.inputValue('#source'), shopHtml.replaceAll('\r\n', '\n'));
    assert.equal(await page.locator('form').count(), 0);
    assert.deepEqual(await page.locator('#ports option').allTextContents(), ['newsletter', 'place-order', 'search']);
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
      assert.equal(await page.inputValue('#ports'), 'place-order');
      assert.match(await page.textContent('#policy'), /payment.*Owner confirmation/);
      assert.match(await page.textContent('#omissions'), /hidden item/);
      await page.press('#field-count', 'Enter');
      assert.match(await page.innerText('#fields'), /qty.*number.*required/);
      assert.match(await page.innerText('#fields'), /omitted hidden inputs/);
      await page.press('#field-count', 'Enter');
      assert.deepEqual(JSON.parse(await page.inputValue('#positive')), { qty: 1 });
      assert.deepEqual(JSON.parse(await page.inputValue('#negative')), { qty: '1' });
      await page.press('#check', 'Enter');
      assert.equal(await page.textContent('#positive-result'), 'Accepted');
      assert.match(await page.textContent('#negative-result'), /Rejected.*qty/);
      assert.equal((await focus(page)).id, 'outcome');
      await page.press('#inspect', 'Enter');
      assert.equal(JSON.parse(await page.textContent('#tool')).name, 'place_order');
      await page.press('[aria-controls="panel"]', 'Enter');
      const contract = await page.textContent('#panel');
      assert.deepEqual(JSON.parse(contract).ports.map(p => p.id), ['newsletter', 'place-order', 'search']);
      assert.doesNotMatch(contract, /demo-1|sku|checkout|sign-in/);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.keyboard.press('Escape');
      assert.equal((await focus(page)).id, 'inspect');
      for (const id of ['search', 'newsletter']) {
        await page.selectOption('#ports', id);
        assert.equal(await page.textContent('#outcome'), '');
        assert.equal(await page.textContent('#omissions'), '');
        assert.equal(JSON.parse(await page.textContent('#tool')).name, id);
        await page.press('#check', 'Enter');
        assert.equal(await page.isVisible('#try-policy'), false);
      }
      await page.selectOption('#ports', 'place-order');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.press('#editor summary', 'Enter');
    await page.fill('#source', shopHtml.replace('>Buy<', '><span>Buy</span><'));
    assert.equal(await page.isVisible('#check'), false);
    await page.press('#review', 'Enter');
    await page.waitForSelector('#ports');
    assert.equal(await page.inputValue('#ports'), '');
    await page.selectOption('#ports', 'place-order');
    assert.match(await page.innerText('#omissions'), /omitted hidden inputs/);
    await page.press('#editor summary', 'Enter');
    await page.press('#restore', 'Enter');
    await page.waitForSelector('#check');
    assert.equal(await page.inputValue('#ports'), 'place-order');
    await page.goto(new URL('form.html', url).href);
    await page.press('.next summary', 'Enter');
    await page.press('a[href="./choices.html"]', 'Enter');
    await page.waitForURL(new URL('choices.html', url).href);
    await page.waitForSelector('#advance');
    for (const width of [1280, 390, 320]) {
      await page.emulateMedia({ reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
      await page.setViewportSize({ width, height: 844 });
      assert.equal(await page.textContent('#verdict'), 'Accepted');
      assert.equal(await page.isVisible('#schema'), false);
      await page.press('#advance', 'Enter');
      assert.equal(await page.textContent('#verdict'), 'Rejected');
      await checkExample(page);
      await page.press('#evidence summary', 'Enter');
      if (width === 320) assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
      const request = await page.textContent('#request');
      assert.deepEqual(await page.locator('.topics span').allTextContents(), JSON.parse(request).topic);
      for (const id of ['request', 'markup', 'schema']) {
        await page.press(`#evidence [aria-controls="${id}"]`, 'Enter');
        assert.equal(await page.locator('#evidence pre:visible').count(), 1);
        assert.ok(await page.isVisible('#' + id));
      }
      assert.equal(JSON.parse(await page.textContent('#schema')).properties.topic.type, 'string');
      await page.press('#advance', 'Enter');
      assert.equal(await page.textContent('#request'), request);
      assert.equal(await page.textContent('#verdict'), 'Accepted');
      assert.deepEqual(JSON.parse(await page.textContent('#schema')).properties.topic, { type: 'array', items: { type: 'string' } });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
      await page.press('#advance', 'Enter');
      assert.equal((await focus(page)).id, 'advance');
      assert.equal(await page.isVisible('#extra'), false);
    }

    // Film playback, disclosure and reduced-motion primitives.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const filmUrl = new URL('index.html', url).href;
    await page.goto(filmUrl);
    await page.waitForFunction(() => document.querySelectorAll('#film .scene').length === 3);
    const initialFilm = await filmState(page);
    assert.equal(initialFilm.scenes, 3);
    assert.equal(initialFilm.described, true);
    assert.equal(initialFilm.label, 'Pause animation');
    assert.equal(initialFilm.paused, false);
    assert.equal(initialFilm.hidden, true);
    assert.equal(initialFilm.expanded, 'false');

    assert.equal(await page.locator('.scene:visible').count(), 3);
    await page.click('#playback');
    for (const width of [640, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      for (const [index, id] of ['signin', 'payment', 'settings'].entries()) {
        await page.locator('#chapters button').nth(index).press('Enter');
        assert.equal(await page.locator('.scene:visible').count(), 1);
        const scene = await page.locator('.scene.' + id).boundingBox();
        assert.ok(scene && scene.y + scene.height <= (await page.locator('.transport').boundingBox()).y);
        assert.ok((await filmState(page)).paused);
      }
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.click('#playback');
    await page.locator('#playback').focus();
    await page.keyboard.press('Enter');
    assert.equal((await filmState(page)).label, 'Play animation');
    assert.equal((await filmState(page)).paused, true);
    await page.keyboard.press('Enter');
    assert.equal((await filmState(page)).label, 'Pause animation');
    assert.equal((await filmState(page)).paused, false);

    await page.locator('#info').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.querySelector('#demo-details').hidden), false);
    assert.equal(await page.getAttribute('#info', 'aria-expanded'), 'true');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.querySelector('#demo-details').hidden), true);
    assert.equal(await page.getAttribute('#info', 'aria-expanded'), 'false');
    assert.equal((await filmState(page)).paused, true);

    await page.locator('#replay').focus();
    await page.keyboard.press('Enter');
    const replayed = await filmState(page);
    assert.equal(replayed.paused, false);
    assert.equal(replayed.label, 'Pause animation');
    assert.equal(replayed.phase, '0');

    // Film tab order and focus outlines.
    await page.goto(filmUrl);
    await page.waitForFunction(() => document.querySelectorAll('#film .scene').length === 3);
    const filmTabOrder = [];
    for (let index = 0; index < 6; index++) {
      await page.keyboard.press('Tab');
      filmTabOrder.push(await page.evaluate(() => {
        const element = document.activeElement;
        const style = getComputedStyle(element);
        return {
          label: element.getAttribute('aria-label') || (element.textContent || '').trim() || element.id,
          outline: `${style.outlineStyle} ${style.outlineWidth}`,
        };
      }));
    }
    assert.deepEqual(filmTabOrder.map(entry => entry.label), [
      'Hardwire home', 'Try it', 'Pause animation', 'Replay animation', 'About this illustration', 'Hardwire on GitHub',
    ]);
    assert.ok(filmTabOrder.every(entry => entry.outline === 'solid 2px'), JSON.stringify(filmTabOrder));

    // Reduced motion starts on the frozen result, and replay stays paused.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(filmUrl);
    await page.waitForFunction(() => document.querySelectorAll('#film .scene').length === 3);
    const reducedFilm = await filmState(page);
    assert.equal(reducedFilm.label, 'Play animation');
    assert.equal(reducedFilm.paused, true);
    assert.equal(reducedFilm.phase, '3');
    await page.locator('#replay').focus();
    await page.keyboard.press('Enter');
    const reducedReplay = await filmState(page);
    assert.equal(reducedReplay.paused, true);
    assert.equal(reducedReplay.phase, '3');

    await checkPhone(browser, url);
    await checkMeasurement(page, url);
    await checkPilot(page, url);
    assert.deepEqual(pageErrors, []);
    console.log('Browser playground check passed: tab order, focus, experiment journeys and dialog, form review, team rule and downloads, checkout measurement and exports, film playback and disclosure, reduced motion, touch navigation and phone rotation.');
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
