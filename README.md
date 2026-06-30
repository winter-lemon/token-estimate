# Token Estimate

LLM Token 预估工具 — 帮助理解和预估大语言模型的 Token 消耗。

## 功能

1. **Token → 文本生成**：指定目标 token 数量，选择语言模式（全中文/全英文/中英混合），生成接近目标 token 数的内容
2. **文本 → Token 预估**：输入任意文本，实时预估 token 数量，展示字符数、token/字符比、参考价格

## 快速开始

### Web 应用

```bash
cd packages/web
npm install
npm run dev
```

打开浏览器访问 **http://localhost:3000**。

### VSCode 扩展

1. 用 VSCode 打开 `packages/vscode-extension` 目录
2. 按 **F5** 启动扩展开发窗口
3. 在扩展开发窗口中打开任意文件，选中文本即可看到状态栏的 token 数

> **不需要 `npm install`** — 构建产物 `dist/extension.js` 已包含所有依赖。

### Web 应用生产部署

```bash
cd packages/web
npm install
npm run build
npm start
```

## 项目结构

```
token-estimate/
├── packages/
│   ├── web/                  # Web 应用（Next.js 15 + React + TypeScript + Tailwind CSS）
│   └── vscode-extension/     # VSCode 扩展（TypeScript + gpt-tokenizer）
└── README.md
```

## 技术栈

- **Token 计算**：tiktoken（gpt-4o 编码）/ gpt-tokenizer（cl100k_base 编码），兼容 GPT-4、GPT-4o、Claude 等主流模型
- **前端**：Next.js 15 + React + TypeScript + Tailwind CSS
- **VSCode 扩展**：TypeScript + VSCode Extension API + gpt-tokenizer（纯 JS，esbuild 打包）

## 许可

MIT
