global.window = {};
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const dir = path.join(root, 'assets', 'data');
require(path.join(root, 'assets', 'i18n.js'));

// Ordem de carga: arquivos base, depois extra.js, historia.js e por fim oratoria.js (mesma do index.html)
const order = f => (f === 'extra.js' ? 1 : f === 'historia.js' ? 2 : f === 'oratoria.js' ? 3 : 0);
const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort((a, b) => order(a) - order(b) || a.localeCompare(b));
for (const f of files) require(path.join(dir, f));

const bank = window.TOPIC_BANK;
const categories = window.TA_META.categories.map(c => c.id);
const legacy = ['historia-br', 'historia-mundo'];
const modes = ['conv', 'red', 'deb', 'orat', 'gelo', 'fun'];
const depths = ['leve', 'medio', 'profundo'];
let total = 0, ids = new Set(), dup = 0, bad = [];
const modeTotals = {}, depthTotals = {};
for (const cat of categories) {
  const arr = bank[cat] || [];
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
  console.log(cat.padEnd(15), String(arr.length).padStart(3), 'modes', JSON.stringify(mc), 'depths', JSON.stringify(dc), missM.length ? 'MISSING MODES: ' + missM : '', missD.length ? 'MISSING DEPTHS: ' + missD : '');
}
// Chaves legadas usadas só para migrar ids antigos; não entram na contagem
const orphans = Object.keys(bank).filter(k => !categories.includes(k) && !legacy.includes(k));
if (orphans.length) console.log('ORPHAN CATEGORIES', orphans);
for (const k of legacy) if (!Array.isArray(bank[k])) console.log('MISSING LEGACY', k);
console.log('CATEGORIES', categories.length, 'FILES', files.length);
console.log('TOTAL', total, 'DUPLICATES', dup, 'BAD', bad.length, bad);
console.log('MODE TOTALS', modeTotals, 'DEPTH TOTALS', depthTotals);
