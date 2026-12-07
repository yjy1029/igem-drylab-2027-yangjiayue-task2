const viewer = $3Dmol.createViewer('viewer', {
    backgroundColor: '#0b1118',
    antialias: true,
});

const buttons = document.querySelectorAll('.tab');

function show(id) {
    // 关键：先清空旧模型，否则三个结构会叠在一起
    viewer.removeAllModels();

    viewer.addModel(window.__DATA__.pdb[id], 'pdb');
    viewer.setStyle({}, { cartoon: { color: '#4a7d8c' } });
    viewer.zoomTo();
    viewer.render();

    // 把当前按钮标成 active，其它取消
    buttons.forEach((b) => b.classList.toggle('active', b.dataset.id === id));
}

buttons.forEach((b) => {
    b.addEventListener('click', () => show(b.dataset.id));
});

show('1EMA');   // 页面打开时默认显示第一个