/* global process */
// Production bundle, real handler, isolated synthetic Firestore. Never posts to a live service.
import assert from 'node:assert/strict';
import { preview } from 'vite';
import puppeteer from 'puppeteer-core';
import { createChecklistHandler } from '../api/_lib/handlers/municipal-checklists.js';
import { testDatabase, invoke } from './municipalChecklistFixture.js';

const db = testDatabase();
const handler = createChecklistHandler({ getDb: async () => db });
const server = await preview({ preview: { host: '127.0.0.1', port: 42853, strictPort: true } });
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
    if (new URL(req.url()).pathname !== '/api/municipal-checklists') return req.continue();
    const { code, payload } = await invoke(handler, req.postData());
    await req.respond({ status: code, contentType: 'application/json', body: JSON.stringify(payload) });
  });
  const root = '.mcl-directory ';
  const wait = text => page.waitForFunction(t => document.querySelector('.mcl-directory')?.innerText.includes(t), {}, text);
  const press = async selector => {
    await page.focus(root + selector);
    await page.keyboard.press('Enter');
  };
  const check = async () => {
    for (const width of [320, 768, 1280]) {
      await page.setViewport({ width, height: 850 });
      const overflow = await page.evaluate(() => Math.max(
        document.documentElement.scrollWidth - innerWidth,
        ...Array.from(document.querySelectorAll('.mcl-directory, .mcl-directory li'), el => el.scrollWidth - el.clientWidth),
      ));
      assert.ok(overflow <= 1, 'Overflow at ' + width);
    }
  };
  await page.goto('http://127.0.0.1:42853/learn/municipal-document-checklists', { waitUntil: 'domcontentloaded' });
  await wait('6 checklists');
  await check();
  await page.setViewport({ width: 320, height: 760 });
  await page.type(root + 'input[type=search]', 'synthetic unmatched query');
  await wait('No matching');
  await press('button');
  await page.select(root + '.mcl-filters select', 'New Delhi');
  await press('.mcl-results button');
  await page.waitForSelector(root + 'article section button:enabled');
  await press('article section button');
  await wait('Choose a correction reason.');
  await page.focus(root + 'input[type=checkbox]');
  await page.keyboard.press('Space');
  await page.select(root + 'article select', 'format');
  await page.setOfflineMode(true);
  await wait('Offline.');
  assert.ok(await page.$eval('.mcl-directory article section button', el => el.disabled));
  await page.setOfflineMode(false);
  await page.waitForSelector(root + 'article section button:enabled');
  await wait('Draft correction');
  await wait('1 of 4 marked ready');
  await press('article section button');
  await wait('Correction submitted for site review');
  assert.equal(db.rows.size, 2);
  await check();
  await page.emulateMediaType('print');
  assert.equal(await page.$eval(root + 'article section', el => el.offsetHeight), 0);
  assert.ok(await page.$eval(root + '.mcl-source', el => el.offsetHeight > 0));
  console.log('Keyboard, empty search, invalid correction, offline recovery, submission, print and 320/768/1280 px passed.');
} finally {
  await browser?.close();
  server.httpServer.close();
}
