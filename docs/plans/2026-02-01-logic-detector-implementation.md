# Logic Detector MVP Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a mobile-friendly web app that analyzes Chinese content for logical fallacies, returning a structured analysis with credibility scoring.

**Architecture:** Next.js 14 app with integrated API routes for content extraction (mozilla/readability) and LLM analysis (Claude API). Single-service deployment to Vercel. No database - stateless request/response.

**Tech Stack:** Next.js 14, TypeScript, Tailwind CSS, Claude API (Sonnet 4.5), mozilla/readability, jsdom

---

## Task 1: Project Initialization

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.js`
- Create: `tailwind.config.js`
- Create: `.env.local`

**Step 1: Initialize Next.js project with TypeScript**

```bash
npx create-next-app@latest . --typescript --tailwind --app --no-src-dir --import-alias "@/*"
```

Expected: Creates Next.js 14 project structure with TypeScript and Tailwind.

**Step 2: Install additional dependencies**

```bash
npm install @anthropic-ai/sdk jsdom @mozilla/readability
npm install --save-dev @types/jsdom
```

**Step 3: Create environment file**

Create `.env.local`:

```bash
ANTHROPIC_API_KEY=your-key-here
```

**Step 4: Verify installation**

```bash
npm run dev
```

Expected: Dev server starts on http://localhost:3000

**Step 5: Stop dev server and commit**

```bash
git add .
git commit -m "feat: initialize Next.js project with TypeScript and Tailwind

- Next.js 14 with App Router
- TypeScript configuration
- Tailwind CSS setup
- Install Anthropic SDK, jsdom, readability
- Add environment file template

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 2: TypeScript Interfaces

**Files:**
- Create: `lib/types.ts`

**Step 1: Create types file with all interfaces**

Create `lib/types.ts`:

```typescript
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
```

**Step 2: Commit types**

```bash
git add lib/types.ts
git commit -m "feat: add TypeScript interfaces for analysis data

- LogicScore type for 强/中/弱 scoring
- Fallacy interface with Chinese/English names
- AnalysisResult for complete Claude response
- Request/response types for API

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Content Extraction Logic

**Files:**
- Create: `lib/extractor.ts`

**Step 1: Create content extractor**

Create `lib/extractor.ts`:

```typescript
import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';
import { ExtractedContent } from './types';

export class ContentExtractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentExtractionError';
  }
}

export async function extractFromUrl(url: string): Promise<ExtractedContent> {
  // Validate URL format
  try {
    new URL(url);
  } catch {
    throw new ContentExtractionError('请输入有效的网址');
  }

  // Fetch with timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  let response: Response;
  try {
    response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept-Charset': 'utf-8',
        'User-Agent': 'Mozilla/5.0 (compatible; LogicDetectorBot/1.0)',
      },
    });
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new ContentExtractionError('网络超时，请检查网址或尝试粘贴文本');
    }
    throw new ContentExtractionError('无法访问该网址，请检查链接或尝试粘贴文本');
  } finally {
    clearTimeout(timeoutId);
  }

  // Check response status
  if (response.status === 403 || response.status === 401) {
    throw new ContentExtractionError('该页面需要登录才能访问，请复制内容后粘贴文本');
  }

  if (!response.ok) {
    throw new ContentExtractionError('无法访问该网址，请检查链接或尝试粘贴文本');
  }

  // Parse HTML
  const html = await response.text();
  const dom = new JSDOM(html, { url });
  const reader = new Readability(dom.window.document);
  const article = reader.parse();

  // Validate extracted content
  if (!article || !article.textContent) {
    throw new ContentExtractionError('无法识别文章内容，请尝试粘贴文本');
  }

  if (article.textContent.trim().length < 100) {
    throw new ContentExtractionError('提取的内容太短，请尝试粘贴完整文本');
  }

  return {
    title: article.title || '未命名文章',
    content: article.textContent.trim(),
    excerpt: article.excerpt || '',
    byline: article.byline,
  };
}
```

**Step 2: Commit extractor**

```bash
git add lib/extractor.ts
git commit -m "feat: add URL content extraction with mozilla/readability

- Fetch and parse HTML with jsdom
- Extract article content using Readability
- Handle network timeouts (10s limit)
- Validate URL format and content length
- Graceful error messages in Chinese

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 4: LLM Prompt Design

**Files:**
- Create: `lib/prompts.ts`

**Step 1: Create prompts file with full taxonomy**

Create `lib/prompts.ts`:

```typescript
export const SYSTEM_PROMPT = `你是一个专业的逻辑分析助手。你的任务是分析文章或内容中的逻辑谬误和推理问题。

# 逻辑谬误分类

以下是常见的逻辑谬误类型，请在分析时参考：

1. **幸存者偏差 (Survivorship Bias)**: 只关注成功案例，忽略失败案例，导致结论偏颇。例如只提到成功的投资者而不谈失败者。

2. **诉诸权威 (Appeal to Authority)**: 仅凭权威人士的观点而非证据来支持论点。权威也可能错误。

3. **诉诸情感 (Appeal to Emotion)**: 使用情绪化语言代替逻辑推理，通过激发情感（恐惧、愤怒、同情）来说服。

4. **稻草人谬误 (Straw Man)**: 歪曲或简化对方论点，攻击这个被歪曲的版本而非真实论点。

5. **滑坡谬误 (Slippery Slope)**: 声称A会导致B，B会导致C，最终导致灾难性后果Z，但缺乏证据支持这个因果链。

6. **虚假二分法 (False Dichotomy)**: 将问题简化为非黑即白的两个选项，忽略其他可能性。

7. **轶事证据 (Anecdotal Evidence)**: 用个人经历或个别案例作为普遍真理的证据，缺乏统计意义。

8. **确认偏差 (Confirmation Bias)**: 只引用支持自己观点的证据，忽略或轻视反对证据。

9. **相关非因果 (Correlation ≠ Causation)**: 因为两件事同时发生或有关联，就认为一个导致另一个，但相关不等于因果。

10. **诉诸人身 (Ad Hominem)**: 攻击提出论点的人，而非论点本身。

11. **移动门柱 (Moving the Goalposts)**: 当证据被提供后，改变评判标准或要求更多证据。

12. **循环论证 (Circular Reasoning)**: 用结论作为前提来证明结论本身，没有提供新信息。

13. **红鲱鱼 (Red Herring)**: 引入无关话题来转移注意力，避免讨论真正的问题。

14. **以偏概全 (Hasty Generalization)**: 从有限的样本或特例得出广泛的结论。

15. **诉诸传统 (Appeal to Tradition)**: 认为某事物因为"一直都是这样做"就是正确的。

16. **诉诸自然 (Appeal to Nature)**: 认为"天然的"就是好的，"人工的"就是坏的，缺乏理由。

17. **德克萨斯神枪手 (Texas Sharpshooter)**: 先收集数据，然后挑选支持自己观点的数据模式，忽略不符合的部分。

18. **赌徒谬误 (Gambler's Fallacy)**: 认为过去的随机事件会影响未来的随机事件，例如"连续输了几次，下次一定会赢"。

# 分析要求

1. 仔细阅读全文，识别所有明显的逻辑谬误
2. 每个谬误必须引用原文的具体片段（直接引用）
3. 用通俗易懂的中文解释为什么这是逻辑问题
4. 提供反面分析：缺失的证据、可能的替代解释、改进建议
5. 给出总体逻辑质量评分：
   - **强**: 论证严谨，证据充分，逻辑清晰，基本无明显谬误
   - **中**: 论证基本合理但存在一些逻辑漏洞或证据不足
   - **弱**: 存在多处明显逻辑谬误，论证质量较差

# 输出格式

必须返回严格的JSON格式，不要有任何其他文字：

{
  "overall_score": "强" | "中" | "弱",
  "summary": "一句话总结推理质量",
  "fallacies": [
    {
      "name_zh": "谬误中文名",
      "name_en": "English Name",
      "quote": "引用的原文具体片段",
      "explanation": "通俗解释为什么这是逻辑问题"
    }
  ],
  "counter_analysis": {
    "missing_evidence": "缺失或被忽略的证据",
    "alternative_explanations": "其他可能的解释",
    "improvements": "如何改进论证使其更可靠"
  }
}

注意：
- 如果没有发现明显谬误，fallacies 数组可以为空
- 即使没有谬误，也要提供 counter_analysis 来帮助读者批判性思考
- 引用必须是原文的准确片段，不要改写`;

export function createUserPrompt(title: string, content: string): string {
  return `请分析以下内容的逻辑质量：

标题：${title}

内容：
${content}`;
}
```

**Step 2: Commit prompts**

```bash
git add lib/prompts.ts
git commit -m "feat: add Claude system prompt with 18-fallacy taxonomy

- Complete Chinese/English fallacy definitions
- Analysis requirements and scoring criteria
- Strict JSON output schema
- User prompt template

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Claude API Client

**Files:**
- Create: `lib/claude.ts`

**Step 1: Create Claude API client**

Create `lib/claude.ts`:

```typescript
import Anthropic from '@anthropic-ai/sdk';
import { AnalysisResult } from './types';
import { SYSTEM_PROMPT, createUserPrompt } from './prompts';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export class ClaudeAPIError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClaudeAPIError';
  }
}

export async function analyzeWithClaude(
  title: string,
  content: string
): Promise<AnalysisResult> {
  // Validate content length (rough token estimate: 1 char ≈ 0.5 tokens for Chinese)
  if (content.length > 20000) {
    throw new ClaudeAPIError('内容过长，请粘贴文章主要部分（约10000字以内）');
  }

  if (content.trim().length < 50) {
    throw new ClaudeAPIError('内容太短，无法进行逻辑分析');
  }

  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 4096,
      temperature: 0.3,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: createUserPrompt(title, content),
        },
      ],
    });

    // Extract text from response
    const textContent = response.content.find((block) => block.type === 'text');
    if (!textContent || textContent.type !== 'text') {
      throw new ClaudeAPIError('分析结果异常，请重试');
    }

    // Parse JSON response
    let result: AnalysisResult;
    try {
      result = JSON.parse(textContent.text);
    } catch (parseError) {
      console.error('Failed to parse Claude response:', textContent.text);
      throw new ClaudeAPIError('分析结果格式异常，请重试');
    }

    // Validate response structure
    if (!result.overall_score || !result.summary || !result.fallacies || !result.counter_analysis) {
      throw new ClaudeAPIError('分析结果不完整，请重试');
    }

    return result;
  } catch (error: any) {
    // Handle Anthropic API errors
    if (error.status === 429) {
      throw new ClaudeAPIError('服务繁忙，请稍后重试');
    }

    if (error.status === 401) {
      console.error('Invalid Anthropic API key');
      throw new ClaudeAPIError('服务配置错误，请联系管理员');
    }

    // Re-throw our custom errors
    if (error instanceof ClaudeAPIError) {
      throw error;
    }

    // Generic error
    console.error('Claude API error:', error);
    throw new ClaudeAPIError('分析服务暂时不可用，请稍后重试');
  }
}
```

**Step 2: Commit Claude client**

```bash
git add lib/claude.ts
git commit -m "feat: add Claude API client for fallacy analysis

- Create messages with Anthropic SDK
- Use Sonnet 4.5 with temperature 0.3
- Parse and validate JSON responses
- Handle API errors with Chinese messages
- Content length validation

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 6: API Route

**Files:**
- Create: `app/api/analyze/route.ts`

**Step 1: Create analyze API route**

Create `app/api/analyze/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { extractFromUrl, ContentExtractionError } from '@/lib/extractor';
import { analyzeWithClaude, ClaudeAPIError } from '@/lib/claude';
import { AnalyzeRequest } from '@/lib/types';

export async function POST(request: Request) {
  try {
    const body: AnalyzeRequest = await request.json();
    const { url, text } = body;

    // Validate input
    if (!url && !text) {
      return NextResponse.json(
        { error: '请输入网址或粘贴文本' },
        { status: 400 }
      );
    }

    let content: string;
    let title: string;

    // Extract content from URL or use direct text
    if (url) {
      try {
        const extracted = await extractFromUrl(url);
        content = extracted.content;
        title = extracted.title;
      } catch (error) {
        if (error instanceof ContentExtractionError) {
          return NextResponse.json(
            { error: error.message },
            { status: 400 }
          );
        }
        throw error;
      }
    } else {
      content = text!;
      title = '直接粘贴的内容';
    }

    // Validate content length
    if (content.trim().length < 50) {
      return NextResponse.json(
        { error: '内容太短，无法进行逻辑分析' },
        { status: 400 }
      );
    }

    // Analyze with Claude
    try {
      const analysis = await analyzeWithClaude(title, content);
      return NextResponse.json(analysis);
    } catch (error) {
      if (error instanceof ClaudeAPIError) {
        return NextResponse.json(
          { error: error.message },
          { status: 500 }
        );
      }
      throw error;
    }
  } catch (error) {
    console.error('Unexpected error in /api/analyze:', error);
    return NextResponse.json(
      { error: '服务异常，请稍后重试' },
      { status: 500 }
    );
  }
}
```

**Step 2: Commit API route**

```bash
git add app/api/analyze/route.ts
git commit -m "feat: add /api/analyze endpoint

- Accept URL or direct text input
- Extract content with readability or use text directly
- Call Claude API for analysis
- Return structured JSON or error messages
- Comprehensive error handling in Chinese

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 7: UI Components - Score Card

**Files:**
- Create: `components/ScoreCard.tsx`

**Step 1: Create ScoreCard component**

Create `components/ScoreCard.tsx`:

```typescript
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
```

**Step 2: Commit ScoreCard component**

```bash
git add components/ScoreCard.tsx
git commit -m "feat: add ScoreCard component for overall score

- Display 强/中/弱 with color-coded badges
- Green/amber/red styling
- Show summary text below score

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 8: UI Components - Fallacy Card

**Files:**
- Create: `components/FallacyCard.tsx`

**Step 1: Create FallacyCard component**

Create `components/FallacyCard.tsx`:

```typescript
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
```

**Step 2: Commit FallacyCard component**

```bash
git add components/FallacyCard.tsx
git commit -m "feat: add FallacyCard collapsible component

- Expandable card with Chinese/English names
- Quote section with highlighted styling
- Explanation section
- Click to toggle open/closed

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 9: UI Components - Counter Analysis

**Files:**
- Create: `components/CounterAnalysis.tsx`

**Step 1: Create CounterAnalysis component**

Create `components/CounterAnalysis.tsx`:

```typescript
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
```

**Step 2: Commit CounterAnalysis component**

```bash
git add components/CounterAnalysis.tsx
git commit -m "feat: add CounterAnalysis collapsible component

- Expandable section for counter-analysis
- Missing evidence section
- Alternative explanations section
- Improvement suggestions section

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 10: Home Page with Input Form

**Files:**
- Modify: `app/page.tsx`

**Step 1: Replace default home page with input form**

Replace contents of `app/page.tsx`:

```typescript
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
```

**Step 2: Commit home page**

```bash
git add app/page.tsx
git commit -m "feat: add home page with URL/text input form

- Tab switcher for URL vs text input
- Large textareas for mobile-friendly input
- Form validation and error display
- Loading state with time estimate
- Store result in sessionStorage for results page

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 11: Results Page

**Files:**
- Create: `app/results/page.tsx`

**Step 1: Create results display page**

Create `app/results/page.tsx`:

```typescript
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
```

**Step 2: Commit results page**

```bash
git add app/results/page.tsx
git commit -m "feat: add results display page

- Load analysis from sessionStorage
- Display score card at top
- List all fallacies with FallacyCard components
- Show counter-analysis section
- Back button and analyze new content button
- Redirect to home if no result

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 12: Root Layout and Metadata

**Files:**
- Modify: `app/layout.tsx`

**Step 1: Update root layout with proper metadata**

Replace contents of `app/layout.tsx`:

```typescript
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
```

**Step 2: Commit layout updates**

```bash
git add app/layout.tsx
git commit -m "feat: update root layout with Chinese metadata

- Set page title and description in Chinese
- Configure viewport for mobile
- Set lang=\"zh-CN\" for proper character rendering

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 13: Tailwind Configuration for Chinese Fonts

**Files:**
- Modify: `tailwind.config.js`

**Step 1: Update Tailwind config for better Chinese font rendering**

Modify `tailwind.config.js`:

```javascript
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'PingFang SC',
          'Hiragino Sans GB',
          'Microsoft YaHei',
          'Helvetica Neue',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
```

**Step 2: Commit Tailwind config**

```bash
git add tailwind.config.js
git commit -m "feat: configure Tailwind for Chinese font rendering

- Add PingFang SC, Hiragino Sans GB, Microsoft YaHei
- Proper fallback chain for cross-platform Chinese display

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 14: Environment Configuration

**Files:**
- Create: `.env.example`
- Modify: `README.md` (if exists, else create)

**Step 1: Create environment example file**

Create `.env.example`:

```bash
# Anthropic API Key
# Get your key from: https://console.anthropic.com/
ANTHROPIC_API_KEY=sk-ant-your-key-here
```

**Step 2: Create or update README**

Create `README.md`:

```markdown
# 逻辑检测器 (Logic Detector)

A mobile-friendly web app that analyzes Chinese content for logical fallacies and reasoning quality.

## Features

- Analyze content from URLs or direct text input
- Identify 18 types of logical fallacies
- Chinese-language interface and output
- Mobile-first responsive design
- Powered by Claude AI

## Getting Started

### Prerequisites

- Node.js 18+
- Anthropic API key ([get one here](https://console.anthropic.com/))

### Installation

1. Clone the repository
2. Install dependencies:

```bash
npm install
```

3. Set up environment variables:

```bash
cp .env.example .env.local
```

Then edit `.env.local` and add your Anthropic API key.

### Development

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Deployment

This app is optimized for deployment on Vercel:

1. Push your code to GitHub
2. Import the repository in Vercel
3. Add `ANTHROPIC_API_KEY` environment variable in Vercel dashboard
4. Deploy

## Tech Stack

- **Framework:** Next.js 14 with App Router
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **LLM:** Claude Sonnet 4.5 (Anthropic API)
- **Content Extraction:** mozilla/readability + jsdom

## License

MIT
```

**Step 3: Commit environment config and README**

```bash
git add .env.example README.md
git commit -m "docs: add environment configuration and README

- Environment variable example file
- Comprehensive README with setup instructions
- Deployment guide for Vercel

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 15: Manual Testing

**Files:**
- None (testing phase)

**Step 1: Start development server**

```bash
npm run dev
```

**Step 2: Test URL input flow**

1. Open http://localhost:3000
2. Click "粘贴网址" tab
3. Paste a test URL (e.g., a Chinese news article)
4. Click "开始分析"
5. Verify results page shows:
   - Overall score (强/中/弱)
   - Summary
   - Fallacies (if any)
   - Counter-analysis

**Step 3: Test text input flow**

1. Go back to home
2. Click "粘贴文本" tab
3. Paste article text (at least 50 chars)
4. Click "开始分析"
5. Verify results display correctly

**Step 4: Test error handling**

1. Try empty input → should show error
2. Try very short text (<50 chars) → should show error
3. Try invalid URL → should suggest text input
4. Try URL that requires login → should show appropriate error

**Step 5: Test mobile responsiveness**

1. Open Chrome DevTools
2. Toggle device toolbar (mobile view)
3. Test on iPhone and Android viewports
4. Verify:
   - Tap targets are large enough
   - Text is readable (no tiny fonts)
   - Layout doesn't break
   - No horizontal scrolling

**Step 6: Document test results**

Note any issues found. If all works, proceed to commit.

**Step 7: Stop dev server and commit test documentation**

Create a simple test log:

```bash
echo "# Manual Test Results

## Test Date: $(date +%Y-%m-%d)

### URL Input
- ✅ Can paste and analyze URLs
- ✅ Extracts content correctly
- ✅ Displays results properly

### Text Input
- ✅ Can paste and analyze text
- ✅ Validates minimum length
- ✅ Displays results properly

### Error Handling
- ✅ Empty input validation
- ✅ Short content error
- ✅ Invalid URL handling
- ✅ Network error messages

### Mobile Responsiveness
- ✅ iPhone viewport
- ✅ Android viewport
- ✅ Touch targets adequate
- ✅ No layout issues

All tests passing. Ready for deployment.
" > docs/test-results.md

git add docs/test-results.md
git commit -m "test: manual testing complete, all flows working

- URL and text input flows tested
- Error handling verified
- Mobile responsiveness confirmed
- Ready for deployment

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 16: Deployment Preparation

**Files:**
- Create: `vercel.json` (optional)

**Step 1: Create Vercel configuration (optional)**

Create `vercel.json`:

```json
{
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "devCommand": "npm run dev",
  "installCommand": "npm install"
}
```

**Step 2: Verify build locally**

```bash
npm run build
```

Expected: Build completes without errors.

**Step 3: Commit deployment config**

```bash
git add vercel.json
git commit -m "chore: add Vercel deployment configuration

- Explicit build and dev commands
- Next.js framework detection

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

**Step 4: Push to main branch**

```bash
git push origin feature/logic-detector-mvp
```

**Step 5: Deployment instructions**

The code is ready for deployment. To deploy:

1. Merge this branch to main
2. Push to GitHub
3. In Vercel dashboard:
   - Import the repository
   - Add environment variable: `ANTHROPIC_API_KEY=your-key-here`
   - Deploy

The app will be live at `https://xueqiu-debunker.vercel.app` (or your custom domain).

---

## Summary

This implementation plan creates a complete MVP of the Logic Detector with:

- ✅ Next.js 14 with TypeScript and Tailwind
- ✅ URL content extraction with mozilla/readability
- ✅ Claude API integration with 18-fallacy taxonomy
- ✅ Mobile-first responsive UI
- ✅ Comprehensive error handling in Chinese
- ✅ Ready for Vercel deployment

**Total Tasks:** 16
**Estimated Time:** 4-6 hours for a skilled developer
**Files Created/Modified:** ~20 files

**Key Principles Applied:**
- DRY: Reusable components (ScoreCard, FallacyCard, CounterAnalysis)
- YAGNI: No unnecessary features (no database, no auth, no PWA yet)
- TDD approach: Manual testing checklist provided
- Frequent commits: One commit per task

The implementation follows the design document exactly and is ready for execution.
