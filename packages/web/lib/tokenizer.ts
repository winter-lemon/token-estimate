/**
 * Token 计算核心模块
 *
 * 使用 tiktoken 库进行 token 计数，兼容 GPT-4 / GPT-4o / Claude 等主流模型。
 * tiktoken 使用 o200k_base 编码（GPT-4o），与大多数 LLM 的 token 计数规则一致。
 *
 * ## Token 计算规则（参考）
 *
 * 不同语言和内容类型的 token 消耗大致如下：
 *
 * | 内容类型 | Token 消耗 | 示例 |
 * |---------|-----------|------|
 * | 英文单词 | ~0.75 token/词 | "apple" ≈ 1 token |
 * | 英文文本 | ~0.25-0.3 token/字符 | "Hello world" (11 chars) ≈ 2-3 tokens |
 * | 中文汉字 | ~0.6-0.8 token/字 | "人工智能" (4 字) ≈ 2-3 tokens |
 * | 中文标点 | ~1 token/个 | "。" ≈ 1 token |
 * | 代码 | ~0.3-0.5 token/字符 | 取决于语言和符号密度 |
 * | 数字 | ~0.3-0.5 token/字符 | "12345" ≈ 2-3 tokens |
 * | 空格/换行 | ~0.25 token/个 | 空格通常与其他字符合并编码 |
 *
 * 注意：以上为经验估算值，实际 token 数取决于具体的 tokenizer 编码表。
 * 常见词汇（如 "the", "是", "function"）通常占用 1 个 token，
 * 生僻词或长词可能被拆分为多个 token。
 *
 * ## 编码说明
 *
 * - cl100k_base：GPT-4 / GPT-3.5 使用的编码，中文约 0.8 token/字
 * - o200k_base：GPT-4o 使用的编码，中文约 0.6 token/字（对中文更高效）
 *
 * 本项目默认使用 o200k_base（gpt-4o 模型编码）。
 */

import { encoding_for_model, TiktokenModel } from 'tiktoken';

/** 默认使用的编码模型（o200k_base 编码） */
const DEFAULT_MODEL: TiktokenModel = 'gpt-4o';

/**
 * 获取 tokenizer 编码器实例
 *
 * tiktoken 的 encoding_for_model 会根据模型名称自动选择对应的编码表：
 * - 'gpt-4o' → o200k_base（最新，中文效率更高）
 * - 'gpt-4'  → cl100k_base（GPT-4/GPT-3.5 使用的编码）
 */
function getEncoder(model: TiktokenModel = DEFAULT_MODEL) {
  return encoding_for_model(model);
}

/**
 * 计算文本的 token 数量
 *
 * 使用 BPE（Byte Pair Encoding）算法将文本分割为 token，
 * 然后统计 token 数组的长度。
 *
 * @param text - 输入文本
 * @param model - 可选模型名称，默认 gpt-4o
 * @returns token 数量
 *
 * @example
 * countTokens('你好世界')  // → 约 3-4 tokens
 * countTokens('Hello world')  // → 2 tokens
 * countTokens('')  // → 0
 */
export function countTokens(text: string, model?: TiktokenModel): number {
  // 空文本边界处理
  if (!text || text.length === 0) return 0;

  const encoder = getEncoder(model);
  const tokens = encoder.encode(text);
  return tokens.length;
}

/**
 * 获取文本的 token 详细信息
 *
 * @param text - 输入文本
 * @param model - 可选模型名称
 * @returns { count: token数量, chars: 字符数, ratio: token/字符比 }
 *
 * ratio 的含义：
 * - ratio < 0.3：英文为主（英文单词会被合并为 1 个 token）
 * - ratio ≈ 0.6-0.8：中文为主
 * - ratio ≈ 0.5：中英混合
 */
export function getTokenDetails(text: string, model?: TiktokenModel): {
  count: number;
  chars: number;
  ratio: number;
} {
  const count = countTokens(text, model);
  const chars = text.length;
  return {
    count,
    chars,
    ratio: chars > 0 ? count / chars : 0,
  };
}

/** 语言模式 */
export type LanguageMode = 'chinese' | 'english' | 'mixed';

/**
 * 根据目标 token 数生成内容
 *
 * ## 生成策略
 *
 * 由于 token 与文本的映射不是线性的（BPE 算法会根据上下文合并 token），
 * 无法一次性精确生成目标 token 数的文本。因此采用「三段式」策略：
 *
 * 1. **种子生成**：根据目标 token 数和语言模式，估算需要的字符/单词数，
 *    生成略少于目标（~85-90%）的种子文本
 * 2. **迭代填充**：循环追加 filler 文本，每次追加后重新计算 token 数，
 *    直到达到或超过目标（最多 200 次迭代防止死循环）
 * 3. **截断微调**：如果超过目标，按比例估算需要截断的字符数，逐步截断
 *    直到接近目标
 *
 * ## 各语言模式的估算参数
 *
 * | 模式 | 估算公式 | 种子比例 |
 * |------|---------|---------|
 * | 英文 | 目标 token × 0.9 ÷ 0.75 = 单词数 | 90% |
 * | 中文 | 目标 token × 0.85 × 1.5 = 字符数 | 85% |
 * | 混合 | 目标 token × 0.9 = 初始 token 数 | 90% |
 *
 * 中文的种子比例较低（85%），因为中文的 token/字比例波动较大
 * （0.5-1.0 token/字），需要更多填充空间。
 *
 * @param targetTokens - 目标 token 数
 * @param mode - 语言模式：'chinese' | 'english' | 'mixed'
 * @param model - 可选模型名称
 * @returns { text: 生成的文本, actualTokens: 实际 token 数 }
 *
 * @example
 * generateContent(100, 'chinese')  // → { text: '人工智能...', actualTokens: 99 }
 * generateContent(100, 'english')  // → { text: 'the be to of...', actualTokens: 100 }
 * generateContent(0, 'chinese')    // → { text: '', actualTokens: 0 }
 */
export function generateContent(
  targetTokens: number,
  mode: LanguageMode,
  model?: TiktokenModel,
): { text: string; actualTokens: number } {
  // 边界处理：目标为 0 或负数
  if (targetTokens <= 0) {
    return { text: '', actualTokens: 0 };
  }

  const encoder = getEncoder(model);

  let text = '';
  let actualTokens = 0;
  const maxIterations = 200; // 安全上限，防止死循环

  // 阶段1：生成种子文本
  switch (mode) {
    case 'english':
      text = generateEnglishSeed(targetTokens);
      break;
    case 'chinese':
      text = generateChineseSeed(targetTokens);
      break;
    case 'mixed':
      text = generateMixedSeed(targetTokens);
      break;
  }

  actualTokens = encoder.encode(text).length;

  // 阶段2：迭代填充，逐步逼近目标
  let iterations = 0;
  while (actualTokens < targetTokens && iterations < maxIterations) {
    const remaining = targetTokens - actualTokens;
    const filler = generateFiller(remaining, mode);
    text += filler;
    actualTokens = encoder.encode(text).length;
    iterations++;
  }

  // 阶段3：如果超过目标，逐步截断
  while (actualTokens > targetTokens && text.length > 0) {
    // 按当前 token/字符比例估算需要截断的字符数
    const ratio = text.length / actualTokens;
    const excessTokens = actualTokens - targetTokens;
    const charsToRemove = Math.max(1, Math.floor(excessTokens * ratio));
    text = text.slice(0, -charsToRemove);
    actualTokens = encoder.encode(text).length;
  }

  return { text, actualTokens };
}

// ============================================================
// 以下为各语言模式的种子文本和填充文本生成函数
// ============================================================

/**
 * 英文高频词列表（按使用频率排序）
 *
 * 这些是英语中最常用的单词，每个单词通常占用 1 个 token。
 * 使用高频词可以确保 token 估算的准确性——因为常见词不会
 * 被 BPE 拆分为多个 token。
 */
const ENGLISH_COMMON_WORDS = [
  'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'it',
  'for', 'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at', 'this',
  'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her', 'she', 'or',
  'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what', 'so',
  'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me', 'when',
  'make', 'can', 'like', 'time', 'no', 'just', 'him', 'know', 'take', 'people',
  'into', 'year', 'your', 'good', 'some', 'could', 'them', 'see', 'other', 'than',
  'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also', 'back',
  'after', 'use', 'two', 'how', 'our', 'work', 'first', 'well', 'way', 'even',
  'new', 'want', 'because', 'any', 'these', 'give', 'day', 'most', 'us', 'great',
];

/**
 * 英文技术词汇（用于增加文本多样性）
 */
const ENGLISH_TECH_WORDS = [
  'system', 'program', 'data', 'process', 'function', 'result', 'value',
  'method', 'example', 'design', 'information', 'development', 'technology',
  'experience', 'education', 'government', 'company', 'research',
  'learning', 'language', 'science', 'knowledge', 'communication',
  'environment', 'management', 'organization', 'important', 'different',
  'possible', 'available', 'necessary', 'significant', 'particular',
];

/**
 * 生成英文种子文本
 *
 * 估算公式：英文约 0.75 token/单词
 * 种子文本为目标 token 数的 90%，留 10% 给填充阶段
 */
function generateEnglishSeed(targetTokens: number): string {
  const allWords = [...ENGLISH_COMMON_WORDS, ...ENGLISH_TECH_WORDS];
  const estimatedWords = Math.floor(targetTokens * 0.9 / 0.75);
  let result = '';
  for (let i = 0; i < estimatedWords; i++) {
    if (i > 0) result += ' ';
    result += allWords[i % allWords.length];
  }
  return result;
}

/**
 * 中文常用短语列表
 *
 * 每个短语包含多个汉字，用于生成自然的中文文本。
 * 中文约 0.6-0.8 token/汉字（取决于编码和字形）。
 */
const CHINESE_PHRASES = [
  '人工智能技术正在快速发展，深刻改变着各行各业的工作方式。',
  '大语言模型是当前最受关注的技术方向之一，它具有强大的自然语言理解和生成能力。',
  '在软件开发过程中，代码质量和可维护性是非常重要的考量因素。',
  '用户体验设计需要综合考虑功能需求、视觉美感和交互流畅度等多个方面。',
  '数据分析可以帮助企业从海量信息中提取有价值的洞察，支持更好的决策。',
  '云计算提供了灵活可扩展的计算资源，降低了企业的IT基础设施成本。',
  '开源社区的发展促进了技术创新和知识共享，推动了整个行业的进步。',
  '安全性是任何软件系统都必须认真对待的关键问题，需要在设计阶段就加以考虑。',
  '机器学习算法通过从数据中学习模式来实现预测和分类等任务。',
  '前后端分离的架构设计使得开发团队可以并行工作，提高了开发效率。',
  '微服务架构将复杂的单体应用拆分为多个独立的服务，每个服务可以独立部署和扩展。',
  '持续集成和持续部署是现代软件开发流程中的重要实践，有助于快速交付高质量的软件。',
  '自然语言处理是人工智能的一个重要分支，涉及文本分析、情感识别、机器翻译等任务。',
  '数据库优化对于提升应用性能至关重要，包括索引设计、查询优化和缓存策略等方面。',
  '跨平台开发框架使得开发者可以用一套代码同时构建iOS和Android应用。',
];

/**
 * 生成中文种子文本
 *
 * 估算公式：中文约 0.67 token/汉字（o200k_base 编码的平均值）
 * 种子文本为目标 token 数的 85%，留 15% 给填充阶段
 * （中文的 token/字波动比英文大，需要更多余量）
 */
function generateChineseSeed(targetTokens: number): string {
  const estimatedChars = Math.floor(targetTokens * 0.85 / 0.67);
  let result = '';
  let charCount = 0;
  let idx = 0;
  while (charCount < estimatedChars) {
    const phrase = CHINESE_PHRASES[idx % CHINESE_PHRASES.length];
    result += phrase;
    charCount += phrase.length;
    idx++;
  }
  return result;
}

/**
 * 中英混合词汇表
 */
const MIXED_EN_WORDS = [
  'artificial', 'intelligence', 'technology', 'development', 'system',
  'machine', 'learning', 'model', 'data', 'application', 'design',
  'function', 'process', 'result', 'method', 'framework', 'solution',
  'performance', 'optimization', 'algorithm', 'architecture', 'interface',
  'component', 'service', 'platform', 'network', 'security', 'analysis',
];

const MIXED_CN_PHRASES = [
  '人工智能', '技术发展', '系统设计', '数据分析', '用户体验',
  '性能优化', '算法模型', '架构方案', '功能需求', '开发流程',
  '质量保证', '部署运维', '接口规范', '安全管理', '代码审查',
  '测试策略', '项目管理', '团队协作', '创新思维', '解决方案',
];

/**
 * 生成中英混合种子文本
 *
 * 按 3 种句式交替生成：
 * 1. 纯英文句子（技术描述）
 * 2. 纯中文句子（简短陈述）
 * 3. 中英混合句子（中文为主，英文词汇嵌入）
 */
function generateMixedSeed(targetTokens: number): string {
  const estimatedTokens = Math.floor(targetTokens * 0.9);
  let result = '';
  let i = 0;

  while (i < Math.floor(estimatedTokens / 10)) {
    if (i % 3 === 0) {
      // 纯英文技术句子
      const w1 = MIXED_EN_WORDS[(i * 3) % MIXED_EN_WORDS.length];
      const w2 = MIXED_EN_WORDS[(i * 3 + 1) % MIXED_EN_WORDS.length];
      const w3 = MIXED_EN_WORDS[(i * 3 + 2) % MIXED_EN_WORDS.length];
      result += `The ${w1} ${w2} is important for ${w3}. `;
    } else if (i % 3 === 1) {
      // 纯中文简短陈述
      result += MIXED_CN_PHRASES[i % MIXED_CN_PHRASES.length] + '是一个关键因素。';
    } else {
      // 中英混合句子
      result += `在${MIXED_CN_PHRASES[(i * 2) % MIXED_CN_PHRASES.length]}方面，${MIXED_EN_WORDS[i % MIXED_EN_WORDS.length]} 起着重要作用。`;
    }
    i++;
  }

  return result;
}

/**
 * 生成填充文本，用于逼近目标 token 数
 *
 * 每段 filler 约 5-8 token，通过循环追加来填补种子文本
 * 与目标 token 数之间的差距。
 *
 * @param remainingTokens - 还差多少 token
 * @param mode - 语言模式
 */
function generateFiller(remainingTokens: number, mode: LanguageMode): string {
  if (remainingTokens <= 0) return '';

  switch (mode) {
    case 'english': {
      // 英文 filler：每段约 5 token
      const fillers = [
        ' The system continues to process additional data. ',
        ' Furthermore, the analysis reveals important patterns. ',
        ' Additionally, we can observe significant trends in the results. ',
        ' Moreover, this approach demonstrates considerable advantages. ',
        ' In conclusion, the findings support the initial hypothesis. ',
        ' It is worth noting that these results are consistent with previous studies. ',
      ];
      const count = Math.max(1, Math.ceil(remainingTokens / 5));
      return ' ' + Array(count).fill(0).map((_, i) => fillers[i % fillers.length]).join('');
    }
    case 'chinese': {
      // 中文 filler：每段约 8 token
      const fillers = [
        '此外，系统还需要处理更多的数据。',
        '进一步分析表明，这种方法具有显著优势。',
        '同时，我们也需要考虑其他相关因素。',
        '综上所述，该方案能够满足预期需求。',
        '值得注意的是，这些结果与之前的预期一致。',
        '从实际应用角度来看，这个功能非常实用。',
      ];
      const count = Math.max(1, Math.ceil(remainingTokens / 8));
      return Array(count).fill(0).map((_, i) => fillers[i % fillers.length]).join('');
    }
    case 'mixed': {
      // 混合 filler：每段约 6 token
      const fillers = [
        ' The system provides 高效的处理能力 for complex tasks. ',
        ' 通过advanced algorithms，我们可以 achieve better results. ',
        ' This demonstrates 技术的进步 and innovation. ',
        ' 数据分析 results show 显著 improvement. ',
        ' The integration of AI 技术带来了新的可能性. ',
      ];
      const count = Math.max(1, Math.ceil(remainingTokens / 6));
      return ' ' + Array(count).fill(0).map((_, i) => fillers[i % fillers.length]).join('');
    }
  }
}
