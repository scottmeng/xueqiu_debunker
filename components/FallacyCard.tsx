'use client';

import { useState } from 'react';
import { Fallacy } from '@/lib/types';

interface FallacyCardProps {
  fallacy: Fallacy;
}

export default function FallacyCard({ fallacy }: FallacyCardProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="bg-white rounded-lg shadow-md mb-4 overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-6 py-4 text-left flex items-center justify-between hover:bg-gray-50 transition-colors"
      >
        <div>
          <h3 className="font-semibold text-gray-900 text-lg">
            {isOpen ? '▼' : '▶'} {fallacy.name_zh}
          </h3>
          <p className="text-sm text-gray-500 mt-1">{fallacy.name_en}</p>
        </div>
      </button>

      {isOpen && (
        <div className="px-6 pb-4 border-t border-gray-100">
          <div className="mt-4">
            <h4 className="font-semibold text-gray-700 mb-2">原文引用:</h4>
            <p className="text-gray-600 bg-gray-50 p-3 rounded border-l-4 border-amber-400 italic">
              "{fallacy.quote}"
            </p>
          </div>

          <div className="mt-4">
            <h4 className="font-semibold text-gray-700 mb-2">问题说明:</h4>
            <p className="text-gray-700 leading-relaxed">{fallacy.explanation}</p>
          </div>
        </div>
      )}
    </div>
  );
}
