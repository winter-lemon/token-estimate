# Token Estimate — 实现计划

## 项目概览

一个 LLM Token 预估工具集，包含 Web 应用和 VSCode 扩展。

## 核心功能

### Web 应用

1. **Token → 文本生成**：用户指定目标 token 数，选择语言模式（全中文/全英文/中英混合），系统生成接近目标 token 数的内容
2. **文本 → Token 预估**：用户输入任意文本，系统实时预估 token 数量，并展示字符数、token/字符比、参考价格

### VSCode 扩展

1. **选中文本 → 预估 Token**：右键菜单 / 快捷键 Alt+T / 命令面板
2. **状态栏实时显示**：选中文本时，底部状态栏显示 token 数（仅选中时显示，300ms 防抖）
3. **详细信息面板**：Webview 面板展示 token 数、字符数、比例、参考价格
4. **剪贴板预估**：预估剪贴板中的文本内容

## 技术方案

### Web 应用
- **前端**：Next.js 15 + React + TypeScript + Tailwind CSS
- **Token 计算**：tiktoken（gpt-4o 编码 / o200k_base）
- **生成策略**：种子文本 + 迭代填充 + 截断微调

### VSCode 扩展
- **语言**：TypeScript + VSCode Extension API
- **构建工具**：esbuild（bundle 模式）
- **Token 计算**：gpt-tokenizer（纯 JS，cl100k_base 编码）

### 为什么 VSCode 扩展用 gpt-tokenizer 而不是 tiktoken？

| 维度 | tiktoken | gpt-tokenizer |
|------|----------|---------------|
| 依赖 | WASM 动态加载（fs.readFileSync） | 纯 JavaScript |
| esbuild 打包 | ❌ 无法打包 WASM 文件 | ✅ 完整打包 |
| 打包后体积 | N/A | ~1.9MB |
| 编码 | o200k_base (GPT-4o) | cl100k_base (GPT-4) |
| 运行时依赖 | 需要 WASM 文件 | 零依赖 |

**cl100k_base vs o200k_base 差异**：经测试，两种编码在大多数场景下差异很小（总计约 3.3%），主要差异体现在中文文本上（o200k 更省 ~8-20% token）。对于 token 预估场景，cl100k_base 的结果足够准确。

### 性能优化

- **300ms 防抖**：拖动选择时不会频繁触发计算，只在停下后 300ms 计算
- **超大文本截断**：超过 50000 字符自动截断，防止大文件性能问题
- **状态栏即时反馈**：选择后立即显示 `...`，让用户知道正在计算
- **打包产物预构建**：dist/ 已提交，用户无需 npm install 即可 F5 运行

## 项目结构

```
token-estimate/
├── packages/
│   ├── web/                       # Web 应用
│   │   ├── app/
│   │   │   ├── layout.tsx         # 根布局
│   │   │   ├── page.tsx           # 主页面（Tab 切换）
│   │   │   └── globals.css        # 全局样式
│   │   ├── components/
│   │   │   ├── TokenToText.tsx    # 功能1：Token → 文本生成
│   │   │   └── TextToToken.tsx    # 功能2：文本 → Token 预估
│   │   └── lib/
│   │       └── tokenizer.ts       # Token 计算核心（tiktoken）
│   └── vscode-extension/          # VSCode 扩展
│       ├── src/
│       │   ├── extension.ts       # 扩展入口
│       │   ├── tokenizer.ts       # Token 计算核心（gpt-tokenizer）
│       │   ├── statusBar.ts       # 状态栏管理
│       │   └── detailPanel.ts     # 详细信息 Webview 面板
│       └── dist/
│           └── extension.js       # 构建产物（已提交，含所有依赖）
└── README.md
```

## 实施状态

- [x] Web 应用：两个核心功能实现完毕
- [x] VSCode 扩展：右键菜单、状态栏、详情面板、剪贴板预估
- [x] 性能优化：防抖 + 截断
- [x] 构建验证：两个项目均通过
- [x] Git 提交：1 个干净提交
