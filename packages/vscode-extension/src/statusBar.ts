/**
 * 状态栏管理模块
 *
 * 在 VSCode 底部状态栏显示选中文本的 token 数量。
 * - 默认隐藏，仅当选中文本且 token > 0 时显示
 * - 300ms 防抖，避免频繁计算
 * - 超大文本（>50000 字符）自动截断，防止性能问题
 */

import * as vscode from 'vscode';
import { countTokens } from './tokenizer';

let statusBarItem: vscode.StatusBarItem | undefined;
let debounceTimer: ReturnType<typeof setTimeout> | undefined;

/** 最大计算长度，超过此长度截断 */
const MAX_COMPUTE_LENGTH = 50000;

export function createStatusBar(): vscode.StatusBarItem {
  statusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    100,
  );
  statusBarItem.command = 'token-estimate.showDetailPanel';
  statusBarItem.tooltip = '点击查看 Token 详情';
  statusBarItem.hide();
  return statusBarItem;
}

function formatTokenCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}K`;
  }
  return String(count);
}

export function updateStatusBar(editor: vscode.TextEditor | undefined): void {
  if (!statusBarItem) return;

  // 清除之前的防抖定时器
  if (debounceTimer) {
    clearTimeout(debounceTimer);
  }

  if (!editor || editor.selection.isEmpty) {
    statusBarItem.hide();
    return;
  }

  // 立即显示加载状态
  statusBarItem.text = '... tokens 选中';
  statusBarItem.backgroundColor = undefined;
  statusBarItem.show();

  // 300ms 防抖后计算
  debounceTimer = setTimeout(() => {
    try {
      const selection = editor.selection;
      let text = editor.document.getText(selection);

      const isTruncated = text.length > MAX_COMPUTE_LENGTH;
      if (isTruncated) {
        text = text.slice(0, MAX_COMPUTE_LENGTH);
      }

      const tokenCount = countTokens(text);

      if (tokenCount <= 0) {
        statusBarItem!.hide();
        return;
      }

      const formatted = formatTokenCount(tokenCount);
      statusBarItem!.text = `${formatted} tokens 选中${isTruncated ? ' (截断)' : ''}`;

      if (tokenCount > 100000) {
        statusBarItem!.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
      } else if (tokenCount > 10000) {
        statusBarItem!.backgroundColor = new vscode.ThemeColor('statusBarItem.prominentBackground');
      } else {
        statusBarItem!.backgroundColor = undefined;
      }
    } catch {
      statusBarItem!.text = 'Error tokens 选中';
      statusBarItem!.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
    }
  }, 300);
}

export function disposeStatusBar(): void {
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = undefined;
  }
  statusBarItem?.dispose();
  statusBarItem = undefined;
}
