'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { countTokens, getTokenDetails } from '@/lib/tokenizer';

export default function TextToToken() {
  const [text, setText] = useState<string>('');
  const [tokenCount, setTokenCount] = useState<number>(0);
  const [charCount, setCharCount] = useState<number>(0);
  const [ratio, setRatio] = useState<number>(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleTextChange = useCallback((value: string) => {
    setText(value);

    // 用户停止输入 300ms 后再计算
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      if (value.trim().length === 0) {
        setTokenCount(0);
        setCharCount(0);
        setRatio(0);
        return;
      }

      try {
        const count = countTokens(value);
        const details = getTokenDetails(value);
        setTokenCount(count);
        setCharCount(details.chars);
        setRatio(details.ratio);
      } catch (e) {
        console.error('计算出错:', e);
      }
    }, 300);
  }, []);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleClear = () => {
    setText('');
    setTokenCount(0);
    setCharCount(0);
    setRatio(0);
  };

  const handlePaste = async () => {
    try {
      const clipboardText = await navigator.clipboard.readText();
      if (clipboardText) {
        handleTextChange(clipboardText);
      }
    } catch {
      // 剪贴板读取失败，忽略
    }
  };

  return (
    <div className="space-y-6">
      {/* 输入区域 */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium text-gray-700">
            把你的内容贴到下面
          </label>
          <div className="flex gap-2">
            <button
              onClick={handlePaste}
              className="text-sm text-blue-600 hover:text-blue-800 transition"
            >
              从剪贴板粘贴
            </button>
            {text && (
              <button
                onClick={handleClear}
                className="text-sm text-red-500 hover:text-red-700 transition"
              >
                清空
              </button>
            )}
          </div>
        </div>
        <textarea
          value={text}
          onChange={(e) => handleTextChange(e.target.value)}
          placeholder="在这里粘贴你想计算的内容，比如一段对话、一篇文章、一段代码..."
          rows={12}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition resize-y text-base leading-relaxed"
        />
      </div>

      {/* 统计结果 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 border border-blue-200 rounded-lg">
          <div className="text-sm text-blue-600 mb-1">预估用量</div>
          <div className="text-3xl font-bold text-blue-700">{tokenCount.toLocaleString()}</div>
          <div className="text-xs text-blue-400 mt-1">AI 计费单位</div>
        </div>
        <div className="p-4 bg-gradient-to-br from-green-50 to-green-100 border border-green-200 rounded-lg">
          <div className="text-sm text-green-600 mb-1">字数</div>
          <div className="text-3xl font-bold text-green-700">{charCount.toLocaleString()}</div>
          <div className="text-xs text-green-400 mt-1">包含空格和标点</div>
        </div>
        <div className="p-4 bg-gradient-to-br from-purple-50 to-purple-100 border border-purple-200 rounded-lg">
          <div className="text-sm text-purple-600 mb-1">费率</div>
          <div className="text-3xl font-bold text-purple-700">{ratio.toFixed(2)}</div>
          <div className="text-xs text-purple-400 mt-1">用量 ÷ 字数</div>
        </div>
        <div className="p-4 bg-gradient-to-br from-orange-50 to-orange-100 border border-orange-200 rounded-lg">
          <div className="text-sm text-orange-600 mb-1">行数</div>
          <div className="text-3xl font-bold text-orange-700">
            {text ? text.split('\n').length.toLocaleString() : '0'}
          </div>
          <div className="text-xs text-orange-400 mt-1">含空行</div>
        </div>
      </div>

      {/* 花费估算 */}
      {tokenCount > 0 && (
        <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
          <h3 className="text-sm font-medium text-gray-700 mb-3">
            如果把这些内容发给 AI，大概要花多少钱
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
            {[
              { model: 'GPT-4o', inputPrice: 2.5, outputPrice: 10 },
              { model: 'GPT-4o-mini', inputPrice: 0.15, outputPrice: 0.6 },
              { model: 'Claude Opus 4', inputPrice: 15, outputPrice: 75 },
              { model: 'Claude Sonnet 4', inputPrice: 3, outputPrice: 15 },
            ].map(({ model, inputPrice, outputPrice }) => {
              const inputCost = ((tokenCount / 1_000_000) * inputPrice).toFixed(4);
              const outputCost = ((tokenCount / 1_000_000) * outputPrice).toFixed(4);
              return (
                <div key={model} className="p-3 bg-white rounded border border-gray-200">
                  <div className="font-medium text-gray-800">{model}</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <div>你发给 AI: ${inputCost}</div>
                    <div>AI 回复你: ${outputCost}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="text-xs text-gray-400 mt-2">
            * 按官方公开价格估算，实际费用请以各平台为准
          </div>
        </div>
      )}

      {/* 空状态提示 */}
      {!text && (
        <div className="text-center py-12 text-gray-400">
          <div className="text-5xl mb-4"></div>
          <p className="text-lg">把你的内容贴上来，自动帮你算</p>
          <p className="text-sm mt-1">支持中文、英文、代码等各种内容</p>
        </div>
      )}
    </div>
  );
}
