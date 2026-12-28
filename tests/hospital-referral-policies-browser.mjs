/* global process */
import assert from 'node:assert/strict';
import { preview } from 'vite';
import puppeteer from 'puppeteer-core';
import { createReferralHandler } from '../api/_lib/handlers/hospital-referral-policies.js';
import { invoke, testDatabase } from './municipalChecklistFixture.js';

// Production bundle with the real review handler backed by synthetic data.
const db = testDatabase();
const handler = createReferralHandler({ getDb: async () => db });
const server = await preview({ preview: { port: 45602, host: '127.0.0.1', strictPort: true } });
let browser;
try {
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  const payloads = [];
  await page.setRequestInterception(true);
  page.on('request', async req => {
    if (new URL(req.url()).pathname !== '/api/hospital-referral-policies') return req.continue();
    if (req.postData()) payloads.push(JSON.parse(req.postData()));
    const { code, payload } = await invoke(handler, req.postData());
    await req.respond({ status: code, contentType: 'application/json', body: JSON.stringify(payload) });
  });
  const wait = text => page.waitForFunction(t => document.querySelector('.hrp')?.innerText.includes(t), {}, text);
  const press = async (selector, key = 'Enter') => {
    await page.focus('.hrp ' + selector);
    await page.keyboard.press(key);
  };
  await page.setViewport({ width: 320, height: 740 });
  await page.goto('http://127.0.0.1:45602/learn/hospital-referral-policies', { waitUntil: 'domcontentloaded' });
  await wait('Source reviews loaded');
  await page.type('.hrp input[type=search]', 'unmatched synthetic query');
  await wait('No matching publications');
  await press('section .hrp-secondary');
  assert.ok(await page.$eval('.hrp input[type=search]', el => el === document.activeElement));
  await page.select('.hrp select', 'Assam');
  await wait('1 publication');
  assert.equal(await page.$$eval('.hrp article', els => els.length), 1);
  await press('article > button');
  await page.waitForSelector('#prep-title:focus');
  await press('.hrp-prep input', 'Space');
  await wait('1 of 5');
  await press('article summary');
  await page.select('.hrp article select', 'conflict');
  await press('article details button');
  await wait('Flag recorded');
  assert.deepEqual(payloads, [{ id: 'kmch-charter', action: 'submit', reason: 'conflict', revision: 0, version: 1 }]);
  await wait('Guidance paused');
  await page.setOfflineMode(true);
  await wait('Offline.');
  await press('section .hrp-secondary');
  for (const width of [320, 768, 1280]) {
    await page.setViewport({ width, height: 850 });
    const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth,
      ...Array.from(document.querySelectorAll('.hrp, .hrp section, .hrp article'), el => el.scrollWidth - el.clientWidth)));
    assert.ok(overflow <= 1, 'Overflow at ' + width);
  }
  await page.emulateMediaType('print');
  assert.ok(await page.$eval('.hrp-prep', el => el.offsetHeight > 0));
  assert.equal(await page.$eval('.hrp article', el => el.offsetHeight), 0);
  await page.emulateMediaType('screen');
  await press('.hrp-prep .hrp-secondary');
  assert.equal(await page.$('.hrp-prep'), null);
  await page.setOfflineMode(false);
  await wait('Source reviews loaded');
  await wait('Conflicting guidance reported');
  console.log('Keyboard, filtering, local preparation, conflict report, reconnect, print and 320/768/1280px passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
