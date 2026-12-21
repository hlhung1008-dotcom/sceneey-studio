import puppeteer from 'puppeteer-core';
const [lang, out, ...paths] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const p of paths) {
  const mob = p.startsWith('/m');
  const page = await browser.newPage();
  await page.setViewport(mob ? { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { width: 1440, height: 900 });
  await page.evaluateOnNewDocument((l) => { localStorage.setItem('sv-lang', l); }, lang);
  await page.goto('http://localhost:8787' + p + (p.includes('?') ? '&' : '?') + 'stay', { waitUntil: 'networkidle0', timeout: 30000 }).catch(e => console.error(e.message));
  await new Promise(r => setTimeout(r, 2500));
  const name = out + '/' + lang + '_' + p.replace(/[^a-z0-9]+/gi, '_') + '.jpg';
  await page.screenshot({ path: name, type: 'jpeg', quality: 70 });
  const miss = await page.evaluate(() => window.SV_i18nMissing ? window.SV_i18nMissing() : []);
  console.log(name, JSON.stringify(miss).slice(0, 300));
  await page.close();
}
await browser.close();
