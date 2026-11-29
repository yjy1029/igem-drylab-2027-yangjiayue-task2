import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const file = path.join(here, '..', 'clean', '1M17.pdb');
const text = fs.readFileSync(file, 'latin1');
const lines = text.split('\n');

// ---------- ① 解析：每行原子 → 一个对象 ----------
const atoms = [];
for (const line of lines) {
  if (line.length < 54) continue;

  const rec = line.substring(0, 6).trim();
  if (rec !== 'ATOM' && rec !== 'HETATM') continue;

  const resi = parseInt(line.substring(22, 26), 10);
  const x = parseFloat(line.substring(30, 38));
  const y = parseFloat(line.substring(38, 46));
  const z = parseFloat(line.substring(46, 54));

  // 防御：坐标或残基号解析失败时跳过。
  // 否则 NaN 会进入下方比较（NaN < 任何数都是 false），该残基会被静默漏掉且不报错。
  if (!Number.isInteger(resi)) continue;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) continue;

  // 注：原实现里还存了 rec（ATOM/HETATM）。接触残基计算用不到它，
  // 需要区分记录类型时再加回来：rec: rec
  atoms.push({
    resn: line.substring(17, 20).trim(),
    ch: line.substring(21, 22),
    resi: resi,
    el: line.substring(76, 78).trim(),
    x: x,
    y: y,
    z: z,
  });
}
console.log('原子总数 =', atoms.length);

// ---------- ② 分成两组（只要重原子）----------
const targets = atoms.filter((a) => a.resn === 'AQ4' && a.el !== 'H');
const protein = atoms.filter((a) => a.resn !== 'AQ4' && a.el !== 'H');
console.log('目标原子 =', targets.length);
console.log('蛋白原子 =', protein.length);

// ---------- ③ 每个残基到目标的最小平方距离 ----------
const CUT = 5.0;
const CUT2 = CUT * CUT;
const best = {};

for (const p of protein) {
  const key = p.ch + '|' + p.resi + '|' + p.resn;
  for (const t of targets) {
    const dx = p.x - t.x;
    const dy = p.y - t.y;
    const dz = p.z - t.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (best[key] === undefined || d2 < best[key]) {
      best[key] = d2;
    }
  }
}

// ---------- ④ 筛出 ≤ 5 Å，按距离排序 ----------
const contacts = [];
for (const key of Object.keys(best)) {
  const d2 = best[key];
  if (d2 <= CUT2) {
    contacts.push({ key: key, dist: Math.sqrt(d2) });
  }
}
contacts.sort((a, b) => a.dist - b.dist);

console.log('接触残基 =', contacts.length, '（判据：重原子 ≤ ' + CUT + ' Å）');
console.log('------------------------');
for (const c of contacts) {
  console.log(c.key.padEnd(12), c.dist.toFixed(2));
}
