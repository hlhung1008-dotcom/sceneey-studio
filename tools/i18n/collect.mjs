import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
const B = 'http://localhost:8787';
const chars = JSON.parse(fs.readFileSync((process.env.LIVE || new URL('./live/', import.meta.url).pathname) + 'chars.json')).data.map(c => c.id);
const stories = JSON.parse(fs.readFileSync((process.env.LIVE || new URL('./live/', import.meta.url).pathname) + 'stories.json')).data.map(s => s.id);
const base = ['/', '/news', '/world', '/characters', '/story', '/gallery', '/qa', '/armentary', '/maroplis', '/wujie', ...chars.map(c => '/c/' + c), ...stories.map(s => '/story/' + s)];
const lang = process.argv[2] || 'en'; const clickAll = process.argv[3] !== 'noclick';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--lang=zh-TW'] });
const all = new Set();
for (const mob of [false, true]) for (const p of base) {
  const page = await browser.newPage();
  await page.setViewport(mob ? { width: 390, height: 844, isMobile: true, hasTouch: true } : { width: 1440, height: 900 });
  page.on('dialog', d => d.dismiss());
  await page.evaluateOnNewDocument((l) => { localStorage.setItem('sv-lang', l); }, lang);
  const url = B + (mob ? (p === '/' ? '/m/' : '/m' + p) : p) + '?stay';
  try { await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 }); } catch (e) { console.error('goto', url, e.message); }
  await new Promise(r => setTimeout(r, 800));
  if (clickAll) {
    const n = await page.evaluate(() => document.querySelectorAll('button, select').length);
    for (let i = 0; i < Math.min(n, 120); i++) {
      try {
        await page.evaluate((i) => { const b = document.querySelectorAll('button, select')[i]; if (!b) return; if (b.tagName === 'SELECT') { [...b.options].forEach(o => o.textContent); return; } if (/送出|發布|刪除|儲存|svl/.test(b.textContent + b.className)) return; b.click(); }, i);
        await new Promise(r => setTimeout(r, 120));
        if (page.url().replace(/\?.*/, '') !== url.replace(/\?.*/, '')) { await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 }); }
        const m = await page.evaluate(() => window.SV_i18nMissing ? window.SV_i18nMissing() : []); m.forEach(x => all.add(x));
      } catch (e) { }
    }
  }
  const m = await page.evaluate(() => window.SV_i18nMissing ? window.SV_i18nMissing() : []); m.forEach(x => all.add(x));
  console.error(url, all.size);
  await page.close();
}
await browser.close();
fs.writeFileSync(process.argv[4] || '/tmp/missing.json', JSON.stringify([...all].sort(), null, 1));
