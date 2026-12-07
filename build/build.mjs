import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const ROOT = path.join(here, '..');

const readSrc = (p) => fs.readFileSync(path.join(ROOT, 'src', p), 'utf8');
const readFile = (p) => fs.readFileSync(path.join(ROOT, p));

// 1) 3Dmol 库（离线内联）
const LIBS = readFile('node_modules/3dmol/build/3Dmol-min.js').toString('utf8');

// 2) 三个结构的坐标 + 接触残基
const pdb = {};
const contacts = {};
for (const id of ['1EMA', '1M17', '1BRS']) {
  pdb[id] = fs.readFileSync(path.join(ROOT, 'prep', 'clean', id + '.pdb'), 'latin1');
  contacts[id] = JSON.parse(fs.readFileSync(path.join(ROOT, 'prep', 'contacts', id + '.json'), 'utf8'));
}
const DATA = JSON.stringify({ pdb, contacts });

// 3) 把 src/index.html 里的占位符替换成真内容
let html = readSrc('index.html');

// 用函数形式做替换，避免被替换内容里的 $& 之类的字符干扰
html = html.replace('/*__CSS__*/', () => readSrc('style.css'));
html = html.replace('/*__LIBS__*/', () => LIBS);
html = html.replace('/*__DATA__*/{}', () => DATA);
html = html.replace('/*__APP__*/', () => readSrc('app.js'));

const out = path.join(ROOT, 'index.html');
fs.writeFileSync(out, html, 'utf8');

const kb = (Buffer.byteLength(html) / 1024).toFixed(0);
console.log('built:', out);
console.log('size :', kb, 'KB');
console.log('pdb  :', Object.keys(pdb).map((k) => k + '=' + (pdb[k].length / 1024).toFixed(0) + 'KB').join('  '));
console.log('set  :', Object.keys(contacts).map((k) => k + '=' + contacts[k].sets.length).join('  '));
