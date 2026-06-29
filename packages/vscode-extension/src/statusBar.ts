/**
 * 状态栏管理模块
 *
 * 在 VSCode 底部状态栏显示选中文本的 token 数量，支持点击查看详情。
 * 默认隐藏，仅当选中文本且 token 数 > 0 时才显示。
 * 格式：选中: N tokens
 */

import * as vscode from 'vscode';
import { countTokens } from './tokenizer';

let statusBarItem: vscode.StatusBarItem | undefined;

/**
 * 创建状态栏项（默认隐藏）
 */
export function createStatusBar(): vscode.StatusBarItem {
  statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    100,
  );
  statusBarItem.command = 'token-estimate.showDetailPanel';
  statusBarItem.tooltip = '点击查看 Token 详情';
  // 默认隐藏
  statusBarItem.hide();
  return statusBarItem;
}

/**
 * 格式化 token 数量显示
 * - < 1000: 直接显示数字
 * - >= 1000: 显示为 X.XK
 */
function formatTokenCount(count: number): string {
  if (count >= 1000) {
    const k = (count / 1000).toFixed(1);
    return `${k}K`;
  }
  return String(count);
}

/**
 * 更新状态栏显示
 * - 没有选中文本时：隐藏
 * - 选中文本时：显示 "选中: N tokens"
 */
export function updateStatusBar(editor: vscode.TextEditor | undefined): void {
  if (!statusBarItem) return;

  // 没有编辑器或没有选中文本 → 隐藏状态栏
  if (!editor || editor.selection.isEmpty) {
    statusBarItem.hide();
    return;
  }

  try {
    const selectedText = editor.document.getText(editor.selection);
    const tokenCount = countTokens(selectedText);

    // token 数为 0 → 隐藏
    if (tokenCount <= 0) {
      statusBarItem.hide();
      return;
    }

    // 格式化显示：选中: N tokens
    const formatted = formatTokenCount(tokenCount);
    statusBarItem.text = `选中: ${formatted} tokens`;

    // 根据 token 数量设置颜色提示
    if (tokenCount > 100000) {
      statusBarItem.backgroundColor = new vscode.ThemeColor(
        'statusBarItem.warningBackground',
      );
    } else if (tokenCount > 10000) {
      statusBarItem.backgroundColor = new vscode.ThemeColor(
        'statusBarItem.prominentBackground',
      );
    } else {
      statusBarItem.backgroundColor = undefined;
    }

    statusBarItem.show();
  } catch {
    statusBarItem.text = '选中: Error';
    statusBarItem.backgroundColor = new vscode.ThemeColor(
      'statusBarItem.errorBackground',
    );
    statusBarItem.show();
  }
}

/**
 * 释放状态栏资源
 */
export function disposeStatusBar(): void {
  statusBarItem?.dispose();
  statusBarItem = undefined;
}
