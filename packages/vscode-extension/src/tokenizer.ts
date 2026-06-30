/**
 * Token 计算核心模块
 *
 * 使用 gpt-tokenizer（纯 JavaScript 实现，零 WASM 依赖）进行 token 计数。
 * 默认使用 cl100k_base 编码，兼容 GPT-4 / GPT-3.5 / Claude 等主流模型。
 *
 * ## 为什么用 gpt-tokenizer 而不是 tiktoken？
 *
 * | 维度 | tiktoken | gpt-tokenizer |
 * |------|----------|---------------|
 * | 依赖 | WASM 动态加载（fs.readFileSync） | 纯 JavaScript |
 * | esbuild 打包 | 无法打包 WASM 文件 | 完整打包进 dist |
 * | 运行时依赖 | 需要 WASM 文件在正确路径 | 零外部依赖 |
 * | 编码 | o200k_base (GPT-4o) | cl100k_base (GPT-4) |
 *
 * ## Token 计算规则（参考）
 *
 * | 内容类型 | Token 消耗 | 说明 |
 * |---------|-----------|------|
 * | 英文文本 | ~0.25-0.3 token/字符 | 常见单词占用 1 token |
 * | 中文文本 | ~0.6-0.8 token/字 | 生僻字可能占 1-2 token |
 * | 代码 | ~0.3-0.5 token/字符 | 取决于符号密度 |
 * | 空格 | ~0.25 token/个 | 通常与其他字符合并编码 |
 *
 * 注意：以上为经验估算值，实际 token 数取决于 BPE 编码表。
 */

import { encode, encodeChat } from 'gpt-tokenizer';

/**
 * 计算文本的 token 数量
 *
 * 使用 cl100k_base 编码（GPT-4 / GPT-3.5 的编码表），
 * 通过 BPE（Byte Pair Encoding）算法将文本分割为 token。
 *
 * @param text - 输入文本
 * @returns token 数量，空文本返回 0
 *
 * @example
 * countTokens('你好世界')  // → 约 3-4 tokens
 * countTokens('Hello')     // → 1 token
 * countTokens('')          // → 0
 */
export function countTokens(text: string): number {
  if (!text || text.length === 0) return 0;
  const tokens = encode(text);
  return tokens.length;
}

/**
 * 获取 token 详细信息
 *
 * @param text - 输入文本
 * @returns { count: token数, chars: 字符数, ratio: token/字符比, lines: 行数 }
 *
 * ratio 的含义：
 * - < 0.3：英文为主
 * - ≈ 0.5-0.8：中文为主
 * - ≈ 0.5：中英混合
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
  return { count, chars, ratio: chars > 0 ? count / chars : 0, lines };
}

/**
 * 参考价格表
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
 *
 * @param tokenCount - token 数量
 * @returns 各模型的输入/输出价格数组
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
 *
 * @param cost - 美元金额
 * @returns 格式化后的价格字符串
 *
 * @example
 * formatPrice(0.0005)  // → '$0.0005'
 * formatPrice(0.05)    // → '$0.050'
 * formatPrice(1.5)     // → '$1.50'
 */
export function formatPrice(cost: number): string {
  if (cost < 0.0001) return '< $0.0001';
  if (cost < 0.01) return `$${cost.toFixed(4)}`;
  if (cost < 1) return `$${cost.toFixed(3)}`;
  return `$${cost.toFixed(2)}`;
}

/**
 * 释放编码器资源
 *
 * gpt-tokenizer 是纯 JS 实现，没有需要显式释放的资源。
 * 保留此函数以保持与 tiktoken 版本的接口兼容。
 */
export function disposeEncoder(): void {
  // gpt-tokenizer 无需释放资源
}
