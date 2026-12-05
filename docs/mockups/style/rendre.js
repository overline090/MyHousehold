// Rend les maquettes de style en 1280 × 800.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
(async () => {
  const nav = await chromium.launch();
  fs.mkdirSync(path.join(__dirname, 'png'), { recursive: true });
  for (const f of fs.readdirSync(__dirname).filter((x) => x.endsWith('.html')).sort()) {
    const page = await nav.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
    await page.goto('file://' + path.join(__dirname, f));
    await page.screenshot({ path: path.join(__dirname, 'png', f.replace('.html', '.png')) });
    await page.close();
  }
  await nav.close();
})();
