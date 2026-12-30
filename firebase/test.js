// Test pravidel databáze, přihlášení a žebříčku proti emulátoru Firebase: cd firebase && npm install && npm test
// Nic neposílá do skutečného projektu. Volitelně: SHOTS=/tmp/snimky npm test
const { initializeApp } = require('firebase/app'), A = require('firebase/auth'), F = require('firebase/firestore/lite'), { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), PROJECT = 'demo-mhd';
const cdn = path.dirname(require.resolve('firebase/package.json')), sol = require('../tools/solutions.json');
let bad = 0; const check = (n, ok, info = '') => { if (!ok) bad++; console.log(ok ? '  ok ' : '  CHYBA ', n, ok ? '' : info); };

async function rules() {
  F.setLogLevel('silent');
  const client = async name => {
    const app = initializeApp({ apiKey: 'demo', projectId: PROJECT }, name), db = F.getFirestore(app); F.connectFirestoreEmulator(db, '127.0.0.1', 8085);
    if (name === 'host') return { db };
    const auth = A.initializeAuth(app); A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    const c = await A.signInWithCredential(auth, A.GoogleAuthProvider.credential(JSON.stringify({ sub: name, email: name + '@example.com', email_verified: true })));
    return { db, uid: c.user.uid };
  };
  const [a, b, host] = await Promise.all(['a', 'b', 'host'].map(client));
  const ok = async (n, p) => p.then(() => check(n, true), e => check(n, false, e.code)), no = async (n, p) => p.then(() => check(n, false, 'prošlo'), e => check(n, e.code === 'permission-denied', e.code));
  const pl = (c, uid, env = 'prod') => F.doc(c.db, 'env', env, 'players', uid), sv = (c, uid) => F.doc(c.db, 'env', 'prod', 'saves', uid);
  const P = { nick: 'Řidič Áďa', stars: 5, wins: 2 }, S = { stars: '3200', extra: 1, spent: 0 }, top = (c, n) => F.getDocs(F.query(F.collection(c.db, 'env', 'prod', 'players'), F.orderBy('stars', 'desc'), ...(n ? [F.limit(n)] : [])));
  await ok('svůj řádek', F.setDoc(pl(a, a.uid), P)); await ok('svůj postup', F.setDoc(sv(a, a.uid), S));
  await ok('testovací verze zvlášť', F.setDoc(pl(a, a.uid, 'test'), P)); await no('neznámé prostředí', F.setDoc(pl(a, a.uid, 'jine'), P));
  await no('cizí řádek', F.setDoc(pl(b, a.uid), P)); await no('smazat cizí řádek', F.deleteDoc(pl(b, a.uid))); await no('zápis bez přihlášení', F.setDoc(pl(host, 'x'), P));
  await no('číst cizí postup', F.getDoc(sv(b, a.uid))); await no('číst postup bez přihlášení', F.getDoc(sv(host, a.uid))); await no('vypsat postupy', F.getDocs(F.query(F.collection(a.db, 'env', 'prod', 'saves'), F.limit(5))));
  await ok('žebříček bez přihlášení', top(host, 50)); await no('neomezený výpis', top(host)); await no('moc velký výpis', top(host, 51));
  for (const [n, x] of [['moc hvězdiček', { stars: 7 }], ['méně hvězdiček než výher', { stars: 1 }], ['záporné', { stars: -1, wins: -1 }], ['desetinné', { stars: 5.5 }], ['krátká přezdívka', { nick: 'x' }], ['dlouhá přezdívka', { nick: 'x'.repeat(21) }], ['mezery na kraji', { nick: ' ab ' }], ['neviditelné znaky', { nick: 'a\u202eb' }], ['číslo jako přezdívka', { nick: 12 }], ['pole navíc', { email: 'a@example.com' }]]) await no(n, F.setDoc(pl(a, a.uid), { ...P, ...x }));
  for (const [n, x] of [['špatná číslice', { stars: '34' }], ['záporná útrata', { spent: -1 }], ['postup s polem navíc', { x: 1 }], ['obří postup', { stars: '3'.repeat(1001) }]]) await no(n, F.setDoc(sv(a, a.uid), { ...S, ...x }));
  const gm = c => F.doc(c.db, 'env', 'prod', 'games', a.uid), G = { at: 5, game: '{}' };
  await ok('svoje rozehraná hra', F.setDoc(gm(a), G)); await no('číst cizí hru', F.getDoc(gm(b))); await no('přepsat cizí hru', F.setDoc(gm(b), G));
  for (const [n, x] of [['hra bez času', { at: 'x' }], ['obří hra', { game: 'x'.repeat(20001) }], ['hra s polem navíc', { x: 1 }]]) await no(n, F.setDoc(gm(a), { ...G, ...x }));
  await ok('smazat svoji hru', F.deleteDoc(gm(a)));
  await no('jiná kolekce', F.setDoc(F.doc(a.db, 'cokoliv', a.uid), { x: 1 }));
  await ok('smazat svůj řádek', F.deleteDoc(pl(a, a.uid))); await ok('smazat svůj postup', F.deleteDoc(sv(a, a.uid))); await F.deleteDoc(pl(a, a.uid, 'test'));
}

async function game() {
  const type = { js: 'text/javascript', html: 'text/html' }, config = `const FIREBASE = { apiKey: 'demo', projectId: '${PROJECT}', authDomain: '${PROJECT}.firebaseapp.com', emulators: { auth: 'http://127.0.0.1:9099', firestore: ['127.0.0.1', 8085] } };`;
  let off = false;
  const srv = http.createServer((q, r) => { const f = path.basename(q.url.split('?')[0]) || 'index.html'; if (f === 'firebase-config.js') { r.writeHead(200, { 'content-type': type.js }); return r.end(off ? 'const FIREBASE = null;' : config); }
    fs.readFile(path.join(root, f), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': type[f.split('.').pop()] || 'text/plain' }); r.end(d); }); });
  await new Promise(r => srv.listen(0, r)); const url = 'http://localhost:' + srv.address().port + '/', br = await chromium.launch(), errs = [];
  const device = async (save, o = {}) => {
    const c = await br.newContext({ viewport: { width: 390, height: 740 }, reducedMotion: 'reduce', deviceScaleFactor: 2, ...o });
    // Okno Google nahrazuje přihlášení emulátoru e-mailem z window.EMAIL, samotné okno jde vyzkoušet jen na skutečném projektu.
    const popup = `export * from './real-auth.js'; import * as A from './real-auth.js';
      const cred = () => A.GoogleAuthProvider.credential(JSON.stringify({ sub: window.EMAIL, email: window.EMAIL, email_verified: true }));
      export const signInWithPopup = auth => A.signInWithCredential(auth, cred()), reauthenticateWithPopup = user => A.reauthenticateWithCredential(user, cred());`;
    await c.route('https://www.gstatic.com/firebasejs/**', r => {
      const f = path.basename(new URL(r.request().url()).pathname), o = { contentType: type.js, headers: { 'access-control-allow-origin': '*' } };
      return r.fulfill(f === 'firebase-auth.js' ? { ...o, body: popup } : { ...o, path: path.join(cdn, f.replace('real-', 'firebase-')) });
    });
    await c.addInitScript(s => { if (!localStorage.getItem('hra-mhd-1')) localStorage.setItem('hra-mhd-1', JSON.stringify(s)); }, { seen: true, mute: true, ...save });
    const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); return p;
  };
  const shot = async (p, n) => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }); } };
  const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('hra-mhd-1'))), table = p => p.locator('#board tr').allInnerTexts().then(r => r.map(t => t.replace(/\s+/g, ' ').trim()));
  const until = async (p, f, arg) => p.waitForFunction(f, arg, { timeout: 5000 }).catch(() => {}); // na výsledek čeká, vyhodnotí ho až check
  const board = async p => { if (!await p.locator('#dBoard').evaluate(d => d.open)) { await p.click('#pick'); await p.click('#lvBoard'); } await p.waitForFunction(() => !/Načítám/.test(document.getElementById('boardP').textContent) && document.getElementById('ac-load').hidden); };
  const google = async (p, button, email) => { await p.evaluate(e => { window.EMAIL = e; }, email); await p.click(button); };
  const name = async (p, n) => { await p.waitForSelector('#ac-nick:not([hidden])'); await p.fill('#acNick', n); await p.click('#ac-nick button'); await p.waitForSelector('#ac-in:not([hidden])'); await p.waitForFunction(n => [...document.querySelectorAll('#board .me')].some(r => r.innerText.includes(n)), n); };
  const win = async (p, i) => { for (const id of sol[i]) for (let k = 0; k < 200; k++) { const b = p.locator(`#cars button[data-id="${id}"]`); if (await b.evaluate(b => b.hidden)) break; await b.click(); await p.waitForTimeout(80); } await p.waitForFunction(() => document.getElementById('dEnd').open); };

  // první hráč: postup z prohlížeče přejde k účtu
  const p = await device({ level: 2, moves: [], done: [0, 1], stars: { 0: 3, 1: 2 }, extra: 4, spent: 3 });
  await board(p); check('prázdný žebříček', /Buď první/.test(await p.textContent('#boardP'))); await shot(p, 'odhlaseny');
  await google(p, '#acIn', 'kuba@example.com'); await p.waitForSelector('#ac-nick:not([hidden])'); await shot(p, 'prezdivka'); await name(p, 'Kuba');
  check('řádek v žebříčku', (await table(p)).join() === '1. Kuba 5 2', await table(p)); await p.click('#dBoard [data-close]');
  await win(p, 2); await p.waitForTimeout(800); await p.click('#endB'); await board(p); await p.waitForFunction(() => /8/.test(document.querySelector('#board .me')?.innerText)).catch(() => {});
  check('výhra se připsala', (await table(p)).join() === '1. Kuba 8 3', await table(p));
  // stejný hráč na druhém zařízení, kde už má jiný postup
  const q = await device({ level: 3, moves: [], done: [0, 3], stars: { 0: 1, 3: 3 }, extra: 0, spent: 0 }); await board(q); await google(q, '#acIn', 'kuba@example.com'); await q.waitForSelector('#ac-in:not([hidden])');
  let s = await saved(q); check('spojený postup', [0, 1, 2, 3].map(i => s.stars[i]).join() === '3,2,3,3' && s.extra === 4 && s.spent === 3, JSON.stringify(s));
  await p.reload(); await p.waitForFunction(() => JSON.parse(localStorage.getItem('hra-mhd-1')).stars[3] === 3, null, { timeout: 8000 }).catch(() => {}); check('druhý postup dorazil zpět', (await saved(p)).stars[3] === 3);
  // rozehraná hra přejde na druhé zařízení a zpátky
  const car = (p, id) => p.locator(`#cars button[data-id="${id}"]`), pick = async (p, i) => { if (await p.locator('#dBoard').evaluate(d => d.open)) await p.click('#dBoard [data-close]'); await p.click('#pick'); await p.click(`#levels [data-i="${i}"]`); };
  const at = (p, l, n) => p.waitForFunction(([l, n]) => { const s = JSON.parse(localStorage.getItem('hra-mhd-1')); return s.level === l && s.moves.length === n; }, [l, n], { timeout: 6000 }).then(() => true, () => false);
  await pick(p, 7); await car(p, sol[7][0]).click(); await p.waitForTimeout(700); await car(p, sol[7][1]).click(); await p.waitForTimeout(2300);
  await q.reload(); check('druhé zařízení pokračuje', await at(q, 7, 2)); await q.waitForTimeout(700); await car(q, sol[7][2]).click(); await q.waitForTimeout(2300);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); check('po návratu na kartu je hra aktuální', await at(p, 7, 3));
  // nepotvrzené zamíchání se s hrou přenese a po vrácení se hvězdičky vrátí
  const purse = p => p.textContent('#purse'), had = await purse(p); await p.click('#aids'); await p.click('#mix'); await p.waitForTimeout(2300);
  await q.reload(); check('zamíchaná hra na druhém zařízení', await at(q, 7, 4) && await purse(q) === String(had - 3), await purse(q)); await q.click('#undo'); await q.waitForTimeout(2300);
  await p.reload(); check('vrácené zamíchání na prvním', await at(p, 7, 3) && await purse(p) === had, await purse(p));
  // vrácené zamíchání se k účtu nepočítá
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('hra-mhd-1')); s.level = 5; s.moves = []; s.at = Date.now(); localStorage.setItem('hra-mhd-1', JSON.stringify(s)); }); await p.reload(); await p.waitForTimeout(800);
  const before = await p.textContent('#purse'); await p.click('#aids'); await p.click('#mix'); await p.waitForTimeout(700); const mixed = (await saved(p)).spent;
  await p.reload(); await p.waitForTimeout(1500); check('zamíchání po obnovení zůstalo zaplacené', mixed === 6 && (await saved(p)).spent === 6, mixed); await p.click('#undo'); await p.reload(); await p.waitForTimeout(1500);
  check('vrácené zamíchání vrátilo hvězdičky', await p.textContent('#purse') === before, before);
  // druhý hráč ve stejném prohlížeči nedostane cizí postup, první ho po návratu má zpět
  await board(p); await p.click('#acOut'); await p.waitForSelector('#ac-out:not([hidden])'); await google(p, '#acIn', 'ona@example.com'); await name(p, '<b>Řidička</b>');
  check('druhý hráč od nuly', (await table(p)).join() === '1. Kuba 11 4,2. <b>Řidička</b> 0 0' && !Object.keys((await saved(p)).stars).length, (await table(p)).join()); await shot(p, 'zebricek');
  await p.click('#acOut'); await p.waitForSelector('#ac-out:not([hidden])'); await google(p, '#acIn', 'kuba@example.com'); await p.waitForSelector('#ac-in:not([hidden])'); await p.waitForTimeout(500);
  s = await saved(p); check('první hráč má postup zpět', s.stars[3] === 3 && s.level === 5 && s.done.length === 4, JSON.stringify(s));
  // přejmenování a nedokončené přejmenování
  await p.click('#acRename'); await p.click('#dBoard [data-close]'); await board(p); check('nedokončená změna', await p.textContent('#acWho') === 'Kuba'); await p.click('#acRename'); await name(p, 'Jakub'); check('nová přezdívka', /Jakub 11 4/.test((await table(p)).join()));
  // bez připojení hra běží dál a výsledek se doplní
  await p.click('#dBoard [data-close]'); await p.context().setOffline(true); await win(p, 5); await p.waitForTimeout(500); await p.click('#endB'); await p.context().setOffline(false); await p.waitForTimeout(2500); await board(p);
  await until(p, () => /13/.test(document.querySelector('#board .me')?.innerText)); check('výsledek po připojení', /Jakub 13 5/.test((await table(p)).join()), (await table(p)).join());
  // smazání účtu
  await p.click('#acDel'); await shot(p, 'smazani'); await google(p, '#acYes', 'kuba@example.com'); await p.waitForSelector('#ac-out:not([hidden])').catch(() => {});
  await until(p, () => !/Jakub/.test(document.getElementById('board').innerText)); check('smazaný účet', !/Jakub/.test((await table(p)).join()) && /smazané/.test(await p.textContent('#acMsg')), (await table(p)).join() + await p.textContent('#acMsg'));
  s = await saved(p); check('postup v prohlížeči zůstal', s.stars[5] === 2 && !s.owner && !s.online, JSON.stringify(s));
  await q.reload(); await board(q); await until(q, () => document.querySelectorAll('#board tr').length === 1); check('druhé zařízení účet neobnoví', (await table(q)).length === 1 && !/Kuba|Jakub/.test((await table(q)).join()), (await table(q)).join());
  const w = await device({ level: 0, moves: [], done: [] }, { viewport: { width: 1280, height: 760 } }); check('pohár v hlavičce', await w.isVisible('#cup')); await w.click('#cup'); await w.waitForTimeout(800); await shot(w, 'pocitac');
  // bez nastavení Firebase se nic neukazuje a nic se nestahuje
  off = true; const n = await device({ level: 0, moves: [], done: [] }, { viewport: { width: 1280, height: 760 } });
  await n.click('#pick'); check('bez nastavení skryté', !await n.isVisible('#cup') && !await n.isVisible('#lvBoard'));
  check('žádné chyby stránky', !errs.length, errs.join()); await br.close(); srv.close();
}
(async () => { console.log('pravidla'); await rules(); console.log('hra'); await game(); console.log(bad ? `nesedí: ${bad}` : 'vše v pořádku'); process.exit(bad ? 1 : 0); })().catch(e => { console.error(e); process.exit(1); });
