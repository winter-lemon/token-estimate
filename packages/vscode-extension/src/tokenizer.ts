/**
 * Token 计算核心模块
 *
 * 使用 tiktoken 进行 token 计数。
 * 默认使用 gpt-4o 编码（o200k_base），兼容 GPT-4 / GPT-4o 等主流模型。
 */

import { encoding_for_model, Tiktoken, TiktokenModel } from 'tiktoken';

/** 默认使用的编码模型 */
const DEFAULT_MODEL: TiktokenModel = 'gpt-4o';

/** 编码器缓存，避免重复创建 */
let cachedEncoder: Tiktoken | null = null;

/**
 * 获取 tokenizer 编码器实例（带缓存）
 */
function getEncoder(): Tiktoken {
  if (!cachedEncoder) {
    cachedEncoder = encoding_for_model(DEFAULT_MODEL);
  }
  return cachedEncoder;
}

/**
 * 释放编码器资源
 */
export function disposeEncoder(): void {
  // tiktoken 的 encoding 对象没有显式的 free 方法
  // 但可以通过释放引用来让 GC 回收
  cachedEncoder = null;
}

/**
 * 计算文本的 token 数量
 * @param text - 输入文本
 * @returns token 数量
 */
export function countTokens(text: string): number {
  if (!text || text.length === 0) return 0;
  const encoder = getEncoder();
  const tokens = encoder.encode(text);
  return tokens.length;
}

/**
 * 获取 token 详细信息
 */
export function getTokenDetails(text: string): {
  count: number;
  chars: number;
  ratio: number;
  lines: number;
} {
  const count = countTokens(text);
  const chars = text.length;
  const lines = text.split('\n').length;
  return {
    count,
    chars,
    ratio: chars > 0 ? count / chars : 0,
    lines,
  };
}

/**
 * 参考价格计算
 * 单位：美元/百万 token（2024-2025 年常见定价）
 */
const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  'GPT-4o': { input: 2.5, output: 10 },
  'GPT-4o-mini': { input: 0.15, output: 0.6 },
  'GPT-4 Turbo': { input: 10, output: 30 },
  'GPT-4.1': { input: 2, output: 8 },
  'Claude Opus 4': { input: 15, output: 75 },
  'Claude Sonnet 4': { input: 3, output: 15 },
  'Claude Haiku 3.5': { input: 0.8, output: 4 },
};

export interface PriceEstimate {
  model: string;
  inputCost: number;
  outputCost: number;
}

/**
 * 计算各模型的参考价格
 */
export function estimatePrice(tokenCount: number): PriceEstimate[] {
  return Object.entries(MODEL_PRICING).map(([model, pricing]) => ({
    model,
    inputCost: (tokenCount / 1_000_000) * pricing.input,
    outputCost: (tokenCount / 1_000_000) * pricing.output,
  }));
}

/**
 * 格式化价格为可读字符串
 */
export function formatPrice(cost: number): string {
  if (cost < 0.0001) return '< $0.0001';
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  if (cost < 1) return `$${cost.toFixed(3)}`;
  return `$${cost.toFixed(2)}`;
}
