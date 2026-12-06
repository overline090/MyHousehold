// Rend les maquettes : 1280 × 800 pour le site, 390 × 844 pour les pages
// du téléphone (« p… »), et signale tout débordement. La colonne du
// milieu de l'éditeur défile : elle peut être plus longue que l'écran.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const navigateur = await chromium.launch();
  const sortie = path.join(__dirname, 'png');
  fs.mkdirSync(sortie, { recursive: true });
  for (const f of fs.readdirSync(__dirname).filter((x) => x.endsWith('.html')).sort()) {
    const tel = f.startsWith('p');
    const page = await navigateur.newPage({
      viewport: tel ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      deviceScaleFactor: tel ? 2 : 1.5,
    });
    await page.goto('file://' + path.join(__dirname, f));
    await page.waitForLoadState('networkidle');
    const deborde = await page.evaluate(() =>
      [...document.querySelectorAll('.page, main, .col-g, .camera')].some((e) => e.scrollHeight > e.clientHeight + 4 || e.scrollWidth > e.clientWidth + 4),
    );
    await page.screenshot({ path: path.join(sortie, f.replace('.html', '.png')) });
    await page.close();
    console.log(f, deborde ? '⚠ déborde' : '');
  }
  await navigateur.close();
})();
