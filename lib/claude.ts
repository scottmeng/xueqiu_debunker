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
