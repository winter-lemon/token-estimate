# Token Estimate

LLM Token 预估工具集，包含 Web 应用和 VSCode 扩展。

## 项目结构

```
token-estimate/
├── packages/
│   ├── web/                  # Web 应用（Next.js）
│   └── vscode-extension/     # VSCode 扩展
└── README.md
```

## 功能

### Web 应用 (`packages/web`)

1. **Token → 文本生成**：指定 token 数量，选择语言模式（全中文/全英文/中英混合），生成接近目标 token 数的内容
2. **文本 → Token 预估**：输入文本，实时预估 token 数量，含参考价格

```bash
cd packages/web
npm install
npm run dev
```

### VSCode 扩展 (`packages/vscode-extension`)

- 选中文本 → 右键菜单「预估 Token 数量」
- 状态栏实时显示 token 数
- 详细信息面板（统计、价格预估）
- 快捷键：`Alt+T`

```bash
cd packages/vscode-extension
npm install
npm run compile
# 在 VSCode 中按 F5 启动调试
```

## 技术栈

- **Token 计算**：tiktoken（gpt-4o 编码 / o200k_base），兼容 GPT-4、Claude 等主流模型
- **Web**：Next.js 15 + React + TypeScript + Tailwind CSS
- **VSCode 扩展**：TypeScript + VSCode Extension API

## 许可

MIT
