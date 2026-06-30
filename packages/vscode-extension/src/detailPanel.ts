/**
 * 详细信息 Webview 面板
 *
 * 在 VSCode 中打开一个 Webview 面板，展示 token 预估的详细信息。
 *
 * ## 面板内容
 * - Token 统计卡片（token 数、字符数、比例、行数）
 * - 参考价格预估表（7 个主流模型）
 * - 文本预览（截断显示，最多 500 字符）
 *
 * ## 触发方式
 * - 右键菜单预估后点击「查看详情」按钮
 * - 点击状态栏的 token 数
 * - 命令面板「Token 预估：预估剪贴板内容」
 */

import * as vscode from 'vscode';
import { getTokenDetails, estimatePrice, formatPrice } from './tokenizer';

/**
 * 创建或显示详情面板
 *
 * @param context - VSCode 扩展上下文
 * @param text - 要分析的文本（可选，不传则从当前编辑器选中文本获取）
 */
export function showDetailPanel(
  context: vscode.ExtensionContext,
  text?: string,
): void {
  // 如果没有传入文本，从当前编辑器的选中文本获取
  if (!text) {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.selection.isEmpty) {
      vscode.window.showInformationMessage('请先选中文本');
      return;
    }
    text = editor.document.getText(editor.selection);
  }

  const details = getTokenDetails(text);
  const prices = estimatePrice(details.count);

  // 创建 Webview 面板（在编辑器侧边打开）
  const panel = vscode.window.createWebviewPanel(
    'tokenDetail',           // 面板唯一标识
    'AI 用量详情',         // 面板标题
    vscode.ViewColumn.Beside, // 在编辑器旁边打开
    {
      enableScripts: true,           // 允许运行 JS（用于未来扩展）
      retainContextWhenHidden: true, // 切换标签页时保留内容
    },
  );

  panel.webview.html = getWebviewContent(details, prices, text);
}

/**
 * 生成 Webview 的 HTML 内容
 *
 * 使用 VSCode 的 CSS 变量（--vscode-*）适配主题色，
 * 支持亮色/暗色主题自动切换。
 */
function getWebviewContent(
  details: { count: number; chars: number; ratio: number; lines: number },
  prices: { model: string; inputCost: number; outputCost: number }[],
  text: string,
): string {
  // 文本预览截断（最多 500 字符）
  const preview =
    text.length > 500 ? text.slice(0, 500) + '\n... (已截断)' : text;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Token 预估详情</title>
  <style>
    /* 使用 VSCode CSS 变量，自动适配亮色/暗色主题 */
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, sans-serif);
      font-size: var(--vscode-font-size, 13px);
      color: var(--vscode-foreground);
      background: var(--vscode-editor-background);
      padding: 20px;
      line-height: 1.6;
    }
    .card {
      background: var(--vscode-editor-inactiveSelectionBackground, #f0f0f0);
      border: 1px solid var(--vscode-panel-border, #e0e0e0);
      border-radius: 8px;
      padding: 16px;
      margin-bottom: 16px;
    }
    /* 统计卡片：2 列网格布局 */
    .stats {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
      margin-bottom: 16px;
    }
    .stat-item {
      background: var(--vscode-editor-inactiveSelectionBackground, #f8f8f8);
      border-radius: 8px;
      padding: 16px;
      text-align: center;
    }
    .stat-value {
      font-size: 28px;
      font-weight: 700;
      color: var(--vscode-textLink-foreground, #007acc);
    }
    .stat-label {
      font-size: 12px;
      color: var(--vscode-descriptionForeground, #888);
      margin-top: 4px;
    }
    h2 {
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 12px;
      color: var(--vscode-textLink-foreground, #007acc);
    }
    /* 价格表格 */
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th, td {
      padding: 8px 12px;
      text-align: left;
      border-bottom: 1px solid var(--vscode-panel-border, #e0e0e0);
    }
    th {
      font-weight: 600;
      color: var(--vscode-descriptionForeground, #888);
      font-size: 11px;
      text-transform: uppercase;
    }
    /* 文本预览区域 */
    .preview {
      background: var(--vscode-textCodeBlock-background, #f5f5f5);
      border-radius: 6px;
      padding: 12px;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      white-space: pre-wrap;
      word-break: break-word;
      max-height: 200px;
      overflow-y: auto;
      color: var(--vscode-editor-foreground, #333);
    }
    .footer {
      margin-top: 16px;
      font-size: 11px;
      color: var(--vscode-descriptionForeground, #999);
      text-align: center;
    }
    .highlight {
      color: var(--vscode-textLink-foreground, #007acc);
      font-weight: 600;
    }
  </style>
</head>
<body>
  <!-- Token 统计卡片 -->
  <h2>Token 统计</h2>
  <div class="stats">
    <div class="stat-item">
      <div class="stat-value">${details.count.toLocaleString()}</div>
      <div class="stat-label">Token 数量</div>
    </div>
    <div class="stat-item">
      <div class="stat-value">${details.chars.toLocaleString()}</div>
      <div class="stat-label">字符数</div>
    </div>
    <div class="stat-item">
      <div class="stat-value">${details.ratio.toFixed(2)}</div>
      <div class="stat-label">Token / 字符比</div>
    </div>
    <div class="stat-item">
      <div class="stat-value">${details.lines.toLocaleString()}</div>
      <div class="stat-label">行数</div>
    </div>
  </div>

  <!-- 参考价格预估 -->
  <h2>参考价格预估</h2>
  <div class="card">
    <table>
      <thead>
        <tr>
          <th>模型</th>
          <th>你发给 AI</th>
          <th>AI 回复你</th>
        </tr>
      </thead>
      <tbody>
        ${prices
          .map(
            (p) => `
          <tr>
            <td>${p.model}</td>
            <td>${formatPrice(p.inputCost)}</td>
            <td>${formatPrice(p.outputCost)}</td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>
    <div style="margin-top:8px;font-size:11px;color:var(--vscode-descriptionForeground,#999)">
      * 单位：美元/百万用量，费用仅供参考
    </div>
  </div>

  <!-- 文本预览 -->
  <h2>文本预览</h2>
  <div class="preview">${escapeHtml(preview)}</div>

  <div class="footer">
    基于 <span class="highlight">cl100k_base</span> 编码（兼容 GPT-4 / GPT-3.5 / Claude）
  </div>
</body>
</html>`;
}

/**
 * HTML 转义，防止 XSS
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
