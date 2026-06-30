/**
 * VSCode 扩展入口
 *
 * Token 预估扩展 — 选中文本，一键预估 Token 数量。
 *
 * ## 功能
 * - 右键菜单：选中文本 → 预估 Token 数量
 * - 状态栏：实时显示选中文本的 token 数（格式：N tokens 选中）
 * - 详情面板：Webview 面板展示 token 统计、价格预估、文本预览
 * - 快捷键：Alt+T（Mac 和 Windows 通用）
 * - 剪贴板预估：命令面板触发
 *
 * ## 架构
 * - extension.ts（本文件）：注册命令、事件监听、生命周期管理
 * - tokenizer.ts：Token 计算核心（gpt-tokenizer，纯 JS）
 * - statusBar.ts：状态栏管理（显示/隐藏/更新/防抖）
 * - detailPanel.ts：Webview 详情面板（HTML 生成）
 */

import * as vscode from 'vscode';
import { countTokens, getTokenDetails, estimatePrice, formatPrice, disposeEncoder } from './tokenizer';
import { createStatusBar, updateStatusBar, disposeStatusBar } from './statusBar';
import { showDetailPanel } from './detailPanel';

/**
 * 扩展激活时调用
 *
 * 当 VSCode 启动或扩展被手动激活时，执行以下初始化：
 * 1. 创建状态栏项（默认隐藏）
 * 2. 注册编辑器选择变化监听
 * 3. 注册所有命令（右键菜单、快捷键、命令面板）
 */
export function activate(context: vscode.ExtensionContext): void {
  console.log('Token Estimate 扩展已激活');

  // 预热：提前触发一次 token 计算，确保编码表加载到内存
  // 这样用户第一次选中文本时不会有一丝延迟
  countTokens('warmup');
  console.log('Token Estimate 编码表预热完成');

  // 1. 创建状态栏项（默认隐藏，选中文本后才显示）
  createStatusBar();

  // 2. 监听编辑器选择变化，实时更新状态栏
  // 每次光标移动或选择变化都会触发，内部有 300ms 防抖
  context.subscriptions.push(
    vscode.window.onDidChangeTextEditorSelection((e) => {
      updateStatusBar(e.textEditor);
    }),
  );

  // 3. 监听活动编辑器切换（切换文件标签页时更新状态栏）
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      updateStatusBar(editor);
    }),
  );

  // 4. 注册「预估 Token 数量」命令
  // 触发方式：右键菜单 / 快捷键 Alt+T / 命令面板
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

          // 构建提示消息
          const ratioStr =
            details.ratio > 0 ? ` | 费率: ${details.ratio.toFixed(2)}` : '';
          const message = `用量: ${details.count.toLocaleString()} | 字数: ${details.chars.toLocaleString()}${ratioStr}`;

          // 弹出信息通知，并提供两个操作按钮
          vscode.window
            .showInformationMessage(message, '查看详情', '复制结果')
            .then((selection) => {
              if (selection === '查看详情') {
                // 打开 Webview 详情面板
                showDetailPanel(context, selectedText);
              } else if (selection === '复制结果') {
                // 将结果格式化为文本并复制到剪贴板
                const prices = estimatePrice(details.count);
                const priceStr = prices
                  .map((p) => `${p.model}: 输入 ${formatPrice(p.inputCost)} / 输出 ${formatPrice(p.outputCost)}`)
                  .join('\n');
                const resultText = [
                  `用量: ${details.count}`,
                  `字数: ${details.chars}`,
                  `费率: ${details.ratio.toFixed(2)}`,
                  `行数: ${details.lines}`,
                  '',
                  '--- 参考费用 ---',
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

  // 6. 注册「预估剪贴板内容」命令（命令面板触发）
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
 *
 * 清理所有资源：状态栏、编码器缓存
 */
export function deactivate(): void {
  disposeStatusBar();
  disposeEncoder();
  console.log('Token Estimate 扩展已停用');
}
