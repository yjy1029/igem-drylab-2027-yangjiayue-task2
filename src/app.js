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
};

const viewer = $3Dmol.createViewer('viewer', {
    backgroundColor: '#0b1118',
    antialias: true,
});

// ---------- 四种表示方式 ----------
function styleOf(repr) {
    if (repr === 'stick') return { stick: { radius: 0.15, colorscheme: 'chainHetatm' } };
    if (repr === 'sphere') return { sphere: { scale: 0.45, colorscheme: 'chainHetatm' } };
    if (repr === 'line') return { line: { linewidth: 1.2, colorscheme: 'chainHetatm' } };
    return { cartoon: { color: '#4a7d8c', opacity: 0.95 } };
}

// ---------- 目标（配体/发色团/对侧链）的样式 ----------
// 1EMA/1M17 的目标是小分子 → 洋红球棍（少量原子，细）
// 1BRS 的目标是整条 D 链（772 个原子）→ 用飘带染紫，否则整条链糊成一片棍子
function targetStyle(id, repr) {
  if (id !== '1BRS') {
    return { stick: { radius: 0.25, colorscheme: 'magentaCarbon' } };
  }
  if (repr === 'stick') return { stick: { color: '#a97cf0', radius: 0.2 } };
  if (repr === 'sphere') return { sphere: { color: '#a97cf0', scale: 1.0 } };
  if (repr === 'line') return { line: { color: '#a97cf0', linewidth: 2 } };
  return { cartoon: { color: '#a97cf0' } };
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

    viewer.addModel(window.__DATA__.pdb[state.struct], 'pdb');

    // ① 整体表示
    viewer.setStyle({}, styleOf(state.repr));

    // ② 目标（配体/发色团/对侧链）
    viewer.addStyle(TARGET[state.struct], targetStyle(state.struct, state.repr));

    // ③ 接触残基高亮 + 标签
    if (state.contacts) {
        const list = contactList(state.struct);
        const resis = list.map((r) => r.resi);

        viewer.addStyle({ resi: resis }, { stick: { color: '#ffa53d', radius: 0.18 } });

        if (state.labels) addContactLabels(list);
    }

    viewer.zoomTo();
    viewer.render();
    syncButtons();
}

// ---------- 同步按钮高亮 ----------
function syncButtons() {
    document.querySelectorAll('.tab').forEach((b) => {
        b.classList.toggle('active', b.dataset.struct === state.struct);
    });
    document.querySelectorAll('.repr').forEach((b) => {
        b.classList.toggle('active', b.dataset.repr === state.repr);
    });
    document.querySelectorAll('.toggle').forEach((b) => {
        b.classList.toggle('active', state[b.dataset.toggle]);
    });
}

// ---------- 事件 ----------
document.querySelectorAll('.tab').forEach((b) => {
    b.addEventListener('click', () => {
        state.struct = b.dataset.struct;
        render();
    });
});

document.querySelectorAll('.repr').forEach((b) => {
    b.addEventListener('click', () => {
        state.repr = b.dataset.repr;
        render();
    });
});

document.querySelectorAll('.toggle').forEach((b) => {
    b.addEventListener('click', () => {
        const key = b.dataset.toggle;   // 'contacts' 或 'labels'
        state[key] = !state[key];
        render();
    });
});

// ---------- 启动 ----------
render();