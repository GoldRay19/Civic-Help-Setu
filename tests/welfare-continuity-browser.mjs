/* global process */
// Production bundle, real handler, isolated synthetic Firestore. Never posts to a live service.
import assert from 'node:assert/strict';
import { preview } from 'vite';
import puppeteer from 'puppeteer-core';
import { createContinuityHandler } from '../api/_lib/handlers/welfare-continuity.js';
import { testDatabase, invoke } from './municipalChecklistFixture.js';

const db = testDatabase();
const handler = createContinuityHandler({ getDb: async () => db });
const server = await preview({ preview: { host: '127.0.0.1', port: 45237, strictPort: true } });
let browser;
try {
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.setRequestInterception(true);
  page.on('request', async req => {
    if (new URL(req.url()).pathname !== '/api/welfare-continuity') return req.continue();
    const { code, payload } = await invoke(handler, req.postData());
    await req.respond({ status: code, contentType: 'application/json', body: JSON.stringify(payload) });
  });
  const root = '.wc-planner ';
  const wait = text => page.waitForFunction(t => document.querySelector('.wc-planner')?.innerText.includes(t), {}, text);
  const press = async selector => {
    await page.focus(root + selector);
    await page.keyboard.press('Enter');
  };
  const check = async () => {
    for (const width of [320, 768, 1280]) {
      await page.setViewport({ width, height: 850 });
      const overflow = await page.evaluate(() => Math.max(
        document.documentElement.scrollWidth - innerWidth,
        ...Array.from(document.querySelectorAll('.wc-planner, .wc-planner article, .wc-planner section'), el => el.scrollWidth - el.clientWidth),
      ));
      assert.ok(overflow <= 1, 'Overflow at ' + width);
    }
  };
  await page.goto('http://127.0.0.1:45237/learn/welfare-continuity', { waitUntil: 'domcontentloaded' });
  await wait('Choose your move');
  await page.select(root + '.wc-intro select', 'Delhi');
  await page.select(root + '.wc-intro label:last-child select', 'Delhi');
  await wait('Choose two different');
  await page.select(root + '.wc-intro label:last-child select', 'Maharashtra');
  await page.waitForSelector(root + 'article details');
  await check();
  await page.setViewport({ width: 320, height: 760 });
  await page.type(root + 'input[type=search]', 'synthetic unmatched');
  await wait('No matching');
  await press('section[aria-labelledby=wc-results] button');
  await page.type(root + 'input[type=search]', 'One Nation');
  await wait('1 matching service');
  await press('.wc-cards article button[aria-label]');
  await wait('1 service in your plan');
  await press('.wc-cards details:last-child summary');
  await press('.wc-cards details:last-child button');
  await wait('Report recorded');
  assert.equal(db.rows.size, 2);
  await page.setOfflineMode(true);
  await wait('Offline.');
  await page.focus(root + '.wc-plan fieldset input');
  await page.keyboard.press('Space');
  await check();
  await page.emulateMediaType('print');
  assert.equal(await page.$eval(root + 'pre', el => el.offsetHeight), 0);
  await page.emulateMediaType('screen');
  await page.focus(root + '.wc-plan > label input');
  await page.keyboard.press('Space');
  await page.evaluate(() => {
    HTMLAnchorElement.prototype.click = function () {
      window.testDownload = fetch(this.href).then(r => r.json());
    };
  });
  await press('.wc-plan > button:last-child');
  const saved = await page.evaluate(() => window.testDownload);
  assert.deepEqual(saved.items[0].checked, ['address']);
  assert.match(saved.items[0].reference, /pib.gov.in/);
  await page.emulateMediaType('print');
  assert.equal(await page.$eval(root + 'form', el => el.offsetHeight), 0);
  assert.ok(await page.$eval(root + 'pre', el => el.offsetHeight > 0));
  await page.emulateMediaType('screen');
  await page.setOfflineMode(false);
  await page.waitForSelector(root + '.wc-cards article details:last-child');
  await wait('Correction requested');
  await press('.wc-intro > button');
  await press('.wc-intro [role=alert] button');
  await press('.wc-intro details summary');
  await page.$eval(root + 'input[type=file]', (input, plan) => {
    const files = new DataTransfer();
    files.items.add(new File([JSON.stringify(plan)], 'plan.json', { type: 'application/json' }));
    input.files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, saved);
  await wait('Private plan restored');
  assert.equal(await page.$eval(root + '.wc-plan fieldset input', el => el.checked), true);
  assert.equal(await page.$eval(root + '.wc-plan > button:last-child', el => el.disabled), true);
  console.log('Keyboard, validation, empty search, corrections, offline, export, restore, print and 320/768/1280px passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
