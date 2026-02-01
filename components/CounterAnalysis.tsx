'use client';

import { useState } from 'react';
import { CounterAnalysis as CounterAnalysisType } from '@/lib/types';

interface CounterAnalysisProps {
  counterAnalysis: CounterAnalysisType;
}

export default function CounterAnalysis({ counterAnalysis }: CounterAnalysisProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-6 py-4 text-left flex items-center justify-between hover:bg-gray-50 transition-colors"
      >
        <h2 className="text-lg font-semibold text-gray-900">
          {isOpen ? '▼' : '▶'} 反面分析
        </h2>
      </button>

      {isOpen && (
        <div className="px-6 pb-4 border-t border-gray-100">
          <div className="mt-4">
            <h3 className="font-semibold text-gray-700 mb-2">缺失的证据:</h3>
            <p className="text-gray-700 leading-relaxed">
              {counterAnalysis.missing_evidence}
            </p>
          </div>

          <div className="mt-4">
            <h3 className="font-semibold text-gray-700 mb-2">其他解释:</h3>
            <p className="text-gray-700 leading-relaxed">
              {counterAnalysis.alternative_explanations}
            </p>
          </div>

          <div className="mt-4">
            <h3 className="font-semibold text-gray-700 mb-2">改进建议:</h3>
            <p className="text-gray-700 leading-relaxed">
              {counterAnalysis.improvements}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
