/**
 * VSCode 扩展入口
 *
 * Token 预估扩展 — 选中文本，一键预估 Token 数量。
 *
 * 功能：
 * - 右键菜单：选中文本 → 预估 Token 数量
 * - 状态栏：实时显示选中文本的 token 数
 * - 详情面板：查看 token 统计、价格预估、文本预览
 * - 快捷键：Cmd+Shift+T / Ctrl+Shift+T
 */

import * as vscode from 'vscode';
import { countTokens, getTokenDetails, estimatePrice, formatPrice, disposeEncoder } from './tokenizer';
import { createStatusBar, updateStatusBar, disposeStatusBar } from './statusBar';
import { showDetailPanel } from './detailPanel';

/**
 * 扩展激活时调用
 */
export function activate(context: vscode.ExtensionContext): void {
  console.log('Token Estimate 扩展已激活');

  // 1. 创建状态栏
  createStatusBar();

  // 2. 监听编辑器选择变化，更新状态栏
  context.subscriptions.push(
    vscode.window.onDidChangeTextEditorSelection((e) => {
      updateStatusBar(e.textEditor);
    }),
  );

  // 3. 监听活动编辑器切换
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      updateStatusBar(editor);
    }),
  );

  // 4. 注册「预估 Token 数量」命令（右键菜单 / 快捷键触发）
  context.subscriptions.push(
    vscode.commands.registerCommand(
      'token-estimate.estimateFromSelection',
      () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
          vscode.window.showWarningMessage('没有打开的编辑器');
          return;
        }

        if (editor.selection.isEmpty) {
          vscode.window.showInformationMessage('请先选中要预估的文本');
          return;
        }

        const selectedText = editor.document.getText(editor.selection);

        try {
          const details = getTokenDetails(selectedText);

          // 构建信息消息
          const ratioStr =
            details.ratio > 0 ? ` | 比例: ${details.ratio.toFixed(2)} token/字符` : '';
          const message = `🔤 Token: ${details.count.toLocaleString()} | 字符: ${details.chars.toLocaleString()}${ratioStr}`;

          // 显示通知，并提供「查看详情」按钮
          vscode.window
            .showInformationMessage(message, '查看详情', '复制结果')
            .then((selection) => {
              if (selection === '查看详情') {
                showDetailPanel(context, selectedText);
              } else if (selection === '复制结果') {
                const prices = estimatePrice(details.count);
                const priceStr = prices
                  .map((p) => `${p.model}: 输入 ${formatPrice(p.inputCost)} / 输出 ${formatPrice(p.outputCost)}`)
                  .join('\n');
                const resultText = [
                  `Token 数量: ${details.count}`,
                  `字符数: ${details.chars}`,
                  `Token/字符比: ${details.ratio.toFixed(2)}`,
                  `行数: ${details.lines}`,
                  '',
                  '--- 参考价格 ---',
                  priceStr,
                ].join('\n');

                vscode.env.clipboard.writeText(resultText).then(() => {
                  vscode.window.showInformationMessage('结果已复制到剪贴板');
                });
              }
            });
        } catch (error) {
          vscode.window.showErrorMessage(
            `Token 计算出错: ${error instanceof Error ? error.message : '未知错误'}`,
          );
        }
      },
    ),
  );

  // 5. 注册「查看详情」命令（状态栏点击触发）
  context.subscriptions.push(
    vscode.commands.registerCommand('token-estimate.showDetailPanel', () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.selection.isEmpty) {
        vscode.window.showInformationMessage('请先选中文本');
        return;
      }
      const selectedText = editor.document.getText(editor.selection);
      showDetailPanel(context, selectedText);
    }),
  );

  // 6. 注册「预估剪贴板内容」命令
  context.subscriptions.push(
    vscode.commands.registerCommand('token-estimate.estimateClipboard', async () => {
      try {
        const clipboardText = await vscode.env.clipboard.readText();
        if (!clipboardText || clipboardText.trim().length === 0) {
          vscode.window.showInformationMessage('剪贴板中没有文本内容');
          return;
        }
        const details = getTokenDetails(clipboardText);
        showDetailPanel(context, clipboardText);
      } catch {
        vscode.window.showErrorMessage('无法读取剪贴板内容');
      }
    }),
  );
}

/**
 * 扩展停用时调用
 */
export function deactivate(): void {
  disposeStatusBar();
  disposeEncoder();
  console.log('Token Estimate 扩展已停用');
}
