/* global process */
// Production bundle, real handler, isolated synthetic Firestore. Never posts to a live service.
import assert from 'node:assert/strict';
import { preview } from 'vite';
import puppeteer from 'puppeteer-core';
import { createCertificateHandler } from '../api/_lib/handlers/building-certificates.js';
import { testDatabase, invoke } from './municipalChecklistFixture.js';

const db = testDatabase();
const handler = createCertificateHandler({ getDb: async () => db });
const server = await preview({ preview: { host: '127.0.0.1', port: 44336, strictPort: true } });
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
    if (new URL(req.url()).pathname !== '/api/building-certificates') return req.continue();
    const { code, payload } = await invoke(handler, req.postData());
    await req.respond({ status: code, contentType: 'application/json', body: JSON.stringify(payload) });
  });
  const root = '.bc-navigator ';
  const wait = text => page.waitForFunction(t => document.querySelector('.bc-navigator')?.innerText.includes(t), {}, text);
  const press = async selector => {
    await page.focus(root + selector);
    await page.keyboard.press('Enter');
  };
  const check = async () => {
    for (const width of [320, 768, 1280]) {
      await page.setViewport({ width, height: 850 });
      const overflow = await page.evaluate(() => Math.max(
        document.documentElement.scrollWidth - innerWidth,
        ...Array.from(document.querySelectorAll('.bc-navigator, .bc-navigator article, .bc-navigator section'), el => el.scrollWidth - el.clientWidth),
      ));
      assert.ok(overflow <= 1, 'Overflow at ' + width);
    }
  };
  await page.goto('http://127.0.0.1:44336/learn/building-certificate-verification', { waitUntil: 'domcontentloaded' });
  await wait('Matching sources');
  await page.waitForSelector(root + 'article details');
  await check();
  await page.setViewport({ width: 320, height: 760 });
  await page.type(root + 'input[type=search]', 'synthetic unmatched query');
  await wait('No matches');
  await press('section button');
  await page.select(root + '.bc-intro select', 'Mira Bhayandar');
  await page.type(root + 'input[type=search]', 'partial');
  await wait('Matching sources · 1');
  await press('article summary');
  await press('article button');
  await wait('Site report recorded');
  assert.equal(db.rows.size, 2);
  await press('section button');
  await page.select(root + '.bc-private select', 'OCCUPANCY_CERTIFICATE');
  await page.select(root + '.bc-private .bc-grid label:nth-child(4) select', 'limited');
  await wait('Ask the office to clarify');
  await page.select(root + '.bc-intro select', 'Kolkata');
  await wait('Clear worksheet and change');
  await press('.bc-intro [role=alert] button:last-child');
  await page.setOfflineMode(true);
  await wait('Offline.');
  await page.$eval(root + 'input[type=date]', el => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '2024-02-29');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await press('form button');
  await wait('Entries recorded');
  await check();
  assert.equal(await page.$eval(root + '.bc-export button', el => el.disabled), true);
  await page.emulateMediaType('print');
  assert.equal(await page.$eval(root + 'pre', el => el.offsetHeight), 0);
  await page.emulateMediaType('screen');
  await page.focus(root + '.bc-export input');
  await page.keyboard.press('Space');
  await page.evaluate(() => {
    HTMLAnchorElement.prototype.click = function () {
      window.testDownload = fetch(this.href).then(r => r.text());
    };
  });
  await press('.bc-export button:last-child');
  const summary = await page.evaluate(() => window.testDownload);
  assert.match(summary, /2024-02-29/);
  assert.match(summary, /Partial or unclear/);
  assert.match(summary, /mbmc.gov.in/);
  assert.doesNotMatch(summary, /kmcgov.in/);
  await page.emulateMediaType('print');
  assert.equal(await page.$eval(root + 'form', el => el.offsetHeight), 0);
  assert.ok(await page.$eval(root + 'pre', el => el.offsetHeight > 0));
  await page.emulateMediaType('screen');
  await press('.bc-intro button');
  await wait('भवन प्रमाणपत्र की जाँच');
  await check();
  await page.setOfflineMode(false);
  await page.waitForSelector(root + 'article details');
  console.log('Keyboard, reviews, offline, jurisdiction, Hindi, download, print and 320/768/1280px passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
