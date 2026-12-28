/* global process */
// Production bundle, real handler, isolated synthetic Firestore. Never posts to a live service.
import assert from 'node:assert/strict';
import { preview } from 'vite';
import puppeteer from 'puppeteer-core';
import { createAcquisitionHandler } from '../api/_lib/handlers/land-acquisition.js';
import { testDatabase, invoke } from './municipalChecklistFixture.js';

const db = testDatabase();
const handler = createAcquisitionHandler({ getDb: async () => db });
const server = await preview({ preview: { host: '127.0.0.1', port: 44337, strictPort: true } });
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
    if (new URL(req.url()).pathname !== '/api/land-acquisition') return req.continue();
    const { code, payload } = await invoke(handler, req.postData());
    await req.respond({ status: code, contentType: 'application/json', body: JSON.stringify(payload) });
  });
  const root = '.la-planner ';
  const wait = text => page.waitForFunction(t => document.querySelector('.la-planner')?.innerText.includes(t), {}, text);
  const press = async selector => {
    await page.focus(root + selector);
    await page.keyboard.press('Enter');
  };
  const check = async () => {
    for (const width of [320, 768, 1280]) {
      await page.setViewport({ width, height: 850 });
      const overflow = await page.evaluate(() => Math.max(
        document.documentElement.scrollWidth - innerWidth,
        ...Array.from(document.querySelectorAll('.la-planner, .la-planner section, .la-planner article'), el => el.scrollWidth - el.clientWidth),
      ));
      assert.ok(overflow <= 1, 'Overflow at ' + width);
    }
  };
  await page.goto('http://127.0.0.1:44337/learn/land-acquisition-planner', { waitUntil: 'domcontentloaded' });
  await wait('Matching sources');
  await page.waitForSelector(root + 'article details');
  await check();
  await page.setViewport({ width: 320, height: 760 });
  await page.type(root + 'input[type=search]', 'synthetic unmatched query');
  await wait('No matches');
  await press('section button');
  await press('article summary');
  await press('article button');
  await wait('Site review updated');
  assert.equal(db.rows.size, 2);
  await page.setOfflineMode(true);
  await wait('Offline.');
  await page.select(root + '.la-inputs select', 'Nashik, Maharashtra');
  await page.select(root + 'form label:last-child select', 'nashik-laq-29-2026');
  await page.$eval(root + 'input[type=date]', el => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '2024-02-29');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.type(root + 'form input[maxlength="3"]', 'X23');
  await press('form button');
  await wait('Events recorded');
  await check();
  assert.equal(await page.$eval(root + '.la-export button', el => el.disabled), true);
  await page.focus(root + '.la-export input');
  await page.keyboard.press('Space');
  await page.evaluate(() => {
    HTMLAnchorElement.prototype.click = function () {
      window.testDownload = fetch(this.href).then(r => r.text());
    };
  });
  await press('.la-export button:last-child');
  const summary = await page.evaluate(() => window.testDownload);
  assert.match(summary, /2024-02-29/);
  assert.match(summary, /nashik.gov.in/);
  assert.doesNotMatch(summary, /X23|pune.gov.in|Adgaon/);
  await page.emulateMediaType('print');
  assert.equal(await page.$eval(root + '.la-inputs', el => el.offsetHeight), 0);
  assert.ok(await page.$eval(root + 'pre', el => el.offsetHeight > 0));
  await page.emulateMediaType('screen');
  await press('.la-intro button');
  await wait('भूमि अधिग्रहण योजना');
  await check();
  await page.setOfflineMode(false);
  await page.waitForSelector(root + 'article details');
  console.log('Review, keyboard, offline, mobile, Hindi, masked download and print checks passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
