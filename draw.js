// Kreslení: město, vozidla a lidé. Souřadnice jsou v „herních“ jednotkách, svět je 400 × 732.
const COL = [
  { name: 'červená', acc: 'červené', base: '#e8383d', dark: '#a81f31', light: '#ff7a6b' },
  { name: 'modrá', acc: 'modré', base: '#2b7bf3', dark: '#1a4cb0', light: '#72b1ff' },
  { name: 'žlutá', acc: 'žluté', base: '#ffc31f', dark: '#d18a00', light: '#ffe37a' },
  { name: 'zelená', acc: 'zelené', base: '#17a567', dark: '#0b6e4b', light: '#5fd69a' },
  { name: 'fialová', acc: 'fialové', base: '#8a3ffc', dark: '#5316b5', light: '#bd93ff' },
  { name: 'růžová', acc: 'růžové', base: '#ff8fd0', dark: '#cf4a98', light: '#ffc9e9' },
  { name: 'neznámá', base: '#eceefa', dark: '#a9adcb', light: '#ffffff' }, // vozidlo s otazníkem
];
const HIDE = 6;
const inkOn = c => c === HIDE ? '#23264a' : c === 2 ? '#3a2500' : c === 5 ? '#4a0a33' : '#fff'; // čitelné písmo na barvě vozidla
const BODY = [[1.6, .72], [1.9, .78], [2.7, .82], [2.86, .82], [3.86, .84]]; // délka a šířka v polích
const W = 400, H = 732, LANE = 142, BAY0 = 164, BAY1 = 284, LOT = { x: 46, y: 332, w: 308, h: 352 };
const ROAD = { l: 23, r: 377, t: 308, b: 707 };

function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

function drawCar(g, t, c, x, y, a, u, o = {}) {
  const [bl, bw] = BODY[t], L = bl * u, B = bw * u, l = L / 2, b = B / 2, k = COL[c], flat = t >= 2, r = flat ? u * .16 : u * .26;
  g.save(); g.translate(x + u * .07, y + u * .11); g.rotate(a); g.fillStyle = 'rgba(28,24,58,.34)'; rr(g, -l, -b, L, B, r); g.fill(); g.restore();
  g.save(); g.translate(x, y); g.rotate(a);
  g.fillStyle = '#20223c'; // kola a zrcátka
  for (const px of [-l + L * .17, l - L * .24]) { rr(g, px - u * .13, -b - u * .035, u * .27, B + u * .07, u * .05); g.fill(); }
  g.fillStyle = k.dark; rr(g, l - (flat ? u * .3 : L * .36), -b - u * .09, u * .11, B + u * .18, u * .05); g.fill();
  const m = g.createLinearGradient(0, -b, 0, b); m.addColorStop(0, k.light); m.addColorStop(.22, k.base); m.addColorStop(.75, k.base); m.addColorStop(1, k.dark);
  g.fillStyle = m; rr(g, -l, -b, L, B, flat ? r : [r, r * 1.3, r * 1.3, r]); g.fill();
  const glass = '#25315a', shine = '#8fc4ea';
  let r0, r1; // střecha od–do
  if (flat) {
    g.fillStyle = glass; rr(g, l - u * .24, -b + u * .06, u * .17, B - u * .12, u * .06); g.fill();
    g.fillStyle = shine; rr(g, l - u * .2, -b + u * .1, u * .07, B * .34, u * .03); g.fill();
    if (t > 2) { // boční okna autobusu
      const n = t === 3 ? 5 : 7, s = (L - u * .5) / n;
      g.fillStyle = glass;
      for (let i = 0; i < n; i++) for (const e of [-1, 1]) { rr(g, -l + u * .12 + i * s, e * (b - u * .05) - u * .035, s * .78, u * .07, u * .02); g.fill(); }
    } else { g.strokeStyle = k.dark; g.lineWidth = u * .035; g.beginPath(); g.moveTo(l - u * .52, -b + u * .05); g.lineTo(l - u * .52, b - u * .05); g.stroke(); }
    r0 = -l + u * .1; r1 = l - u * (t === 2 ? .58 : .32);
  } else {
    r0 = -l + L * .15; r1 = l - L * .33;
    g.fillStyle = glass; rr(g, -l + L * .07, -b + u * .08, L * .69, B - u * .16, u * .15); g.fill();
    g.fillStyle = shine; g.globalAlpha = .8; rr(g, r1 + L * .025, -b + u * .15, L * .035, B * .34, u * .02); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = k.dark; g.lineWidth = u * .03; g.beginPath(); g.moveTo(l - L * .21, -b * .5); g.lineTo(l - L * .07, -b * .42); g.moveTo(l - L * .21, b * .5); g.lineTo(l - L * .07, b * .42); g.stroke();
  }
  g.fillStyle = k.base; rr(g, r0, -b + u * .1, r1 - r0, B - u * .2, u * .1); g.fill();
  g.fillStyle = k.light; g.globalAlpha = .55; rr(g, r0 + u * .05, -b + u * .13, r1 - r0 - u * .1, u * .06, u * .03); g.fill(); g.globalAlpha = 1;
  if (t === 1) { g.fillStyle = k.dark; for (const e of [-1, 1]) { rr(g, r0 + u * .04, e * (b - u * .16) - u * .025, r1 - r0 - u * .08, u * .05, u * .02); g.fill(); } }
  g.fillStyle = '#fff6c9'; for (const e of [-1, 1]) { rr(g, l - u * .07, e * b * .68 - u * .08, u * .07, u * .16, u * .03); g.fill(); }
  g.fillStyle = '#ff9b8f'; for (const e of [-1, 1]) { rr(g, -l, e * b * .68 - u * .07, u * .05, u * .14, u * .02); g.fill(); }
  const ink = inkOn(c), mid = (r0 + r1) / 2;
  if (o.fill !== undefined) { // sedadla na střeše se postupně plní
    const cap = Engine.TYPES[t].cap, rows = cap / 2, s = Math.min((r1 - r0) / rows, u * .7), q = Math.min(s * .4, u * .17);
    for (let i = 0; i < cap; i++) {
      const sx = mid + ((rows - 1) / 2 - (i >> 1)) * s, sy = (i % 2 ? 1 : -1) * u * .175;
      g.beginPath(); g.arc(sx, sy, q, 0, 7); g.fillStyle = i < o.fill ? '#fff' : 'rgba(20,18,50,.42)'; g.fill();
      if (i < o.fill) { g.beginPath(); g.arc(sx, sy, q * .58, 0, 7); g.fillStyle = k.dark; g.fill(); }
    }
  } else if (!o.plain) {
    const s = u * .17, ax = r1 - u * .22; // šipka směru
    g.strokeStyle = ink; g.lineWidth = u * .115; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(ax - s * .55, -s); g.lineTo(ax + s * .45, 0); g.lineTo(ax - s * .55, s); g.stroke();
    if (o.tag) { g.save(); g.translate(r0 + u * .24, 0); g.rotate(-a); drawTag(g, u, o.tag); g.restore(); }
    const nx = flat ? (r0 + (o.tag ? u * .5 : 0) + ax - s) / 2 : r0 + u * .27;
    g.translate(nx, 0); g.rotate(-a); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 ${u * (flat ? .52 : .42)}px Overpass,"Trebuchet MS",sans-serif`; g.fillText(c === HIDE ? '?' : Engine.TYPES[t].cap, 0, u * .045);
  }
  g.restore();
}

// Zámek nebo klíč na střeše. Druhá dvojice v levelu má tmavý štítek, aby se nepletla s první.
function drawTag(g, u, { key, pair }) {
  const ink = pair ? '#fff' : '#23264a';
  g.save(); g.scale(u, u);
  g.fillStyle = pair ? '#23264a' : '#fff'; g.beginPath(); g.arc(0, 0, .29, 0, 7); g.fill();
  g.strokeStyle = ink; g.lineWidth = pair ? .035 : 0; if (pair) g.stroke();
  g.fillStyle = ink; g.lineWidth = .065; g.lineCap = 'butt';
  if (key) {
    g.beginPath(); g.arc(-.1, 0, .09, 0, 7); g.stroke();
    g.fillRect(-.02, -.035, .25, .07); g.fillRect(.07, 0, .055, .12); g.fillRect(.17, 0, .055, .12);
  } else {
    rr(g, -.15, -.03, .3, .21, .04); g.fill();
    g.beginPath(); g.arc(0, -.05, .09, Math.PI, 0); g.lineTo(.09, 0); g.moveTo(-.09, -.05); g.lineTo(-.09, 0); g.stroke();
  }
  g.restore();
}

function drawWorks(g, cx, bw, n) { // stání v opravě, n: po kolika dalších vozidlech se otevře
  const w = bw - 10, x = cx - w / 2, h = BAY1 - BAY0;
  g.save(); rr(g, x, BAY0, w, h, 9); g.fillStyle = '#c98a4b'; g.fill(); g.clip();
  g.fillStyle = '#a86c33'; for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(x + (i * 37 + 9) % w, BAY0 + (i * 53 + 14) % h, 5 + i % 3 * 2, 3, i, 0, 7); g.fill(); }
  g.restore();
  for (const y of [BAY0 + 22, BAY1 - 30]) {
    g.save(); g.fillStyle = '#23264a'; g.fillRect(x + 12, y, 5, 22); g.fillRect(x + w - 17, y, 5, 22);
    rr(g, x + 4, y - 3, w - 8, 15, 4); g.fillStyle = '#fff'; g.fill(); g.clip();
    g.fillStyle = '#e8383d'; for (let k = x - 10; k < x + w + 10; k += 22) { g.beginPath(); g.moveTo(k, y + 12); g.lineTo(k + 11, y + 12); g.lineTo(k + 20, y - 3); g.lineTo(k + 9, y - 3); g.fill(); }
    g.restore();
  }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, slotMid, 17, 0, 7); g.fill();
  g.fillStyle = '#23264a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 23px Overpass,"Trebuchet MS",sans-serif'; g.fillText(n, cx, slotMid + 2);
}
const slotMid = (BAY0 + BAY1) / 2;

function drawCone(g, x, y, u, n) { // n: po kolika dalších vozidlech zmizí
  g.save(); g.translate(x, y); g.scale(u, u);
  g.fillStyle = 'rgba(28,24,58,.34)'; g.beginPath(); g.ellipse(.08, .3, .38, .14, 0, 0, 7); g.fill();
  g.fillStyle = '#c2410c'; rr(g, -.34, .17, .68, .17, .06); g.fill();
  const side = (y0, y1, c) => { const w = y => .05 + (y + .4) * .33; g.fillStyle = c; g.beginPath(); g.moveTo(-w(y0), y0); g.lineTo(w(y0), y0); g.lineTo(w(y1), y1); g.lineTo(-w(y1), y1); g.fill(); };
  side(-.42, .22, '#ff7a1a'); side(-.3, -.2, '#fff');
  g.fillStyle = '#fff'; g.beginPath(); g.arc(0, .06, .25, 0, 7); g.fill();
  g.fillStyle = '#23264a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 .4px Overpass,"Trebuchet MS",sans-serif'; if (n) g.fillText(n, 0, .095);
  g.restore();
}

const SKIN = ['#f6c9a0', '#e3a676', '#a8693f', '#ffd9b8', '#7b4a2e'], HAIR = ['#3b2417', '#1d1b2b', '#a5562a', '#e0b35c', '#6d6d80'];
function drawMan(g, c, x, y, s, n) {
  const k = COL[c], look = (n * 7 + (n >> 2)) % 5, hair = (n * 3 + 1) % 5;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = 'rgba(28,24,58,.22)'; g.beginPath(); g.ellipse(2.5, 11.5, 9, 3.2, 0, 0, 7); g.fill();
  g.fillStyle = '#2b2e55'; rr(g, -5, 5, 4.3, 7, 1.6); g.fill(); rr(g, .7, 5, 4.3, 7, 1.6); g.fill();
  g.fillStyle = k.dark; rr(g, -8.4, -3.6, 16.8, 9, 4); g.fill();
  g.fillStyle = k.base; rr(g, -6.6, -5, 13.2, 13, 4.5); g.fill();
  g.fillStyle = k.light; rr(g, -5, -3.6, 3, 8, 1.5); g.fill();
  g.fillStyle = SKIN[look]; g.beginPath(); g.arc(0, -9, 5.7, 0, 7); g.fill();
  g.fillStyle = HAIR[hair]; g.beginPath(); g.arc(0, -10, 6, Math.PI * 1.03, Math.PI * 1.97); g.quadraticCurveTo(2, -11.5, -5.9, -9.7); g.fill();
  if (n % 3 === 0) { g.beginPath(); g.arc(-5, -8, 2.2, 0, 7); g.arc(5, -8, 2.2, 0, 7); g.fill(); }
  g.fillStyle = '#23264a'; g.beginPath(); g.arc(-2, -8.3, .85, 0, 7); g.arc(2, -8.3, .85, 0, 7); g.fill();
  g.restore();
}

function tree(g, x, y, r) {
  g.fillStyle = 'rgba(28,50,40,.26)'; g.beginPath(); g.ellipse(x + r * .3, y + r * .4, r, r * .92, 0, 0, 7); g.fill();
  const blob = (dx, dy, q, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.047 + x; g.moveTo(x + dx, y + dy); g.arc(x + dx + Math.cos(a) * q * .5, y + dy + Math.sin(a) * q * .5, q * .55, 0, 7); } g.fill(); };
  blob(0, 0, r, '#2f8f4e'); blob(-r * .12, -r * .15, r * .74, '#49ad58'); blob(-r * .25, -r * .3, r * .4, '#7ccb68');
}

// Nehybné pozadí. x0–x1 a y1 jsou okraje viditelné plochy, aby město sahalo až ke krajům okna.
function drawCity(g, lv, cell, gx, gy, x0, x1, y0, y1) {
  g.fillStyle = '#8fcb6b'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.fillStyle = '#9ad576'; for (let y = 160, i = 0; y < y1; y += 44, i++) if (i % 2) g.fillRect(x0, y, x1 - x0, 44);
  // chodník s dlažbou
  g.fillStyle = '#ecd9c3'; g.fillRect(x0, y0, x1 - x0, 122 - y0);
  g.strokeStyle = '#dcc4aa'; g.lineWidth = 1; g.beginPath();
  for (let x = Math.floor(x0 / 26) * 26; x < x1; x += 26) { g.moveTo(x, y0); g.lineTo(x, 120); }
  for (let y = 120; y > y0; y -= 26) { g.moveTo(x0, y); g.lineTo(x1, y); } g.stroke();
  // ulice, po které se odjíždí
  g.fillStyle = '#5b5f86'; g.fillRect(x0, 122, x1 - x0, 40);
  rr(g, 0, 122, W, H - 122, [0, 0, 30, 30]); g.fill();
  g.fillStyle = '#fff'; g.fillRect(x0, 118, x1 - x0, 4); g.fillStyle = '#bda58e'; g.fillRect(x0, 122, x1 - x0, 2);
  g.fillStyle = 'rgba(255,255,255,.55)'; for (const [a, b] of [[x0, -14], [W + 14, x1]]) for (let x = a; x < b - 16; x += 34) g.fillRect(x, 141, 18, 2.5);
  // stání
  const bw = W / lv.slots;
  for (let i = 0; i < lv.slots; i++) {
    const cx = bw * (i + .5);
    g.fillStyle = '#6b7099'; rr(g, cx - bw / 2 + 5, BAY0, bw - 10, BAY1 - BAY0, 9); g.fill();
    g.strokeStyle = '#ffd95a'; g.lineWidth = 2.5; g.setLineDash([9, 6]); g.stroke(); g.setLineDash([]);
  }
  // parkoviště
  g.fillStyle = '#7ec061'; rr(g, LOT.x - 3, LOT.y - 3, LOT.w + 6, LOT.h + 6, 16); g.fill();
  const lw = lv.w * cell, lh = lv.h * cell;
  if (LOT.w - lw > 60) for (const [x, y] of [[LOT.x + 16, LOT.y + 20], [LOT.x + LOT.w - 18, LOT.y + LOT.h - 20], [LOT.x + LOT.w - 16, LOT.y + 18], [LOT.x + 16, LOT.y + LOT.h - 18]]) tree(g, x, y, 13);
  g.fillStyle = '#c9cce2'; rr(g, gx - 5, gy - 5, lw + 10, lh + 10, 9); g.fill();
  g.fillStyle = '#7b80a8'; rr(g, gx, gy, lw, lh, 5); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.17)'; g.lineWidth = 1.2; g.beginPath();
  for (let i = 1; i < lv.w; i++) { g.moveTo(gx + i * cell, gy + 3); g.lineTo(gx + i * cell, gy + lh - 3); }
  for (let i = 1; i < lv.h; i++) { g.moveTo(gx + 3, gy + i * cell); g.lineTo(gx + lw - 3, gy + i * cell); } g.stroke();
  // stromy kolem
  for (let x = W + 42, i = 0; x < x1 + 40; x += 74, i++) for (let y = 206, j = 0; y < y1 + 40; y += 92, j++) {
    const r = 21 + (i * 5 + j * 7) % 4 * 4, dx = (i * 31 + j * 17) % 30, dy = (i * 23 + j * 41) % 34;
    if ((i + j * 2) % 5 !== 3) { tree(g, x + dx, y + dy, r); tree(g, W - x - dx, y + 30 - dy, r); }
  }
}
