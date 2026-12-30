// Prohlížečový test: projde všechny levely podle uloženého řešení, bez pomůcek, a udělá snímky.
// node tools/test.js [složka na snímky] [část]: ui, aids nebo levels:1/2 (první polovina levelů). Bez části běží vše.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..'), sol = require('./solutions.json'), E = require('../engine.js'), LEVELS = require('../levels.js'), part = process.argv[3] || '', out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'hra-mhd-'));
let rev = ''; // verze v adresách skriptů, jako ji přidává build-site.sh; stránka se smí držet v mezipaměti jako na GitHub Pages
const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : path.basename(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': f.endsWith('js') ? 'text/javascript' : 'text/html', 'cache-control': 'max-age=600' }); r.end(rev && f.endsWith('html') ? String(d).replace(/\.js"/g, `.js?v=${rev}"`) : d); }); }).listen(0, async () => {
  const url = 'http://localhost:' + srv.address().port, br = await chromium.launch(), errs = [];
  const open = async (o, s) => { const c = await br.newContext(o); if (s) await c.addInitScript(s => { if (!localStorage.getItem('hra-mhd-1')) localStorage.setItem('hra-mhd-1', JSON.stringify(s)); }, s); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); return p; };
  const phone = { viewport: { width: 390, height: 700 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
  const shot = (p, n) => p.screenshot({ path: path.join(out, n + '.png') });
  let p, starsOk = true, freshOk = true, aidsOk = true, res = [];
  if (!part || part === 'ui') {
  p = await open(phone); await shot(p, 'help'); await p.click('#dHelp [data-close]'); await shot(p, 'l1');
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
  starsOk = stars.join() === '1/1,2/2,3/3,2/3,Nasbíráno hvězdiček: 4 z 300'; console.log('hvězdičky:', starsOk, stars.join());
  // nová verze: nabídne se po návratu do hry, Obnovit ji načte a rozehraná hra zůstane
  rev = 'aaa1111'; p = await open({ ...phone, viewport: { width: 340, height: 600 } }, { level: 19, moves: sol[19].slice(0, 3), done: [], seen: true, mute: true });
  const back = async () => { await p.evaluate(() => { const t = Date.now() + 120e3; Date.now = () => t; document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(500); return p.isVisible('#fresh'); };
  const same = await back(); rev = 'bbb2222'; const offered = await back(); await shot(p, 'fresh');
  await Promise.all([p.waitForEvent('load'), p.click('#reload')]); await p.waitForTimeout(500);
  freshOk = !same && offered && !await p.isVisible('#fresh') && await p.evaluate(() => !!document.querySelector('script[src="game.js?v=bbb2222"]') && JSON.parse(localStorage.getItem('hra-mhd-1')).moves.length === 3);
  console.log('nová verze:', freshOk); rev = '';
  }
  if (!part || part === 'aids') {
    // kužely, otazníky a pomůcky
    const checks = [], check = (n, ok) => { checks.push(ok); if (!ok) console.log('  nesedí:', n); };
    const calm = { viewport: { width: 390, height: 700 }, reducedMotion: 'reduce' }, base = { done: [], seen: true, mute: true };
    const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('hra-mhd-1'))), label = (p, id) => p.locator(`#cars button[data-id="${id}"]`).getAttribute('aria-label');
    const idle = p => p.waitForTimeout(700), full = Array(20).fill(3); // 60 hvězdiček
    const win = async (p, ids) => { for (const id of ids) for (let k = 0; k < 200; k++) { const b = p.locator(`#cars button[data-id="${id}"]`); if (await b.evaluate(b => b.hidden)) break; await b.click(); await p.waitForTimeout(80); } await p.waitForFunction(() => document.getElementById('dEnd').open); return p.textContent('#endT'); };
    // kužel: vozidlo za ním nevyjede, dokud neodjede dost jiných
    const ci = 30, cl = E.load(LEVELS[ci]), behind = cl.cars.find(v => (E.blocker(cl, v, () => true) || {}).id === -1);
    p = await open(calm, { ...base, level: ci, moves: [] }); await shot(p, 'cones');
    await p.locator(`#cars button[data-id="${behind.id}"]`).click(); check('kužel nepustí', /^Kužel zmizí, až vyjed/.test(await p.textContent('#msg')) && !(await saved(p)).moves.length); await shot(p, 'cone-msg');
    // otazník: barva je skrytá, odkryje se s volnou cestou a vrácení tahu ji neschová
    const li = 38, lv = E.load(LEVELS[li]), st = E.start(lv), hid = lv.cars.filter(v => v.mystery).map(v => v.id);
    p = await open(calm, { ...base, level: li, moves: [] }); await shot(p, 'mix39');
    for (const id of hid) check('skrytá barva ' + id, /neznámá barva/.test(await label(p, id)));
    let shown = -1, n = 0;
    while (shown < 0) { const id = sol[li][n++]; E.send(lv, st, id); await p.locator(`#cars button[data-id="${id}"]`).click(); await idle(p); shown = hid.find(h => !st.gone.has(h) && !E.blocker(lv, lv.cars[h], o => !st.gone.has(o.id))) ?? -1; }
    check('odkrytá barva', !/neznámá/.test(await label(p, shown))); await p.click('#undo'); check('po vrácení zůstala', !/neznámá/.test(await label(p, shown)));
    // bez hvězdiček nejde nic koupit
    await p.click('#aids'); check('bez hvězdiček', await p.isDisabled('#mix') && await p.isDisabled('#bay')); await shot(p, 'aids-poor');
    // zamíchání: strhne tři, odkryje otazníky, po obnovení stránky drží, vrácení vrátí hvězdičky, level jde dohrát za dvě
    p = await open(calm, { ...base, level: li, moves: sol[li].slice(0, 2), stars: full }); await p.click('#aids'); await shot(p, 'aids'); await p.click('#mix'); await idle(p);
    let s = await saved(p); check('zamíchání zaplaceno', s.spent === 3 && await p.textContent('#purse') === '57'); await shot(p, 'mixed');
    check('otazníky odkryté', !await p.locator('#cars button[aria-label*="neznámá"]').count());
    await p.reload(); check('po obnovení stránky', JSON.stringify((await saved(p)).moves) === JSON.stringify(s.moves));
    await p.click('#undo'); check('vrácení zamíchání', await p.textContent('#purse') === '60' && (await saved(p)).moves.length === 2);
    await p.click('#aids'); await p.click('#mix'); await idle(p); s = await saved(p);
    const l2 = E.load(LEVELS[li]), s2 = E.replay(l2, s.moves);
    check('výhra po zamíchání', await win(p, E.order(l2, s2)) === 'Všichni jsou odvezeni' && await p.locator('#endS .got').count() === 2 && await p.textContent('#purse') === '59');
    // prohra, stání navíc z okna po prohře, pak nový začátek bez něj
    const l3 = E.load(LEVELS[24]); let lose = null;
    for (let t = 0; !lose; t++) { const x = E.start(l3), m = []; let q = t; while (!E.won(l3, x) && !E.lost(l3, x)) { const c = l3.cars.filter(v => !x.gone.has(v.id) && !E.blocker(l3, v, o => !x.gone.has(o.id))), id = c[(q = q * 31 + 7 & 0xffff) % c.length].id; E.send(l3, x, id); m.push(id); } if (E.lost(l3, x)) lose = m; }
    p = await open(calm, { ...base, level: 24, moves: lose, stars: full }); await p.waitForFunction(() => document.getElementById('dEnd').open); await shot(p, 'lost-bay');
    await p.click('#endC'); await idle(p); s = await saved(p); check('stání navíc', s.bay === 1 && s.spent === 5 && !await p.locator('#dEnd').evaluate(d => d.open)); await shot(p, 'bay5');
    await p.click('#aids'); check('jen jedno na pokus', await p.isDisabled('#bay')); await p.click('#dAids [data-close]');
    await p.click('#again'); check('nový začátek', (await saved(p)).bay === 0);
    p = await open(calm, { ...base, level: 49, moves: sol[49].slice(0, 5), stars: full }); await p.click('#aids'); await p.click('#bay'); await idle(p); await shot(p, 'bays5'); check('páté stání', (await saved(p)).bay === 1);
    // opakovaná výhra přidá jednu hvězdičku
    p = await open(calm, { ...base, level: 1, moves: [], done: [1], stars: [null, 3] }); await win(p, sol[1]); check('opakovaná výhra', await p.textContent('#purse') === '4');
    p = await open({ ...calm, viewport: { width: 340, height: 600 } }, { ...base, level: 49, moves: [], stars: Array(LEVELS.length).fill(3) }); await shot(p, 'narrow'); check('hlavička se vejde', await p.evaluate(() => document.querySelector('header').scrollWidth <= innerWidth));
    // zámek: zamčené vozidlo nevyjede, dokud neodjede klíč
    const zi = 60, zl = E.load(LEVELS[zi]), [locked, key] = zl.locks[0], tapCar = id => p.locator(`#cars button[data-id="${id}"]`).click();
    p = await open(calm, { ...base, level: zi, moves: [] }); await shot(p, 'locks'); await tapCar(locked);
    check('zámek nepustí', /^Je zamčené/.test(await p.textContent('#msg')) && !(await saved(p)).moves.length && /zamčené/.test(await label(p, locked)) && /klíč/.test(await label(p, key))); await shot(p, 'lock-msg');
    for (const id of sol[zi].slice(0, sol[zi].indexOf(key) + 1)) for (let k = 0; k < 100 && !await p.locator(`#cars button[data-id="${id}"]`).evaluate(b => b.hidden); k++) { await tapCar(id); await p.waitForTimeout(80); }
    check('klíč odemkne', !/zamčené/.test(await label(p, locked)));
    // stání v opravě: otevře se po daném počtu vozidel, i po obnovení stránky, a jde k němu koupit další
    const oi = 80, [slot, need] = E.load(LEVELS[oi]).works[0];
    p = await open(calm, { ...base, level: oi, moves: [], stars: full }); await shot(p, 'works');
    for (const id of sol[oi].slice(0, need)) { check('ještě v opravě', !/opravené/.test(await p.textContent('#msg'))); for (let k = 0; k < 100 && !await p.locator(`#cars button[data-id="${id}"]`).evaluate(b => b.hidden); k++) { await tapCar(id); await p.waitForTimeout(80); } }
    check('stání opravené', /opravené/.test(await p.textContent('#msg'))); await idle(p); await shot(p, 'works-open');
    await p.reload(); check('postup po opravě drží', (await saved(p)).moves.length === need);
    p = await open(calm, { ...base, level: oi, moves: [], stars: full }); await p.click('#aids'); await p.click('#bay'); await idle(p); await shot(p, 'works-bay');
    // poslední level a zamíchání se vším najednou
    p = await open(phone, { ...base, level: 99, moves: [], stars: Array(100).fill(3) }); await p.waitForTimeout(5500); await shot(p, 'l100'); await p.click('#aids'); await p.click('#mix'); await idle(p); await shot(p, 'l100-mix');
    const l4 = E.load(LEVELS[99]); check('level 100 po zamíchání', await win(p, E.order(l4, E.replay(l4, (await saved(p)).moves))) === 'Všichni jsou odvezeni');
    p = await open(phone, { ...base, level: 71, moves: sol[71].slice(0, 2) }); await p.waitForTimeout(500); await shot(p, 'l72'); await p.click('#pick'); await shot(p, 'levels72');
    aidsOk = checks.every(Boolean); console.log('překážky a pomůcky:', aidsOk, checks.filter(Boolean).length + '/' + checks.length);
  }
  // všechny levely, nejvýš 10 najednou
  if (!part || part.startsWith('levels')) {
    const [k, of] = (part.split(':')[1] || '1/1').split('/').map(Number), todo = sol.map((_, i) => i).filter(i => i % of === k - 1), all = todo.length;
    const one = async i => {
      const p = await open({ viewport: { width: 390, height: 700 }, reducedMotion: 'reduce' }, { level: i, moves: [], done: [], seen: true, mute: true });
      for (const id of sol[i]) for (let k = 0; k < 200; k++) { await p.locator(`#cars button[data-id="${id}"]`).click({ timeout: 9000 }).catch(() => {}); if (await p.locator(`#cars button[data-id="${id}"]`).evaluate(b => b.hidden)) break; await p.waitForTimeout(100); }
      await p.waitForFunction(() => document.getElementById('dEnd').open, null, { timeout: 60000 }).catch(() => {});
      const ok = await p.textContent('#endT') === 'Všichni jsou odvezeni' && await p.locator('#endS .got').count() === 3; if (i === 0) await shot(p, 'won'); await p.context().close(); res.push(ok); if (!ok) console.log('  nevyhraný level', i + 1);
    };
    await Promise.all(Array.from({ length: 10 }, async () => { while (todo.length) await one(todo.shift()); }));
    console.log('vyhrané levely:', res.filter(Boolean).length, '/', all);
  }
  console.log('chyby:', errs); console.log('snímky:', out);
  if (errs.length || !starsOk || !freshOk || !aidsOk || !res.every(Boolean)) process.exitCode = 1;
  await br.close(); srv.close();
});
