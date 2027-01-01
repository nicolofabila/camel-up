// Draws the picture shown when a link is shared. Run: node tools/make_preview.js (needs Playwright).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const pub = path.join(__dirname, '..', 'public');
const data = (f, type) => `data:${type};base64,${fs.readFileSync(path.join(pub, f)).toString('base64')}`;
const img = (n, x, y, z, extra = '') => `<img src="${data(`sprites/${n}.png`, 'image/png')}" style="left:${x}px;top:${y}px;zoom:1;transform-origin:0 0;transform:scale(${z}) ${extra}">`;
const Z = 6, S = 11 * Z;                                   // sprite scale, and the height one more camel adds
const stack = ['blue', 'red', 'green', 'pink', 'yellow'];
const html = `<style>@font-face{font-family:P;src:url(${data('fonts/press-start.woff2', 'font/woff2')})}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;position:relative;overflow:hidden;font-family:P;color:#fff0d0;
background:linear-gradient(#0000 500px,#201020 500px 506px,#e8a860 506px 524px,#c88048 524px),radial-gradient(420px 150px at 12% 82%,#703058 98%,#0000),radial-gradient(520px 190px at 88% 84%,#602850 98%,#0000),linear-gradient(#281848 0 130px,#402060 0 260px,#683060 0 380px,#a04850 0)}
img{position:absolute;image-rendering:pixelated}.sun{position:absolute;left:850px;top:70px;width:250px;height:250px;border-radius:50%;background:#ffd870}
h1{position:absolute;left:70px;top:112px;font-size:100px;line-height:124px;color:#f8c040;text-shadow:8px 8px #201020}p{position:absolute;left:74px;top:386px;font-size:25px;line-height:44px;text-shadow:4px 4px #201020}</style>
<div class="sun"></div><h1>CAMEL<br>APP</h1><p>STACK. BET. RACE.<br>UP TO 9 PLAYERS</p>
${stack.map((c, i) => img(`${c}-card`, 780, 510 - 25 * Z - i * S + 6, Z)).join('')}
${img('crown', 780 + 25 * Z, 510 - 25 * Z - 4 * S - 28, Z)}
${[0, 5, 2, 7].map((n, i) => img(`face-${n}`, 76 + i * 100, 530, 5)).join('')}`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(html); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(pub, 'preview.png') });
  await b.close();
})();
