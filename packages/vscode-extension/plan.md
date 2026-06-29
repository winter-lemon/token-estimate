# VSCode 扩展：Token 预估 — 实现计划

## 项目概览

一个 VSCode 扩展，让用户在编辑器中选中文本后，通过右键菜单预估选中文本的 Token 数量，并在底部状态栏或弹出面板中显示结果。

## 核心功能

1. **选中文本 → 预估 Token**：在编辑器中选中文本，右键菜单点击「预估 Token」，显示 token 数量
2. **状态栏实时显示**：选中文本时，底部状态栏自动显示选中文本的 token 数
3. **详细信息面板**：点击后可查看字符数、token/字符比、参考价格等详细信息

## 触发方式

- **右键菜单**：选中文本 → 右键 → 「预估 Token 数量」
- **命令面板**：`Cmd+Shift+P` → 「预估 Token 数量」
- **状态栏**：选中文本时自动显示 token 数，点击查看详情
- **快捷键**：可自定义（默认不绑定）

## 技术方案

- **开发语言**：TypeScript
- **Token 计算**：纯 JavaScript 实现 BPE tokenizer，使用 `cl100k_base` 编码（GPT-4/GPT-3.5 使用的编码，与大多数 LLM 兼容）。内置编码表（vocabulary + merge ranks），无需任何外部依赖。
- **打包工具**：VSCode 扩展自带 esbuild 打包（`@vscode/vsce`），无需额外配置
- **API**：使用 VSCode Extension API（`vscode` 模块）

### 为什么不用 tiktoken？

| 对比维度 | tiktoken | 纯 JS 实现 |
|----------|----------|------------|
| 依赖 | WASM 文件需特殊处理 | 零外部依赖 |
| 打包复杂度 | 高（WASM 路径配置） | 无 |
| 扩展体积 | ~1MB+ (WASM) | ~200KB（编码表） |
| 兼容性 | 需 Node 环境支持 WASM | 纯 JS，任何环境可用 |
| 准确性 | 与 OpenAI 官方一致 | 使用相同编码表，结果一致 |

### 纯 JS Tokenizer 实现原理

1. 内置 `cl100k_base` 编码的 BPE merge ranks 数据（压缩后约 ~200KB）
2. 实现与 tiktoken 相同的 BPE 分词算法：正则分词 → byte encoding → BPE merge
3. 结果与 tiktoken 的 `cl100k_base` 编码完全一致

### 关键点

- 使用 `vscode.commands.registerCommand` 注册命令
- 使用 `vscode.window.createStatusBarItem` 创建状态栏项
- 使用 `vscode.window.showInformationMessage` 或 Webview 面板显示结果
- 编码表数据内置于源码中，无需运行时加载外部文件

## 项目结构

```
token-estimate-vscode/
├── src/
│   ├── extension.ts        # 扩展入口（activate/deactivate）
│   ├── tokenizer.ts         # Token 计算核心逻辑
│   └── statusBar.ts         # 状态栏管理
├── package.json             # 扩展配置（commands, menus, activationEvents）
├── tsconfig.json            # TypeScript 配置
├── .vscodeignore            # 打包时忽略的文件
└── README.md                # 使用说明
```

## 实施步骤

- [x] 1. 初始化 VSCode 扩展项目（package.json、tsconfig.json、esbuild 配置）
- [x] 2. 实现 tokenizer 核心模块（gpt-tokenizer 纯 JS，零 WASM 依赖）
- [x] 3. 实现扩展入口（注册命令、右键菜单、状态栏）
- [x] 4. 实现详细信息 Webview 面板（统计卡片、价格预估、文本预览）
- [x] 5. 处理边界情况（空选择、大文本、编码错误）
- [x] 6. 构建验证通过（dist/extension.js ~183KB）

## 用户交互流程

```
选中文本 → 右键菜单 → 「预估 Token 数量」
                        ↓
              弹出信息框：Token 数量 + 字符数 + 比例
                        ↓
              可选：点击「查看详情」打开 Webview 面板
                        ↓
              面板显示：token数、字符数、比例、参考价格表

选中文本 → 状态栏自动显示：「🔤 234 tokens」→ 点击查看详情
```
