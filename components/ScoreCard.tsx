import { LogicScore } from '@/lib/types';

interface ScoreCardProps {
  score: LogicScore;
  summary: string;
}

export default function ScoreCard({ score, summary }: ScoreCardProps) {
  const scoreColors = {
    强: 'bg-green-100 text-green-800 border-green-300',
    中: 'bg-amber-100 text-amber-800 border-amber-300',
    弱: 'bg-red-100 text-red-800 border-red-300',
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6 mb-6">
      <h2 className="text-lg font-semibold text-gray-700 mb-3">
        逻辑质量评分
      </h2>
      <div
        className={`inline-block px-4 py-2 rounded-full text-2xl font-bold border-2 ${scoreColors[score]} mb-3`}
      >
        {score}
      </div>
      <p className="text-gray-700 leading-relaxed">{summary}</p>
    </div>
  );
}
