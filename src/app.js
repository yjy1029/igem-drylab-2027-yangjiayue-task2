// ---------- 每个结构的高亮目标（后面高亮接触残基还要用）----------
const TARGET = {
    '1EMA': { resn: 'CRO' },
    '1M17': { resn: 'AQ4' },
    '1BRS': { chain: 'D' },
};

// ---------- 全局状态：界面长什么样，全由它决定 ----------
const state = {
    struct: '1EMA',
    repr: 'cartoon',
};

// ---------- 建查看器 ----------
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

// ---------- 渲染：清空 → 加模型 → 蛋白样式 → 目标样式 ----------
function render() {
    viewer.removeAllModels();
    viewer.addModel(window.__DATA__.pdb[state.struct], 'pdb');

    // ① 整个蛋白用一种表示
    viewer.setStyle({}, styleOf(state.repr));

    // ② 目标再叠加一种表示（这就是"组合"）
    viewer.addStyle(TARGET[state.struct], { stick: { radius: 0.25, colorscheme: 'magentaCarbon' } });

    viewer.zoomTo();
    viewer.render();

    syncButtons();
}

// ---------- 按钮高亮状态 ----------
function syncButtons() {
    document.querySelectorAll('.tab').forEach((b) => {
        b.classList.toggle('active', b.dataset.struct === state.struct);
    });
    document.querySelectorAll('.repr').forEach((b) => {
        b.classList.toggle('active', b.dataset.repr === state.repr);
    });
}

// ---------- 绑定事件 ----------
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

// ---------- 启动 ----------
render();