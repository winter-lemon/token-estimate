import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // tiktoken 依赖 WASM，SSR 时会找不到 .wasm 文件
  // 将其标记为外部包，让它在客户端加载
  serverExternalPackages: ['tiktoken'],
};

export default nextConfig;
