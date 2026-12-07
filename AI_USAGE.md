# AI_USAGE.md

> 题目要求：说明**哪些部分由 AI 生成**，以及**所使用的环境与模型**。

## 使用环境与模型

| 项 | 内容 |
|---|---|
| 工具 | DeepSeek Harness（桌面版，支持读写文件与执行命令的编码助手） |
| 模型 | DeepSeek（deepseek-flash 编码模型） |
| 使用时间 | 2026-11-24 ~ 2026-12-09 |
| 操作系统 | Windows 11 |
| 运行时 | Node.js v26.13.1 / npm 11.20.0 |
| 编辑器 | Visual Studio Community 2026 |

## 逐模块记录

| 模块 / 文件 | AI 参与程度 | 具体做了什么 | 我的验证方式 |
|---|---|---|---|
| `docs/ENVIRONMENT.md`、`docs/PREP-CHECKLIST.md` | **完全 AI 生成** | 依据题目要求整理环境清单与准备手册 | 逐条对照题目"技术限制"核对，删掉了 conda/PyMOL 等无关项 |
| `prep/raw/*.pdb` | 数据本身非 AI 生成 | AI 编写 `fetch-pdb.mjs` 从 RCSB 下载，并记录 sha256 | 用 `Get-FileHash` 重算，与记录一致；文件头 `HEADER` 行含 PDB 编号 |
| `prep/notes.md` | **完全 AI 生成** | 体检三个 PDB 的记录类型/链/残基组成，发现 `CRO`/`MSE` 是 HETATM、1BRS 有 6 条链 | 用 `Select-String` / `Group-Object` 自行复核统计数字 |
| `prep/scripts/fetch-pdb.mjs` | **完全 AI 生成** | 下载脚本（Node 内置 fetch + crypto） | 跑一次，核对字节数与 sha256 |
| `prep/scripts/clean-pdb.mjs` | **AI 给骨架，我手打并理解** | AI 提供配置表结构与过滤四道关卡；我逐行重打并补充注释 | 验收数字：1EMA 1771 / 1M17 2540 / 1BRS 1559，且 `HOH` 清零、1BRS 只剩 A/D |
| `prep/scripts/contacts-1m17.mjs` | **AI 提供完整实现，我理解后使用** | 单结构版接触残基计算（解析、双重循环、字典取最小值） | 输出 20 个残基，MET769 以 2.70 Å 排第一，与文献中的铰链氢键一致 |
| `prep/scripts/contacts.mjs` | **AI 给骨架与占用位代码，我填写核心函数** | 三结构 + JSON 输出；我按 TODO A/B 补全 `parseAtoms` 与 `computeSet` | 四个 set 分别 26 / 20 / 22 / 19；`JSON.parse` 校验通过 |
| `build/build.mjs` | **完全 AI 生成** | 把库 + 数据 + 源码内联成单文件 | 复制到空目录双击可运行；检查 `<script src>`、`<link href>`、`@import` 均为 0 |
| `src/index.html`、`src/style.css` | **AI 起草，我调整** | 页面骨架与配色/布局 | 逐次 `npm run build` 后刷新观察 |
| `src/app.js` | **AI 提供代码示例与逐段讲解，我逐步编写；AI 多次直接修复** | 结构切换、表示切换、接触残基高亮与标签、状态驱动渲染 | 每步都在浏览器里验：点击、切换、开关高亮；控制台核对 `window.__DATA__` 的残基数量 |
| `README.md` 三问 | **AI 起草，我核对事实并改写** | 生物学意义、设计取舍、最耗时环节 | 与 `prep/contacts/*.json` 的实际数字核对；第三问按我自己的排查过程调整 |

## 踩过的坑（pitfalls）

1. **PowerShell 执行策略禁止运行 `.ps1`**：`npm` 会命中 `npm.ps1` 而报错。解决：统一改用 `npm.cmd`，或 `powershell -ExecutionPolicy Bypass -File`。
2. **`.ps1` 文件编码**：PowerShell 5.1 按 ANSI 读取无 BOM 的 UTF-8 脚本，中文注释会把语法搞崩。解决：脚本保存为 **UTF-8 with BOM**。
3. **PDB 的 HETATM 不等于"杂质"**：1EMA 的 `CRO`（发色团）与 `MSE`（硒代甲硫氨酸）都是 HETATM，却属于蛋白链。必须按**残基名白名单**过滤，而不是按记录类型。
4. **1BRS 有 6 条链**（A/B/C = barnase，D/E/F = barstar）：只保留 A、D，否则接触残基会混入晶体堆积造成的假界面（A–B 最近距离也只有 3.03 Å）。
5. **`file://` 下 `fetch` 本地文件被拦**：改为构建时把数据注入成 `window.__DATA__`。
6. **内联 JS 里的 `</script>`** 会提前闭合标签：用 `JSON.stringify` 生成字面量，并在 `build.mjs` 中用函数式 `replace` 避免 `$&` 被当成替换模式。
7. **标签越切越多**：`removeAllModels()` 不会清除 label，需要额外调 `removeAllLabels()`。
8. **只用 `addStyle(..., {stick})` 做高亮在卡通模式下几乎看不见**：橙色棍被不透明的飘带挡住（试过给卡通染色，视觉过重，最终保留原方案）。
9. **1BRS 的目标是整条链**：若统一用球棍会把整条链糊成一片，改为"目标链用飘带染色"。
10. **GitHub 推送不稳定**：多次出现 `Connection was reset` / 连不上 443。提交先在本地累积，网络恢复后 `git push` 一次补齐。

## 最有效的 prompt（most effective prompts）

1. "我在 Windows 上，只有 Node，没有 Python。请只用 Node 标准库给我完成任务 X 的脚本，不要第三方依赖。"
2. "这是 PDB 文件第 0–80 列的字段定义，请解释 `substring(17,20)` 取到的是什么，并说明为什么不能用 `split(' ')`。"
3. "我是初学者，请把这段代码逐行解释：每行做什么、为什么需要、写错会怎样。"
4. "我跑出 `SyntaxError: Identifier 'atoms' has already been declared`，代码贴在下面，请指出是重复声明还是作用域问题。"（贴完整报错原文，定位最快）
5. "把这个单结构脚本改造成配置驱动：三个结构只有『链』和『HETATM 白名单』不同，其余逻辑共用。"
