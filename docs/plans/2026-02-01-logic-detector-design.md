# 逻辑检测器 (Logic Detector) — Design Document

**Date:** 2026-02-01
**Status:** Ready for Implementation
**Author:** Claude (with Kaizhi)

## Executive Summary

A mobile-friendly web app that analyzes Chinese content (especially from platforms like Xueqiu) for logical fallacies and reasoning quality. Users paste a URL or text, and receive a structured analysis identifying fallacies, providing counter-arguments, and scoring overall logic quality.

**Key Users:**
- Primary: Kaizhi (power user, desktop + mobile)
- Secondary: Kaizhi's mom (mobile-first, Chinese-only, non-technical)

**Core Value:** Quick evaluation of content quality to identify weak reasoning and logical errors in online discussions.

---

## Architecture Overview

### System Architecture

Single Next.js application with integrated frontend and backend:

```
User Input (URL/Text)
  → Next.js API Route (/api/analyze)
  → Content Extraction (if URL, using mozilla/readability)
  → Claude API (Sonnet with fallacy taxonomy prompt)
  → Structured JSON Response
  → React Frontend Rendering
```

**Components:**
- **Frontend:** Next.js 14 pages + React components + Tailwind CSS
- **Backend:** Next.js API routes (serverless functions)
- **External Services:** Claude API (Anthropic)
- **Deployment:** Vercel (single service, zero-config)

**No database required** — Stateless request-response architecture.

---

## Technical Stack

### Core Technologies

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Framework | Next.js 14 | API routes built-in, excellent Vercel deployment, mobile optimization |
| Language | TypeScript | Type safety for API contracts and component props |
| Styling | Tailwind CSS | Rapid mobile-first responsive design |
| Content Extraction | mozilla/readability + jsdom | Maintained library, handles Chinese well, runs in Node.js |
| LLM | Claude Sonnet 4.5 | Best quality/cost balance, native JSON mode |
| LLM Client | @anthropic-ai/sdk | Official SDK |
| Hosting | Vercel | Zero-config Next.js deployment, generous free tier |

### Key Dependencies

```json
{
  "dependencies": {
    "next": "^14.x",
    "react": "^18.x",
    "react-dom": "^18.x",
    "@anthropic-ai/sdk": "^0.x",
    "jsdom": "^24.x",
    "@mozilla/readability": "^0.5.x",
    "tailwindcss": "^3.x"
  }
}
```

---

## Data Models

### TypeScript Interfaces

```typescript
// Overall logic quality score
export type LogicScore = '强' | '中' | '弱';

// Individual fallacy
export interface Fallacy {
  name_zh: string;        // e.g., "幸存者偏差"
  name_en: string;        // e.g., "Survivorship Bias"
  quote: string;          // Specific quote from content
  explanation: string;    // Plain-language explanation
}

// Counter-analysis section
export interface CounterAnalysis {
  missing_evidence: string;           // What's missing or cherry-picked
  alternative_explanations: string;   // Alternative explanations
  improvements: string;               // How to improve the argument
}

// Complete analysis result
export interface AnalysisResult {
  overall_score: LogicScore;
  summary: string;                    // One-sentence summary
  fallacies: Fallacy[];
  counter_analysis: CounterAnalysis;
}

// API request
export interface AnalyzeRequest {
  url?: string;   // Either URL or text required
  text?: string;
}
```

---

## Content Extraction

### URL Content Extraction

**Approach:** JavaScript-based extraction using mozilla/readability (no separate Python service).

**Flow:**
1. Fetch URL using Node.js native `fetch()`
2. Parse HTML with `jsdom` to create DOM
3. Pass to Readability to extract article content
4. Return title, content (plain text), excerpt, byline

**Implementation (`lib/extractor.ts`):**

```typescript
import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';

export async function extractFromUrl(url: string) {
  // Fetch with timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  const response = await fetch(url, {
    signal: controller.signal,
    headers: { 'Accept-Charset': 'utf-8' }
  });

  clearTimeout(timeoutId);

  const html = await response.text();
  const dom = new JSDOM(html, { url });
  const reader = new Readability(dom.window.document);
  const article = reader.parse();

  if (!article || !article.textContent || article.textContent.length < 100) {
    throw new Error('EXTRACTION_FAILED');
  }

  return {
    title: article.title,
    content: article.textContent,
    excerpt: article.excerpt,
    byline: article.byline
  };
}
```

### Text Input

Direct passthrough — user's pasted text goes to Claude with generic title "直接粘贴的内容".

### Validation

- **Minimum length:** 50 characters
- **Maximum length:** 10,000 characters (prevent abuse)
- All errors returned in Chinese

---

## LLM Integration

### Claude API Configuration

```typescript
// lib/claude.ts
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});

export async function analyzeWithClaude(
  title: string,
  content: string
): Promise<AnalysisResult> {
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-5-20250929',
    max_tokens: 4096,
    temperature: 0.3,
    system: SYSTEM_PROMPT,
    messages: [{
      role: 'user',
      content: `请分析以下内容的逻辑质量：\n\n标题：${title}\n\n内容：\n${content}`
    }]
  });

  // Parse JSON from response
  const text = response.content[0].text;
  return JSON.parse(text);
}
```

### System Prompt

**Structure:** Single comprehensive prompt with full taxonomy, instructions, and JSON schema.

**Key Sections:**
1. Role definition (专业的逻辑分析助手)
2. Complete fallacy taxonomy (18 fallacies in Chinese + English)
3. Analysis requirements (5 key instructions)
4. Strict JSON output schema

**Fallacy Taxonomy (18 fallacies):**

| Chinese | English | Description |
|---------|---------|-------------|
| 幸存者偏差 | Survivorship Bias | Only looking at successes, ignoring failures |
| 诉诸权威 | Appeal to Authority | "Expert X said so" without evidence |
| 诉诸情感 | Appeal to Emotion | Using emotional language instead of logic |
| 稻草人谬误 | Straw Man | Misrepresenting an argument to attack it |
| 滑坡谬误 | Slippery Slope | A leads to catastrophe without justification |
| 虚假二分法 | False Dichotomy | Presenting only two options when more exist |
| 轶事证据 | Anecdotal Evidence | Using personal stories as proof |
| 确认偏差 | Confirmation Bias | Only citing supporting evidence |
| 相关非因果 | Correlation ≠ Causation | Assuming correlation implies causation |
| 诉诸人身 | Ad Hominem | Attacking the person not the argument |
| 移动门柱 | Moving the Goalposts | Changing criteria after evidence |
| 循环论证 | Circular Reasoning | Using conclusion as premise |
| 红鲱鱼 | Red Herring | Introducing irrelevant topics |
| 以偏概全 | Hasty Generalization | Broad conclusions from limited examples |
| 诉诸传统 | Appeal to Tradition | "Always been done this way" |
| 诉诸自然 | Appeal to Nature | "Natural = good" without justification |
| 德克萨斯神枪手 | Texas Sharpshooter | Cherry-picking data clusters |
| 赌徒谬误 | Gambler's Fallacy | Past random events affect future ones |

**Full prompt stored in:** `lib/prompts.ts`

---

## Frontend Design

### Page Structure

**Two main pages:**
1. **Home (`/`)** — Input page with URL/Text tabs
2. **Results (`/results`)** — Analysis display page

### Home Page

**Layout:**
```
┌─────────────────────────────────┐
│ 逻辑检测器                       │
├─────────────────────────────────┤
│ [粘贴网址] [粘贴文本]            │
├─────────────────────────────────┤
│                                 │
│  [Large textarea input]         │
│                                 │
├─────────────────────────────────┤
│      [开始分析 - Big Button]     │
└─────────────────────────────────┘
```

**Components:**
- `InputForm.tsx` — Tab switcher + textarea + submit button
- Loading state: "正在分析逻辑质量..." with spinner

**Mobile Optimizations:**
- Large touch targets (min 44px)
- Auto-focus textarea on mobile
- 16px minimum font size (prevent iOS zoom)
- Full-width button

### Results Page

**Layout:**
```
┌─────────────────────────────────┐
│ ← 返回                          │
├─────────────────────────────────┤
│ ┌───────────────────────────┐   │
│ │ 逻辑质量评分               │   │
│ │ [强] - Green badge        │   │
│ │ "论证基本合理，但..."      │   │
│ └───────────────────────────┘   │
├─────────────────────────────────┤
│ 发现的逻辑谬误 (3)              │
├─────────────────────────────────┤
│ ▼ 幸存者偏差                    │
│   Survivorship Bias            │
│                                │
│   原文引用:                     │
│   "只有成功的案例..."           │
│                                │
│   问题说明:                     │
│   "这忽略了大量失败案例..."      │
├─────────────────────────────────┤
│ [More fallacy cards...]        │
├─────────────────────────────────┤
│ ▼ 反面分析                      │
│                                │
│   缺失的证据: [content]         │
│   其他解释: [content]           │
│   改进建议: [content]           │
├─────────────────────────────────┤
│      [分析新内容]                │
└─────────────────────────────────┘
```

**Components:**
- `ScoreCard.tsx` — Overall score with colored badge
- `FallacyCard.tsx` — Collapsible card for each fallacy
- `CounterAnalysis.tsx` — Collapsible counter-analysis section

**Color Scheme:**
- **强 (Strong):** Green (#10b981)
- **中 (Medium):** Amber (#f59e0b)
- **弱 (Weak):** Red (#ef4444)
- Clean white background, subtle shadows

---

## API Design

### POST /api/analyze

**Request Body:**
```json
{
  "url": "https://xueqiu.com/...",  // Optional
  "text": "直接粘贴的内容..."        // Optional
}
```

At least one of `url` or `text` required.

**Response (Success):**
```json
{
  "overall_score": "中",
  "summary": "论证存在多处逻辑漏洞，需谨慎对待",
  "fallacies": [
    {
      "name_zh": "幸存者偏差",
      "name_en": "Survivorship Bias",
      "quote": "只看到成功的投资案例",
      "explanation": "文章只提到了成功的案例，完全忽略了失败的情况..."
    }
  ],
  "counter_analysis": {
    "missing_evidence": "缺少失败案例的数据...",
    "alternative_explanations": "可能是市场整体上涨导致...",
    "improvements": "需要对比成功和失败的完整样本..."
  }
}
```

**Response (Error):**
```json
{
  "error": "无法提取文章内容，请尝试粘贴文本"
}
```

HTTP status codes:
- 200: Success
- 400: Invalid input (too short, missing fields)
- 500: Server error (extraction/API failure)

---

## Error Handling

### Content Extraction Errors

| Error | User Message | Action |
|-------|--------------|--------|
| Network timeout (>10s) | "网络超时，请检查网址或尝试粘贴文本" | Retry button |
| Invalid URL format | "请输入有效的网址" | Client-side validation |
| 403/401 (login required) | "该页面需要登录才能访问，请复制内容后粘贴文本" | Auto-switch to text tab |
| Empty content (<50 chars) | "提取的内容太短，请尝试粘贴完整文本" | Suggest text input |
| Readability returns null | "无法识别文章内容，请尝试粘贴文本" | Fallback to text |

### Claude API Errors

| Error | User Message | Handling |
|-------|--------------|----------|
| Rate limiting (429) | "服务繁忙，请稍后重试" | Exponential backoff (2s, 4s) |
| Invalid API key | "服务配置错误，请联系管理员" | Server-side logging |
| Timeout (>30s) | "分析超时，请尝试较短的内容" | Abort request |
| Invalid JSON | "分析结果异常，请重试" | Retry once |
| Content too long | "内容过长，请粘贴文章主要部分（约5000字以内）" | Pre-flight check |

### Input Validation

- **Minimum:** 50 characters
- **Maximum:** 10,000 characters
- **URL format:** Basic http/https regex
- All errors in Chinese with actionable suggestions

---

## Project Structure

```
xueqiu_debunker/
├── app/
│   ├── page.tsx                 # Home page (URL/text input)
│   ├── results/
│   │   └── page.tsx             # Results display
│   ├── layout.tsx               # Root layout with metadata
│   └── api/
│       └── analyze/
│           └── route.ts         # POST /api/analyze
├── components/
│   ├── InputForm.tsx            # URL/Text tabs + submit
│   ├── ScoreCard.tsx            # Overall score display
│   ├── FallacyCard.tsx          # Individual fallacy card
│   └── CounterAnalysis.tsx      # Counter-analysis section
├── lib/
│   ├── extractor.ts             # Content extraction logic
│   ├── claude.ts                # Claude API client
│   ├── prompts.ts               # LLM system prompts
│   └── types.ts                 # TypeScript interfaces
├── public/
│   └── (static assets if needed)
├── docs/
│   └── plans/
│       └── 2026-02-01-logic-detector-design.md
├── .env.local                   # Local environment variables
├── package.json
├── tsconfig.json
├── tailwind.config.js
└── next.config.js
```

---

## Deployment

### Vercel Configuration

**Deployment Steps:**
1. Push code to GitHub
2. Import repository in Vercel dashboard
3. Add environment variable: `ANTHROPIC_API_KEY`
4. Deploy (automatic on push)
5. Domain: `xueqiu-debunker.vercel.app`

**Environment Variables:**
```bash
ANTHROPIC_API_KEY=sk-ant-...
NODE_ENV=production
```

**Performance:**
- Edge runtime for API routes (faster globally)
- Automatic code splitting
- No caching needed (stateless)

**Security:**
- API key in environment variables only
- Rate limiting on `/api/analyze`
- Input sanitization
- CORS restricted to own domain
- Content-Security-Policy headers

---

## Testing Strategy

### Manual Testing Checklist

**Content Extraction:**
- [ ] Xueqiu article URL
- [ ] Other Chinese sites (sina.com, 36kr.com)
- [ ] Login-walled content (graceful failure)
- [ ] Homepage URL (graceful failure)
- [ ] Invalid URL format
- [ ] Very long articles (>5000 words)

**Text Input:**
- [ ] Short text (<50 chars) — error
- [ ] Medium article (500-1000 words)
- [ ] Very long text (>10k words)
- [ ] Special characters and emojis

**Analysis Quality:**
- [ ] Obvious fallacies (survivorship bias, appeal to authority)
- [ ] Well-reasoned content (should score "强")
- [ ] Mixed-quality content (should score "中")
- [ ] Verify quotes and explanations are accurate

**Mobile:**
- [ ] iOS Safari (iPhone)
- [ ] Android Chrome
- [ ] URL paste from share sheet
- [ ] Text selection and paste
- [ ] Tap targets large enough
- [ ] Font sizes readable

**Error Handling:**
- [ ] Network timeout
- [ ] Invalid API key
- [ ] Rate limiting
- [ ] All errors in Chinese
- [ ] Fallback suggestions work

### User Acceptance Testing

**Critical test:** Your mom should be able to:
1. Paste a URL or text
2. Understand the results
3. Know what the fallacies mean
4. Get clear guidance on errors

**Success Criteria:**
- Analysis completes in <15 seconds
- Identified fallacies are legitimate and clear
- You would actually use this tool

---

## Out of Scope (MVP)

Explicitly **NOT** included in MVP:

- ❌ User accounts / authentication
- ❌ Saving analysis history
- ❌ Bookmarking articles
- ❌ Browser extension
- ❌ Image/screenshot OCR input
- ❌ Sites requiring authentication
- ❌ Multi-language output (Chinese only)
- ❌ Batch URL analysis
- ❌ PWA / "Add to Home Screen"
- ❌ Share-sheet integration
- ❌ Automated tests
- ❌ Complex monitoring/analytics

---

## Future Iterations (Post-MVP)

If MVP proves valuable, consider:

1. **PWA Support** — Add manifest.json, service worker, installable icon
2. **Analysis History** — Save past analyses (requires database)
3. **Share Results** — Generate shareable image or link
4. **Browser Extension** — Inline analysis on any page
5. **OCR Input** — Analyze screenshots
6. **Highlighted View** — Original content with fallacies highlighted inline
7. **Community Features** — Crowdsourced fallacy tagging
8. **More Content Types** — PDFs, social media threads
9. **Improved Extraction** — Python fallback service for complex sites

---

## Implementation Checklist

### Phase 1: Project Setup
- [ ] Initialize Next.js 14 project with TypeScript
- [ ] Install dependencies (Anthropic SDK, Readability, jsdom, Tailwind)
- [ ] Configure Tailwind CSS
- [ ] Set up project structure (components, lib, api)
- [ ] Create TypeScript interfaces

### Phase 2: Backend
- [ ] Implement content extraction (`lib/extractor.ts`)
- [ ] Write Claude API client (`lib/claude.ts`)
- [ ] Create system prompt with full taxonomy (`lib/prompts.ts`)
- [ ] Build `/api/analyze` route with error handling
- [ ] Test extraction with real URLs
- [ ] Test Claude API integration

### Phase 3: Frontend
- [ ] Build home page with URL/text tabs
- [ ] Create `InputForm` component
- [ ] Build results page layout
- [ ] Create `ScoreCard` component
- [ ] Create `FallacyCard` component (collapsible)
- [ ] Create `CounterAnalysis` component
- [ ] Add loading states
- [ ] Style for mobile-first responsive design

### Phase 4: Polish
- [ ] Add client-side input validation
- [ ] Implement comprehensive error messages (Chinese)
- [ ] Test all error scenarios
- [ ] Mobile testing (iOS Safari, Android Chrome)
- [ ] Performance check (<15 second target)

### Phase 5: Deployment
- [ ] Push to GitHub
- [ ] Configure Vercel project
- [ ] Add `ANTHROPIC_API_KEY` environment variable
- [ ] Deploy and test in production
- [ ] User testing with your mom

---

## Conclusion

This design provides a focused MVP for the 逻辑检测器 (Logic Detector) that can be built and deployed quickly while maintaining high quality for the target users. The architecture is simple, scalable, and follows modern best practices.

**Key Strengths:**
- Single-service deployment (no complexity)
- Mobile-first design for primary users
- Graceful error handling with fallbacks
- Clear, actionable output in Chinese
- Fast iteration path for improvements

**Ready for implementation.**
