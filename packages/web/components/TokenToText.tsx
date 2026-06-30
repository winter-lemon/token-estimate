'use client';

import { useState, useCallback } from 'react';
import { generateContent, LanguageMode } from '@/lib/tokenizer';

export default function TokenToText() {
  const [tokenInput, setTokenInput] = useState<string>('500');
  const [mode, setMode] = useState<LanguageMode>('chinese');
  const [result, setResult] = useState<{ text: string; actualTokens: number } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string>('');

  const handleGenerate = useCallback(() => {
    const target = parseInt(tokenInput, 10);

    if (isNaN(target) || target < 0) {
      setError('请输入有效的数字');
      setResult(null);
      return;
    }

    if (target > 100000) {
      setError('一次最多生成 100,000 的量，请调小一些');
      setResult(null);
      return;
    }

    setError('');
    setIsGenerating(true);

    setTimeout(() => {
      try {
        const generated = generateContent(target, mode);
        setResult(generated);
      } catch (e) {
        setError('生成失败，请重试');
        console.error(e);
      } finally {
        setIsGenerating(false);
      }
    }, 50);
  }, [tokenInput, mode]);

  const modeLabels: { value: LanguageMode; label: string; desc: string }[] = [
    { value: 'chinese', label: '纯中文', desc: '适合中文对话场景' },
    { value: 'english', label: '纯英文', desc: '适合英文对话场景' },
    { value: 'mixed', label: '中英混合', desc: '中英文都有' },
  ];

  return (
    <div className="space-y-6">
      {/* 输入区域 */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            你想生成多长的内容？
          </label>
          <input
            type="number"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
            placeholder="输入一个数字，比如 500"
            min="0"
            max="100000"
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition text-lg"
          />
          <p className="text-xs text-gray-400 mt-1">
            这个数字越大，生成的内容越长。一般一页 A4 纸大约 500-800
          </p>
        </div>

        {/* 语言模式选择 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            内容语言
          </label>
          <div className="grid grid-cols-3 gap-3">
            {modeLabels.map(({ value, label, desc }) => (
              <button
                key={value}
                onClick={() => {
                  setMode(value);
                  setResult(null);
                }}
                className={`p-3 rounded-lg border-2 transition text-center ${
                  mode === value
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 hover:border-gray-300 text-gray-600'
                }`}
              >
                <div className="font-medium">{label}</div>
                <div className="text-xs mt-1 opacity-70">{desc}</div>
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleGenerate}
          disabled={isGenerating}
          className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition text-lg"
        >
          {isGenerating ? '生成中...' : '开始生成'}
        </button>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}
      </div>

      {/* 结果区域 */}
      {result && (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex-1 p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="text-sm text-green-600 mb-1">实际用量</div>
              <div className="text-3xl font-bold text-green-700">{result.actualTokens}</div>
            </div>
            <div className="flex-1 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="text-sm text-blue-600 mb-1">目标用量</div>
              <div className="text-3xl font-bold text-blue-700">{tokenInput || '0'}</div>
            </div>
            <div className="flex-1 p-4 bg-gray-50 border border-gray-200 rounded-lg">
              <div className="text-sm text-gray-600 mb-1">误差</div>
              <div className="text-3xl font-bold text-gray-700">
                {result.actualTokens - parseInt(tokenInput || '0', 10)}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">生成的内容</label>
              <button
                onClick={() => navigator.clipboard.writeText(result.text)}
                className="text-sm text-blue-600 hover:text-blue-800 transition"
              >
                一键复制
              </button>
            </div>
            <div className="p-4 bg-white border border-gray-200 rounded-lg max-h-96 overflow-y-auto whitespace-pre-wrap text-gray-800 leading-relaxed">
              {result.text}
            </div>
          </div>
        </div>
      )}

      {/* 空状态提示 */}
      {!result && !error && (
        <div className="text-center py-12 text-gray-400">
          <div className="text-5xl mb-4"></div>
          <p className="text-lg">输入一个数字，选择语言，点「开始生成」</p>
          <p className="text-sm mt-1">AI 会用多少量，你说了算</p>
        </div>
      )}
    </div>
  );
}
