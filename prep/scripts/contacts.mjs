import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;

// ============================================================================
// 1. 配置：三个结构、四个 set（这部分是"数据"，我已经写好，你不用改）
// ============================================================================
const jobs = [
  {
    pdb: '1EMA',
    sets: [
      {
        id: 'CRO-contacts',
        proteinChain: 'A',
        targetLabel: 'CRO (chromophore)',
        isTarget: (a) => a.resn === 'CRO',
        isProtein: (a) => a.resn !== 'CRO',
      },
    ],
  },
  {
    pdb: '1M17',
    sets: [
      {
        id: 'AQ4-contacts',
        proteinChain: 'A',
        targetLabel: 'AQ4 (erlotinib)',
        isTarget: (a) => a.resn === 'AQ4',
        isProtein: (a) => a.resn !== 'AQ4',
      },
    ],
  },
  {
    pdb: '1BRS',
    sets: [
      {
        id: 'A-D',
        proteinChain: 'A',
        targetLabel: 'Chain D',
        isTarget: (a) => a.ch === 'D',
        isProtein: (a) => a.ch === 'A',
      },
      {
        id: 'D-A',
        proteinChain: 'D',
        targetLabel: 'Chain A',
        isTarget: (a) => a.ch === 'A',
        isProtein: (a) => a.ch === 'D',
      },
    ],
  },
];

// ============================================================================
// 2. 解析：把 PDB 文本变成原子对象数组
// ============================================================================
// 【TODO A】照 contacts-1m17.mjs 里「① 解析」那一段搬过来，
//           把里面的 console.log 删掉，最后 return atoms。
//           验收：跑起来后三个结构分别打印 1771 / 2540 / 1559
function parseAtoms(text) {
  const atoms = [];
    for (const line of text.split('\n')) {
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

  return atoms;
}

// ============================================================================
// 3. 计算一个 set 的接触残基
// ============================================================================
// 【TODO B】照 contacts-1m17.mjs 里「③ 双重循环」+「④ 筛选排序」搬过来，
//           唯一改动：判断目标/蛋白时用 set.isTarget(a) / set.isProtein(a)，
//           不要写死 'AQ4'。
//           验收：四个 set 分别打印 26 / 20 / 22 / 19
function computeSet(atoms, set) {
  // ⬇⬇⬇ TODO B 填在这里 ⬇⬇⬇
  const CUT2 = 25; // 5 Å 的平方：比较平方距离，避免每次都开方

  // ---- B-1：分成两组（用配置里存的函数来判断，而不是写死 'AQ4'）----
  const targets = atoms.filter((a) => set.isTarget(a) && a.el !== 'H');
  const protein = atoms.filter((a) => set.isProtein(a) && a.el !== 'H');

  // ---- B-2：每个残基到目标的最小平方距离 ----
  // 一个残基有多个原子，最后只保留"最近的那个原子"的距离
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

  // ---- B-3：筛出 ≤ 5 Å，把 key 拆回四个字段 ----
  const residues = [];
  for (const key of Object.keys(best)) {
    const d2 = best[key];
    if (d2 > CUT2) continue;

    const parts = key.split('|'); // 'A|769|MET' → ['A', '769', 'MET']
    residues.push({
      chain: parts[0],
      resi: parseInt(parts[1], 10),
      resn: parts[2],
      // 保留 2 位小数，但仍然是"数字"（不能用 toFixed，那会变成字符串）
      minDist: Math.round(Math.sqrt(d2) * 100) / 100,
    });
  }

  // ---- B-4：按距离升序 ----
  residues.sort((a, b) => a.minDist - b.minDist);

  return {
    id: set.id,
    proteinChain: set.proteinChain,
    targetLabel: set.targetLabel,
    residues: residues,
  };
  // ⬆⬆⬆ TODO B 结束 ⬆⬆⬆
}

// ============================================================================
// 4. 主流程（读文件 → 计算 → 写 JSON，这部分也不用改）
// ============================================================================
for (const job of jobs) {
  const inFile = path.join(here, '..', 'clean', job.pdb + '.pdb');
  const text = fs.readFileSync(inFile, 'latin1');

  const atoms = parseAtoms(text);
  console.log(job.pdb, ' 原子 =', atoms.length);

  const out = {
    pdb: job.pdb,
    criterion: { cutoffA: 5.0, atomType: 'heavy' },
    sets: [],
  };

  for (const set of job.sets) {
    const result = computeSet(atoms, set);
    out.sets.push(result);
    console.log('   ', set.id, '残基 =', result.residues.length);
  }

  const outFile = path.join(here, '..', 'contacts', job.pdb + '.json');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(out, null, 2), 'utf8');
  console.log('    ->', outFile);
}
