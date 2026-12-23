global.window = {};
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'assets', 'data');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort((a, b) => (a === 'extra.js') - (b === 'extra.js'));
for (const f of files) require(path.join(dir, f));
const bank = window.TOPIC_BANK;
const modes = ['conv', 'red', 'deb', 'orat', 'gelo', 'fun'];
const depths = ['leve', 'medio', 'profundo'];
let total = 0, ids = new Set(), dup = 0, bad = [];
const modeTotals = {}, depthTotals = {};
for (const [cat, arr] of Object.entries(bank)) {
  const mc = {}, dc = {};
  arr.forEach((t, i) => {
    if (t.length !== 4) bad.push(cat + ':' + i + ' len');
    const [m, d, pt, en] = t;
    if (!modes.includes(m)) bad.push(cat + ':' + i + ' mode ' + m);
    if (!depths.includes(d)) bad.push(cat + ':' + i + ' depth ' + d);
    if (!pt || !en) bad.push(cat + ':' + i + ' text');
    mc[m] = (mc[m] || 0) + 1; dc[d] = (dc[d] || 0) + 1;
    modeTotals[m] = (modeTotals[m] || 0) + 1; depthTotals[d] = (depthTotals[d] || 0) + 1;
    if (ids.has(pt)) { dup++; console.log('DUP:', pt); } ids.add(pt);
  });
  const missM = modes.filter(m => !mc[m]);
  const missD = depths.filter(d => !dc[d]);
  total += arr.length;
  console.log(cat.padEnd(15), String(arr.length).padStart(2), 'modes', JSON.stringify(mc), 'depths', JSON.stringify(dc), missM.length ? 'MISSING MODES: ' + missM : '', missD.length ? 'MISSING DEPTHS: ' + missD : '');
}
console.log('TOTAL', total, 'DUPLICATES', dup, 'BAD', bad.length, bad);
console.log('MODE TOTALS', modeTotals, 'DEPTH TOTALS', depthTotals);
