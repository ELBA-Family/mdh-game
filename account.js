// Dobrovolné přihlášení přes Google, žebříček a postup uložený k účtu (Firebase).
// Knihovny se stahují, až když je hráč potřebuje. Bez přihlášení hra nic nikam neposílá.
const Account = (() => {
const $ = id => document.getElementById(id), CDN = 'https://www.gstatic.com/firebasejs/13.5.1/', TOP = 50;
const ENV = location.hostname === 'elba-family.github.io' && !location.pathname.includes('/test/') ? 'prod' : 'test';
let game, sdk, auth, db, A, F, state = 'load', user = null, nick = '', stale = false, running = null, again = false, arming = false, timer = 0;

/* ---------- postup ---------- */
// Postup je { stars: '3021…' (číslice za level), extra, spent }. Spojením dvou zařízení se nikdy nic neztratí.
function join(a, b) {
  if (!b) return a;
  let stars = ''; for (let i = 0; i < Math.max(a.stars.length, b.stars.length); i++) stars += Math.max(+a.stars[i] || 0, +b.stars[i] || 0);
  return { stars, extra: Math.max(a.extra, b.extra), spent: Math.max(a.spent, b.spent) };
}
const score = s => ({ stars: [...s].reduce((a, c) => a + +c, 0), wins: [...s].filter(c => c > 0).length });

/* ---------- spojení ---------- */
const ref = (kind, uid) => F.doc(db, 'env', ENV, kind, uid);
function load() {
  return sdk ||= Promise.all(['app', 'auth', 'firestore-lite'].map(n => import(`${CDN}firebase-${n}.js`))).then(async ([app, a, f]) => {
    const { emulators, ...config } = FIREBASE, my = app.initializeApp(config);
    A = a; F = f; auth = A.getAuth(my); db = F.getFirestore(my); auth.languageCode = 'cs';
    if (emulators) { A.connectAuthEmulator(auth, emulators.auth, { disableWarnings: true }); F.connectFirestoreEmulator(db, ...emulators.firestore); }
    await auth.authStateReady();
  }).catch(e => { sdk = null; throw e; });
}
async function enter() { // zjistí, kdo je přihlášený a jestli už má přezdívku
  user = auth.currentUser; game.online(!!user);
  if (!user) { state = 'out'; return; }
  const p = (await F.getDoc(ref('players', user.uid))).data();
  if (!p) { state = 'nick'; return; }
  nick = p.nick; state = 'in'; game.own(user.uid); await sync();
}
function sync() {
  if (state !== 'in') return Promise.resolve();
  if (running) { again = true; return running; }
  return running = (async () => {
    do { again = false; await push(); } while (again && !stale && state === 'in');
  })().finally(() => { running = null; });
}
async function push() {
  const uid = user.uid;
  try {
    const now = await F.runTransaction(db, async t => {
      const mine = await t.get(ref('players', uid)), old = (await t.get(ref('saves', uid))).data(), s = join(game.progress(), old);
      if (!mine.exists()) return null; // účet mezitím smazaný na jiném zařízení
      if (!old || old.stars !== s.stars || old.extra !== s.extra || old.spent !== s.spent) { t.set(ref('saves', uid), s); t.update(ref('players', uid), score(s.stars)); }
      return s;
    });
    if (user?.uid !== uid || state !== 'in') return;
    if (now) game.adopt(now); else { state = 'nick'; nick = ''; }
    stale = false; if (now) await play(true);
  } catch (e) { console.warn('Postup se neuložil:', e); stale = true; }
}

// Rozehraná hra je zvlášť, protože se mění s každým tahem. Platí ta novější.
async function play(pull) {
  clearTimeout(timer); timer = 0;
  if (state !== 'in') return;
  const uid = user.uid, r = ref('games', uid);
  try {
    const there = pull && (await F.getDoc(r)).data();
    if (user?.uid !== uid || state !== 'in') return;
    const here = game.current();
    if (there && there.at > here.at) game.resume(there); else if (!there || there.at < here.at) await F.setDoc(r, here);
  } catch (e) { console.warn('Rozehraná hra se neuložila:', e); if (e.code !== 'permission-denied') stale = true; }
}
const later = () => { if (state === 'in') { clearTimeout(timer); timer = setTimeout(play, 1500); } };

/* ---------- okno ---------- */
const say = t => { $('acMsg').textContent = t; };
function why(e) {
  const c = e?.code || '';
  if (/popup-closed|cancelled-popup|user-cancelled/.test(c)) return '';
  if (/popup-blocked/.test(c)) return 'Prohlížeč zablokoval okno s přihlášením. Povol ho a zkus to znovu.';
  if (/user-mismatch/.test(c)) return 'Tohle je jiný účet Google. Vyber ten, který chceš smazat.';
  console.warn(e); return 'Nepovedlo se to. Zkontroluj připojení a zkus to znovu.';
}
function show() {
  for (const s of ['load', 'out', 'nick', 'in']) $('ac-' + s).hidden = s !== state;
  $('acWho').textContent = nick; $('acStale').hidden = !stale; $('acSure').hidden = !arming; $('acTools').hidden = arming;
}
async function rows() {
  const box = $('board');
  try {
    const q = F.query(F.collection(db, 'env', ENV, 'players'), F.orderBy('stars', 'desc'), F.limit(TOP));
    const list = (await F.getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.stars - a.stars || b.wins - a.wins || a.nick.localeCompare(b.nick, 'cs'));
    const same = (a, b) => a && a.stars === b.stars && a.wins === b.wins;
    let place = 0;
    box.replaceChildren(...list.map((p, i) => {
      if (!same(list[i - 1], p)) place = i + 1;
      const tr = document.createElement('tr'); if (user && p.id === user.uid) tr.className = 'me';
      for (const v of [place + '.', p.nick, p.stars, p.wins]) tr.insertCell().textContent = v;
      return tr;
    }));
    $('boardP').textContent = list.length ? (user && state === 'in' && !list.some(p => p.id === user.uid) ? `Zatím nejsi mezi prvními ${TOP}.` : '') : 'Zatím tu nikdo není. Buď první!';
    $('boardT').hidden = !list.length;
  } catch (e) { console.warn(e); $('boardP').textContent = 'Žebříček se nepovedlo načíst. Zkontroluj připojení.'; }
}
async function open() {
  if (state === 'nick' && nick) state = 'in'; // nedokončená změna přezdívky
  arming = false; say(''); show(); if (!$('dBoard').open) $('dBoard').showModal();
  if (!$('board').children.length) $('boardP').textContent = 'Načítám…';
  try { await load(); if (state === 'load') await enter(); else await sync(); }
  catch (e) { say(why(e)); }
  show(); if (db) rows(); else $('boardP').textContent = 'Žebříček se nepovedlo načíst. Zkontroluj připojení.';
}
// Tlačítka jsou po dobu akce vypnutá. Okno Google se musí otevřít hned po klepnutí, jinak ho prohlížeč zablokuje.
async function act(f) {
  const all = [...$('dBoard').querySelectorAll('.ac button')]; all.forEach(b => b.disabled = true); say('');
  try { await f(); } catch (e) { say(why(e)); }
  all.forEach(b => b.disabled = false); show(); if (db) rows();
}
const google = () => { const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };
const signIn = () => act(async () => { await A.signInWithPopup(auth, google()); await enter(); if (state === 'nick') { $('acNick').value = ''; show(); $('acNick').focus(); } });
const signOut = () => act(async () => { await sync(); clearTimeout(timer); await A.signOut(auth); user = null; nick = ''; stale = false; state = 'out'; game.online(false); });
const rename = () => { $('acNick').value = nick; state = 'nick'; show(); $('acNick').focus(); };
const setNick = () => act(async () => {
  const n = $('acNick').value.normalize('NFC').replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim(), uid = user.uid;
  if (n.length < 2 || n.length > 20) { say('Přezdívka musí mít 2 až 20 znaků.'); return; }
  const p = ref('players', uid);
  await F.runTransaction(db, async t => { if ((await t.get(p)).exists()) t.update(p, { nick: n }); else t.set(p, { nick: n, stars: 0, wins: 0 }); });
  nick = n; state = 'in'; game.own(uid); await sync();
});
const remove = () => act(async () => {
  await A.reauthenticateWithPopup(user, google()); // Google chce před smazáním čerstvé přihlášení
  const uid = user.uid, b = F.writeBatch(db); state = 'load';
  try {
    for (const env of ['prod', 'test']) for (const kind of ['players', 'saves']) b.delete(F.doc(db, 'env', env, kind, uid));
    await b.commit();
    for (const env of ['prod', 'test']) await F.deleteDoc(F.doc(db, 'env', env, 'games', uid)).catch(e => { if (e.code !== 'permission-denied') throw e; }); // starší pravidla rozehrané hry neznají, takže tam žádná není
    await A.deleteUser(user);
  } catch (e) { arming = false; await enter().catch(() => {}); throw e; }
  arming = false; user = null; nick = ''; stale = false; state = 'out'; game.disown(uid); say('Účet i výsledky v žebříčku jsou smazané. Postup v tomhle prohlížeči ti zůstal.');
});

function init(g) {
  game = g; if (!FIREBASE) return;
  for (const id of ['cup', 'lvBoard']) { $(id).hidden = false; $(id).onclick = () => { $('dLevels').close(); open(); }; }
  $('acIn').onclick = signIn; $('acOut').onclick = signOut; $('acRename').onclick = rename;
  $('acDel').onclick = () => { arming = true; show(); $('acNo').focus(); }; $('acNo').onclick = () => { arming = false; show(); $('acDel').focus(); }; $('acYes').onclick = remove;
  $('ac-nick').onsubmit = e => { e.preventDefault(); setNick(); };
  addEventListener('online', sync);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); else if (timer) play(); });
  if (game.wasOnline()) load().then(enter).then(show).catch(e => console.warn(e));
}
return { init, sync, later };
})();
