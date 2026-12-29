// node design/stage2/shot.cjs <page.html> <outDir> <name:width:height:hash>...   Screenshots of the mock-ups.
const path = require('path'); const { chromium } = require('@playwright/test');
const [,, file, out, ...shots] = process.argv;
(async () => { const b = await chromium.launch({ channel: 'msedge', args: ['--allow-file-access-from-files'] });
  await Promise.all(shots.map(async s => { const [n, w, h, hash = ''] = s.split(':'); const p = await b.newPage({ viewport: { width: +w, height: +h } });
    p.on('pageerror', e => console.log(n, e.message)); await p.goto('file:///' + path.resolve(file).replace(/\\/g, '/') + '#' + hash);
    await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode().catch(() => console.log('bad image')))])); await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(out, n + '.png') }); })); await b.close(); })();
