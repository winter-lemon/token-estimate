'use client';

import { useState } from 'react';
import TokenToText from '@/components/TokenToText';
import TextToToken from '@/components/TextToToken';

type Tab = 'token-to-text' | 'text-to-token';

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>('token-to-text');

  const tabs: { id: Tab; label: string; icon: string; desc: string }[] = [
    {
      id: 'token-to-text',
      label: '生成内容',
      icon: '',
      desc: '我要生成指定长度的内容',
    },
    {
      id: 'text-to-token',
      label: '计算用量',
      icon: '',
      desc: '我有内容，帮我算算要花多少钱',
    },
  ];

  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-50 to-white">
      <div className="max-w-3xl mx-auto px-4 py-8 sm:py-12">
        {/* 标题 */}
        <header className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-2">
            AI 用量计算器
          </h1>
          <p className="text-gray-500 text-lg">
            帮你估算使用 AI 的成本和用量
          </p>
        </header>

        {/* Tab 切换 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="flex border-b border-gray-200">
            {tabs.map(({ id, label, icon, desc }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex-1 px-4 py-4 text-center transition relative ${
                  activeTab === id
                    ? 'text-blue-700 bg-blue-50/50'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xl">{icon}</span>
                  <span className="font-medium">{label}</span>
                </div>
                <div className="text-xs mt-0.5 opacity-70 hidden sm:block">{desc}</div>
                {activeTab === id && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />
                )}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="p-4 sm:p-6">
            {activeTab === 'token-to-text' ? <TokenToText /> : <TextToToken />}
          </div>
        </div>

        {/* 页脚 */}
        <footer className="text-center mt-8 text-sm text-gray-400">
          <p>
            基于 GPT-4 的计费标准估算 | 兼容 GPT-4、Claude 等主流 AI 模型
          </p>
        </footer>
      </div>
    </main>
  );
}
