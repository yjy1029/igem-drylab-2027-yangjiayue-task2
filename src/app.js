// ---------- 每个结构的高亮目标 ----------
const TARGET = {
    '1EMA': { resn: 'CRO' },
    '1M17': { resn: 'AQ4' },
    '1BRS': { chain: 'D' },
};

// ---------- 全局状态 ----------
const state = {
    struct: '1EMA',
    repr: 'cartoon',
    contacts: false,   // 是否高亮接触残基
    labels: true,      // 是否显示标签
    measure: false,    // 是否处于"任意两原子测距"模式
    palette: 'default', // 配色方案：default / cvd（色盲友好）
};

// ---------- 配色方案 ----------
// cvd 采用 Okabe-Ito 色板（对红绿色盲友好）：天蓝 / 橙 / 蓝绿 / 洋红紫
const PALETTES = {
    default: { protein: '#4a7d8c', highlight: '#ffa53d', target: '#ff2d95', chain: '#a97cf0' },
    cvd: { protein: '#56b4e9', highlight: '#e69f00', target: '#009e73', chain: '#cc79a7' },
};

const pal = () => PALETTES[state.palette];

const viewer = $3Dmol.createViewer('viewer', {
    backgroundColor: '#0b1118',
    antialias: true,
});

// ---------- 四种表示方式 ----------
function styleOf(repr) {
    if (repr === 'stick') return { stick: { radius: 0.15, colorscheme: 'chainHetatm' } };
    if (repr === 'sphere') return { sphere: { scale: 0.45, colorscheme: 'chainHetatm' } };
    if (repr === 'line') return { line: { linewidth: 1.2, colorscheme: 'chainHetatm' } };
    return { cartoon: { color: pal().protein, opacity: 0.95 } };
}

// ---------- 目标（配体/发色团/对侧链）的样式 ----------
// 1EMA/1M17 的目标是小分子 → 洋红球棍（少量原子，细）
// 1BRS 的目标是整条 D 链（772 个原子）→ 用飘带染紫，否则整条链糊成一片棍子
function targetStyle(id, repr) {
  if (id !== '1BRS') {
    // 标准配色沿用 3Dmol 的 magentaCarbon（氮/氧等杂原子保留各自颜色）
    // 色盲友好配色改用单一色（蓝绿），避免红绿混淆
    if (state.palette === 'cvd') return { stick: { radius: 0.25, color: pal().target } };
    return { stick: { radius: 0.25, colorscheme: 'magentaCarbon' } };
  }
  if (repr === 'stick') return { stick: { color: pal().chain, radius: 0.2 } };
  if (repr === 'sphere') return { sphere: { color: pal().chain, scale: 1.0 } };
  if (repr === 'line') return { line: { color: pal().chain, linewidth: 2 } };
  return { cartoon: { color: pal().chain } };
}

// ---------- 任意两原子测距 ----------
let picks = [];              // 已选中的原子（最多 2 个）

function clearMeasure() {
    viewer.removeAllShapes();     // 清掉所有球、圆柱、距离标签
    picks = [];
    document.getElementById('info').classList.add('hidden');
    viewer.render();
}

function measureClick(atom) {
    if (!atom) return;

    picks.push(atom);

    // 选中的原子用小蓝球标记
    viewer.addSphere({
        center: { x: atom.x, y: atom.y, z: atom.z },
        radius: 0.32,
        color: '#7fd3e8',
        opacity: 0.95,
    });

    if (picks.length < 2) {
        showInfo('<b>已选 1 个原子</b><span>' + atom.resn + ' ' + atom.resi + '</span><em>再点一个原子</em>');
        viewer.render();
        return;
    }

    const a = picks[0];
    const b = picks[1];
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = a.z - b.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    // 两点之间画一根细圆柱
    viewer.addCylinder({
        start: { x: a.x, y: a.y, z: a.z },
        end: { x: b.x, y: b.y, z: b.z },
        radius: 0.055,
        color: '#7fd3e8',
    });

    // 中点标距离
    viewer.addLabel(dist.toFixed(2) + ' Å', {
        position: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 },
        fontSize: 12,
        fontColor: '#d9f4ff',
        backgroundColor: '#0d1620',
        backgroundOpacity: 0.9,
        borderThickness: 0,
        inFront: true,
        showBackground: true,
    });

    showInfo(
        '<b>' + dist.toFixed(2) + ' Å</b>' +
        '<span>' + a.resn + a.resi + ' (' + a.chain + ') ↔ ' + b.resn + b.resi + ' (' + b.chain + ')</span>' +
        '<em>继续点选可测下一段</em>'
    );

    picks = [];        // 允许连续测多段
    viewer.render();
}

// ---------- 信息卡 ----------
function showInfo(html) {
    const box = document.getElementById('info');
    box.innerHTML = html;
    box.classList.remove('hidden');
}

// ---------- 点击残基：显示名称/编号/到目标的最小距离 ----------
let contactIndex = {};

function buildContactIndex(id) {
    const map = {};
    for (const set of window.__DATA__.contacts[id].sets) {
        for (const r of set.residues) {
            map[r.chain + '|' + r.resi] = r;
        }
    }
    return map;
}

function isTargetAtom(atom) {
    const t = TARGET[state.struct];
    if (t.resn && atom.resn === t.resn) return true;
    if (t.chain && atom.chain === t.chain) return true;
    return false;
}

function onAtomClick(atom) {
    // 测距模式下，点击不再是"看残基信息"，而是"选点"
    if (state.measure) {
        measureClick(atom);
        return;
    }

    const box = document.getElementById('info');

    if (!atom) {
        box.classList.add('hidden');
        return;
    }

    const c = contactIndex[atom.chain + '|' + atom.resi];

    let html = '<b>' + atom.resn + ' ' + atom.resi + '</b>';
    html += '<span>' + atom.chain + ' 链</span>';

    if (c) {
        html += '<em>距目标 ' + c.minDist.toFixed(2) + ' Å</em>';
        html += '<small>接触残基</small>';
    } else if (isTargetAtom(atom)) {
        html += '<em>高亮目标</em>';
    } else {
        html += '<small>非接触残基</small>';
    }

    box.innerHTML = html;
    box.classList.remove('hidden');
}

// ---------- 把 JSON 里所有 set 的残基汇总成一个数组 ----------
// 1EMA/1M17 只有 1 个 set；1BRS 有 2 个（A侧 + D侧），这里合并
function contactList(id) {
    const out = [];
    for (const set of window.__DATA__.contacts[id].sets) {
        for (const r of set.residues) out.push(r);
    }
    return out;
}

// ---------- 给每个接触残基加文字标签 ----------
function addContactLabels(list) {
    for (const r of list) {
        // 3Dmol 的标签必须给一个"三维坐标"，所以先找这个残基的 CA 原子
        const atoms = viewer.selectedAtoms({ resi: r.resi, atom: 'CA' });
        if (atoms.length === 0) continue;
        const ca = atoms[0];

        viewer.addLabel(r.resn + r.resi, {
            position: { x: ca.x, y: ca.y, z: ca.z },
            fontSize: 10,
            fontColor: '#ffd9a8',
            backgroundColor: '#241a10',
            backgroundOpacity: 0.75,
            borderThickness: 0,
            inFront: true,
            showBackground: true,
        });
    }
}

// ---------- 渲染 ----------
function render() {
    viewer.removeAllModels();
    viewer.removeAllLabels();   // 标签不属于"模型"，要单独清
    viewer.removeAllShapes();   // 测距的球/线也要清
    picks = [];
    document.getElementById('info').classList.add('hidden');

    viewer.addModel(window.__DATA__.pdb[state.struct], 'pdb');

    // ① 整体表示
    viewer.setStyle({}, styleOf(state.repr));

    // ② 目标（配体/发色团/对侧链）
    viewer.addStyle(TARGET[state.struct], targetStyle(state.struct, state.repr));

    // ③ 接触残基高亮 + 标签
    if (state.contacts) {
        const list = contactList(state.struct);
        const resis = list.map((r) => r.resi);

        viewer.addStyle({ resi: resis }, { stick: { color: pal().highlight, radius: 0.18 } });

        if (state.labels) addContactLabels(list);
    }

    viewer.zoomTo();
    viewer.render();
    syncButtons();

    // 点击原子 → 显示信息卡（每次 render 后重新绑定，因为模型被重建了）
    contactIndex = buildContactIndex(state.struct);
    viewer.setClickable({}, true, onAtomClick);
}

// ---------- 同步按钮高亮 ----------
function syncButtons() {
    document.querySelectorAll('.tab').forEach((b) => {
        b.classList.toggle('active', b.dataset.struct === state.struct);
    });
    document.querySelectorAll('.repr[data-repr]').forEach((b) => {
        b.classList.toggle('active', b.dataset.repr === state.repr);
    });
    document.querySelectorAll('.toggle').forEach((b) => {
        b.classList.toggle('active', state[b.dataset.toggle]);
    });
    document.querySelectorAll('[data-palette]').forEach((b) => {
        b.classList.toggle('active', b.dataset.palette === state.palette);
    });
}

// ---------- 事件 ----------
document.querySelectorAll('.tab').forEach((b) => {
    b.addEventListener('click', () => {
        state.struct = b.dataset.struct;
        render();
    });
});

document.querySelectorAll('.repr[data-repr]').forEach((b) => {
    b.addEventListener('click', () => {
        state.repr = b.dataset.repr;
        render();
    });
});

document.querySelectorAll('.toggle').forEach((b) => {
    b.addEventListener('click', () => {
        const key = b.dataset.toggle;   // 'contacts' / 'labels' / 'measure'
        state[key] = !state[key];
        if (key === 'measure' && !state.measure) {
            clearMeasure();             // 退出测距模式时把线清掉
        }
        render();
    });
});

// 配色切换
document.querySelectorAll('[data-palette]').forEach((b) => {
    b.addEventListener('click', () => {
        state.palette = b.dataset.palette;
        render();
    });
});

// 清除测距
document.getElementById('btn-clear-measure').addEventListener('click', clearMeasure);

// ---------- 导出当前视口为 PNG ----------
document.getElementById('btn-export').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = viewer.pngURI();
    a.download = 'protein-' + state.struct + '.png';
    a.click();
});

// ---------- 窗口尺寸变化时重算画布（窄屏/手机必需）----------
// 3Dmol 的画布尺寸是在 createViewer 时确定的，不调用 resize() 的话
// 旋转屏幕或调整窗口后，画面会被拉伸或留白。
window.addEventListener('resize', () => {
    viewer.resize();
    viewer.render();
});

// ---------- 启动 ----------
render();