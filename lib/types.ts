// Overall logic quality score
export type LogicScore = '强' | '中' | '弱';

// Individual logical fallacy
export interface Fallacy {
  name_zh: string;        // Chinese name (e.g., "幸存者偏差")
  name_en: string;        // English name (e.g., "Survivorship Bias")
  quote: string;          // Specific quote from content
  explanation: string;    // Plain-language explanation
}

// Counter-analysis section
export interface CounterAnalysis {
  missing_evidence: string;           // What evidence is missing
  alternative_explanations: string;   // Alternative explanations
  improvements: string;               // How to improve the argument
}

// Complete analysis result from Claude
export interface AnalysisResult {
  overall_score: LogicScore;
  summary: string;                    // One-sentence summary
  fallacies: Fallacy[];
  counter_analysis: CounterAnalysis;
}

// API request body
export interface AnalyzeRequest {
  url?: string;   // Either URL or text required
  text?: string;
}

// Extracted content from URL
export interface ExtractedContent {
  title: string;
  content: string;
  excerpt: string;
  byline: string | null;
}
