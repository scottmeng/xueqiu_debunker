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
