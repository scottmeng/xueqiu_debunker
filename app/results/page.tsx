'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnalysisResult } from '@/lib/types';
import ScoreCard from '@/components/ScoreCard';
import FallacyCard from '@/components/FallacyCard';
import CounterAnalysis from '@/components/CounterAnalysis';

export default function Results() {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const router = useRouter();

  useEffect(() => {
    const stored = sessionStorage.getItem('analysisResult');
    if (!stored) {
      router.push('/');
      return;
    }
    setResult(JSON.parse(stored));
  }, [router]);

  if (!result) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 py-8 px-4 flex items-center justify-center">
        <p className="text-gray-500">加载中...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Back Button */}
        <button
          onClick={() => router.push('/')}
          className="mb-6 text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-2"
        >
          ← 返回
        </button>

        {/* Score Card */}
        <ScoreCard score={result.overall_score} summary={result.summary} />

        {/* Fallacies Section */}
        <div className="mb-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">
            发现的逻辑谬误 ({result.fallacies.length})
          </h2>
          {result.fallacies.length === 0 ? (
            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-gray-600">未发现明显的逻辑谬误</p>
            </div>
          ) : (
            result.fallacies.map((fallacy, index) => (
              <FallacyCard key={index} fallacy={fallacy} />
            ))
          )}
        </div>

        {/* Counter Analysis */}
        <div className="mb-6">
          <CounterAnalysis counterAnalysis={result.counter_analysis} />
        </div>

        {/* Analyze New Content Button */}
        <button
          onClick={() => {
            sessionStorage.removeItem('analysisResult');
            router.push('/');
          }}
          className="w-full py-4 bg-blue-600 text-white font-bold text-lg rounded-lg hover:bg-blue-700 transition-colors"
        >
          分析新内容
        </button>
      </div>
    </main>
  );
}
