// Prohlížečový test: projde všech 30 levelů podle uloženého řešení a udělá snímky.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..'), sol = require('./solutions.json'), out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'hra-mhd-'));
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : path.basename(q.url)); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('js') ? 'text/javascript' : 'text/html' }); r.end(d); }); }).listen(0, async () => {
  const url = 'http://localhost:' + srv.address().port, br = await chromium.launch(), errs = [];
  const open = async (o, s) => { const c = await br.newContext(o); if (s) await c.addInitScript(s => { if (!localStorage.getItem('hra-mhd-1')) localStorage.setItem('hra-mhd-1', JSON.stringify(s)); }, s); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); return p; };
  const phone = { viewport: { width: 390, height: 700 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
  const shot = (p, n) => p.screenshot({ path: path.join(out, n + '.png') });
  let p = await open(phone); await shot(p, 'help'); await p.click('#dHelp [data-close]'); await shot(p, 'l1');
  p = await open(phone, { level: 19, moves: sol[19].slice(0, 3), done: [0, 1, 2], seen: true, mute: true }); await p.waitForTimeout(500); await shot(p, 'l20');
  await p.click('#pick'); await shot(p, 'levels');
  p = await open({ viewport: { width: 1280, height: 760 } }, { level: 29, moves: sol[29].slice(0, 4), done: [], seen: true, mute: true }); await p.waitForTimeout(400); await shot(p, 'desk');
  // prohra a vrácení tahu
  p = await open(phone, { level: 24, moves: [], done: [], seen: true, mute: true });
  for (let i = 0; i < 60 && !await p.locator('#dEnd').evaluate(d => d.open); i++) { const b = p.locator('#cars button:not([hidden])'); const n = await b.count(); await b.nth(i % n).click({ timeout: 800 }).catch(() => {}); await p.waitForTimeout(500); if (i === 1) await shot(p, 'move'); }
  console.log('konec:', await p.textContent('#endT')); await shot(p, 'lost');
  const undoOk = async () => (await p.click('#endB'), await p.waitForTimeout(300), !(await p.locator('#dEnd').evaluate(d => d.open))); console.log('vrácení tahu:', await undoOk());
  // hvězdičky: starý uložený postup, vracení tahů a nejlepší výsledek
  p = await open({ viewport: { width: 390, height: 700 }, reducedMotion: 'reduce' }, { level: 1, moves: [], done: [0, 1], seen: true, mute: true });
  const stars = [], play = async undos => {
    const car = id => p.locator(`#cars button[data-id="${id}"]`);
    for (let k = 0; k < undos; k++) { await car(sol[1][0]).click(); await p.click('#undo'); }
    for (const id of sol[1]) for (let k = 0; k < 100 && !await car(id).evaluate(b => b.hidden); k++) { await car(id).click(); await p.waitForTimeout(100); }
    await p.waitForFunction(() => document.getElementById('dEnd').open);
    stars.push([await p.locator('#endS .got').count(), await p.evaluate(() => JSON.parse(localStorage.getItem('hra-mhd-1')).stars[1])].join('/'));
    await shot(p, 'stars' + undos); await p.click('#endA');
  };
  for (const undos of [3, 2, 0, 1]) await play(undos);
  await p.click('#pick'); stars.push(await p.textContent('#total')); await shot(p, 'stars-levels');
  const starsOk = stars.join() === '1/1,2/2,3/3,2/3,Nasbíráno hvězdiček: 4 z 90'; console.log('hvězdičky:', starsOk, stars.join());
  // všechny levely, souběžně
  const res = await Promise.all(sol.map(async (s, i) => {
    const p = await open({ viewport: { width: 390, height: 700 }, reducedMotion: 'reduce' }, { level: i, moves: [], done: [], seen: true, mute: true });
    for (const id of s) for (let k = 0; k < 200; k++) { await p.locator(`#cars button[data-id="${id}"]`).click({ timeout: 9000 }).catch(() => {}); if (await p.locator(`#cars button[data-id="${id}"]`).evaluate(b => b.hidden)) break; await p.waitForTimeout(100); }
    await p.waitForFunction(() => document.getElementById('dEnd').open, null, { timeout: 60000 }).catch(() => {});
    const t = await p.textContent('#endT'); if (i === 0) await shot(p, 'won'); await p.context().close(); return t === 'Všichni jsou odvezeni';
  }));
  console.log('vyhrané levely:', res.filter(Boolean).length, '/ 30', res.map((x, i) => x ? '' : i + 1).filter(Boolean).join()); console.log('chyby:', errs); console.log('snímky:', out);
  if (errs.length || !starsOk || !res.every(Boolean)) process.exitCode = 1;
  await br.close(); srv.close();
});
