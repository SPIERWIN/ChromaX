// Fabrique le guide PDF depuis guide.html. Demande Playwright et la police Inter.
const { chromium } = require('playwright');
const { join } = require('path');
const { pathToFileURL } = require('url');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(pathToFileURL(join(__dirname, 'guide.html')).href);
  const overflow = await page.$$eval('.page', all => all.filter(p => p.scrollHeight > p.clientHeight
    || [...p.children].some(c => !c.classList.contains('num') && c.getBoundingClientRect().bottom > p.getBoundingClientRect().bottom - 68)).map(p => p.id || 'couverture'));
  if (overflow.length) throw new Error(`Page trop remplie : ${overflow.join(', ')}`);
  await page.pdf({ path: join(__dirname, 'ChromaX-Guide-utilisateur-FR.pdf'), preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  await browser.close();
})().catch(error => { console.error(error.message); process.exit(1); });
