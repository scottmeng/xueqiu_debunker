# 逻辑检测器 (Logic Detector)

A mobile-friendly web app that analyzes Chinese content for logical fallacies and reasoning quality. Users paste a URL or text, and receive a structured analysis identifying fallacies, providing counter-arguments, and scoring overall logic quality.

## Features

- **URL or Text Input**: Analyze content from any URL or paste text directly
- **18 Logical Fallacies**: Comprehensive taxonomy of common fallacies in Chinese and English
- **Counter-Analysis**: Identify missing evidence, alternative explanations, and improvement suggestions
- **Logic Quality Score**: Overall assessment (强/中/弱) with detailed explanations
- **Mobile-First Design**: Optimized for iOS and Android devices
- **Chinese Language**: All analysis and UI in Chinese for native speakers

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **LLM**: Claude Sonnet 4.5 (Anthropic)
- **Content Extraction**: mozilla/readability + jsdom
- **Deployment**: Vercel

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- Anthropic API key (get from [console.anthropic.com](https://console.anthropic.com/))

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd xueqiu_debunker
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env.local
```

Edit `.env.local` and add your Anthropic API key:
```
ANTHROPIC_API_KEY=sk-ant-your-api-key-here
```

4. Run the development server:
```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

### Analyze by URL
1. Click the "粘贴网址" tab
2. Paste a URL to a Chinese article (e.g., from Xueqiu, Sina, 36Kr)
3. Click "开始分析"

### Analyze by Text
1. Click the "粘贴文本" tab
2. Paste the text content directly (minimum 50 characters)
3. Click "开始分析"

### Understanding Results

The analysis includes:
- **Overall Score**: 强 (Strong), 中 (Medium), or 弱 (Weak)
- **Summary**: One-sentence assessment of logic quality
- **Fallacies Found**: Specific logical errors with quotes and explanations
- **Counter-Analysis**: Missing evidence, alternative explanations, and improvement suggestions

## Project Structure

```
xueqiu_debunker/
├── app/
│   ├── page.tsx                 # Home page (URL/text input)
│   ├── results/page.tsx         # Results display
│   ├── layout.tsx               # Root layout with metadata
│   └── api/analyze/route.ts     # Analysis API endpoint
├── components/
│   ├── InputForm.tsx            # URL/Text input form
│   ├── ScoreCard.tsx            # Overall score display
│   ├── FallacyCard.tsx          # Individual fallacy card
│   └── CounterAnalysis.tsx      # Counter-analysis section
├── lib/
│   ├── extractor.ts             # Content extraction logic
│   ├── claude.ts                # Claude API client
│   ├── prompts.ts               # LLM system prompts
│   └── types.ts                 # TypeScript interfaces
└── docs/
    └── plans/                   # Design documents
```

## Deployment

### Deploy to Vercel

1. Push your code to GitHub
2. Import your repository in [Vercel](https://vercel.com)
3. Add environment variable: `ANTHROPIC_API_KEY`
4. Deploy (automatic on push)

### Environment Variables

Required environment variables:
- `ANTHROPIC_API_KEY`: Your Anthropic API key

## Development

### Build for Production
```bash
npm run build
```

### Start Production Server
```bash
npm start
```

### Type Checking
```bash
npm run type-check
```

## Error Handling

The app provides graceful error handling with clear Chinese messages:
- Network timeouts and invalid URLs
- Login-required pages (suggests text input)
- Content too short or too long
- API rate limiting and timeouts
- All errors include actionable suggestions

## Limitations (MVP)

This MVP does not include:
- User accounts or authentication
- Analysis history or bookmarking
- Browser extension
- OCR/screenshot analysis
- Sites requiring authentication
- Multi-language output
- Batch URL analysis

## Future Enhancements

Potential post-MVP features:
- PWA support for installable app
- Analysis history with database
- Share results as images or links
- Browser extension for inline analysis
- OCR input for screenshots
- Highlighted view with inline fallacy markers

## License

[Add your license here]

## Contributing

[Add contribution guidelines here]

## Support

For issues or questions, please [create an issue](link-to-issues) or contact [your-email].
