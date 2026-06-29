/**
 * 详细信息 Webview 面板
 *
 * 在 VSCode 中打开一个 Webview 面板，展示 token 预估的详细信息。
 */

import * as vscode from 'vscode';
import { getTokenDetails, estimatePrice, formatPrice } from './tokenizer';

/**
 * 创建或显示详情面板
 */
export function showDetailPanel(
  context: vscode.ExtensionContext,
  text?: string,
): void {
  // 如果没有传入文本，从当前编辑器获取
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

  // 创建 Webview 面板
  const panel = vscode.window.createWebviewPanel(
    'tokenDetail',
    'Token 预估详情',
    vscode.ViewColumn.Beside,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
    },
  );

  panel.webview.html = getWebviewContent(details, prices, text);
}

/**
 * 生成 Webview HTML 内容
 */
function getWebviewContent(
  details: { count: number; chars: number; ratio: number; lines: number },
  prices: { model: string; inputCost: number; outputCost: number }[],
  text: string,
): string {
  // 截断显示文本（最多 500 字符）
  const preview =
    text.length > 500 ? text.slice(0, 500) + '\n... (已截断)' : text;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Token 预估详情</title>
  <style>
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
  <h2>📊 Token 统计</h2>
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

  <h2>💰 参考价格预估</h2>
  <div class="card">
    <table>
      <thead>
        <tr>
          <th>模型</th>
          <th>输入价格</th>
          <th>输出价格</th>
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
      * 单位：美元/百万 token，价格仅供参考
    </div>
  </div>

  <h2>📝 文本预览</h2>
  <div class="preview">${escapeHtml(preview)}</div>

  <div class="footer">
    基于 <span class="highlight">cl100k_base</span> 编码（兼容 GPT-4 / GPT-3.5 / Claude）
  </div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
