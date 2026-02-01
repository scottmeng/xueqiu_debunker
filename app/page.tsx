'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'url' | 'text'>('url');
  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const input = activeTab === 'url' ? urlInput.trim() : textInput.trim();

    if (!input) {
      setError(activeTab === 'url' ? '请输入网址' : '请输入文本内容');
      setIsLoading(false);
      return;
    }

    if (activeTab === 'text' && input.length < 50) {
      setError('内容太短，请输入至少50个字符');
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          activeTab === 'url' ? { url: input } : { text: input }
        ),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || '分析失败，请重试');
        setIsLoading(false);
        return;
      }

      // Store result and navigate to results page
      sessionStorage.setItem('analysisResult', JSON.stringify(data));
      router.push('/results');
    } catch (err) {
      setError('网络错误，请检查连接后重试');
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-4xl font-bold text-gray-900 text-center mb-2">
          逻辑检测器
        </h1>
        <p className="text-gray-600 text-center mb-8">
          分析文章中的逻辑谬误和推理问题
        </p>

        <div className="bg-white rounded-lg shadow-lg p-6">
          {/* Tab Switcher */}
          <div className="flex gap-2 mb-6">
            <button
              onClick={() => setActiveTab('url')}
              className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-colors ${
                activeTab === 'url'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              粘贴网址
            </button>
            <button
              onClick={() => setActiveTab('text')}
              className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-colors ${
                activeTab === 'text'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              粘贴文本
            </button>
          </div>

          {/* Input Form */}
          <form onSubmit={handleSubmit}>
            {activeTab === 'url' ? (
              <textarea
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://xueqiu.com/..."
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-base resize-none"
                rows={3}
                disabled={isLoading}
              />
            ) : (
              <textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="粘贴文章内容..."
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none text-base resize-none"
                rows={10}
                disabled={isLoading}
              />
            )}

            {error && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-6 py-4 bg-blue-600 text-white font-bold text-lg rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? '正在分析逻辑质量...' : '开始分析'}
            </button>

            {isLoading && (
              <p className="text-center text-gray-500 text-sm mt-2">
                通常需要 10-15 秒
              </p>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}
