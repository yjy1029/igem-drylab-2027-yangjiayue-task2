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

// ---------- 高亮用的样式：随当前表示方式换形态 ----------
// 卡通模式下只加棍会被飘带挡住，所以必须同时给 cartoon 染色
function highlightStyle(repr) {
    if (repr === 'stick') return { stick: { color: '#ffa53d', radius: 0.35 } };
    if (repr === 'sphere') return { sphere: { color: '#ffa53d', scale: 1.0 } };
    if (repr === 'line') return { line: { color: '#ffa53d', linewidth: 3 } };
    return {
        cartoon: { color: '#ffa53d', opacity: 1 },
        stick: { color: '#ffa53d', radius: 0.32 },
    };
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

    // ① 整体表示（高亮开启时，整体降透明度，让橙色残基"亮"出来）
    const baseStyle = styleOf(state.repr);
    if (state.contacts && baseStyle.cartoon) {
        baseStyle.cartoon.opacity = 0.5;
    }
    viewer.setStyle({}, baseStyle);

    // ② 目标（配体/发色团/对侧链）叠加洋红球棍
    viewer.addStyle(TARGET[state.struct], { stick: { radius: 0.25, colorscheme: 'magentaCarbon' } });

    // ③ 接触残基高亮 + 标签
    if (state.contacts) {
        const list = contactList(state.struct);
        const resis = list.map((r) => r.resi);

        // 关键在于"跟着当前表示方式换形态"：
        // 卡通模式下必须给 cartoon 染色，否则飘带会挡住橙色棍，只显得"变粗"
        viewer.addStyle({ resi: resis }, highlightStyle(state.repr));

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