import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Token 预估工具 - LLM Token 计算器',
  description: '帮助您理解和预估 LLM 的 Token 消耗。支持 Token 转文本生成和文本 Token 计数，兼容 GPT-4、Claude 等主流模型。',
  keywords: ['token', 'tokenizer', 'LLM', 'GPT', 'Claude', 'token计数', 'token预估'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
