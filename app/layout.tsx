import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '逻辑检测器 - Logic Detector',
  description: '分析文章中的逻辑谬误和推理问题',
  viewport: 'width=device-width, initial-scale=1, maximum-scale=1',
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
