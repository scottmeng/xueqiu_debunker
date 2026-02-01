import { Readability } from '@mozilla/readability';
import { JSDOM } from 'jsdom';
import { ExtractedContent } from './types';

const FETCH_TIMEOUT_MS = 10000;
const MIN_CONTENT_LENGTH = 100;

export class ContentExtractionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentExtractionError';
  }
}

export async function extractFromUrl(url: string): Promise<ExtractedContent> {
  // Validate URL format and protocol
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new ContentExtractionError('请输入有效的网址');
  }

  // Only allow HTTP and HTTPS protocols
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new ContentExtractionError('仅支持 HTTP 和 HTTPS 链接');
  }

  // Fetch with timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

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

  // Validate content type
  const contentType = response.headers.get('content-type');
  if (!contentType?.includes('text/html')) {
    throw new ContentExtractionError('该链接不是网页文章，请尝试粘贴文本');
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

  if (article.textContent.trim().length < MIN_CONTENT_LENGTH) {
    throw new ContentExtractionError('提取的内容太短，请尝试粘贴完整文本');
  }

  return {
    title: article.title || '未命名文章',
    content: article.textContent.trim(),
    excerpt: article.excerpt || '',
    byline: article.byline || null,
  };
}
