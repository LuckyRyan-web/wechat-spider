import OpenAI from 'openai';
import * as cheerio from 'cheerio';
import { getArticleHtml } from '~/server/db/html';
import { upsertAnalysis, getAnalysis } from '~/server/db/analysis';
import { buildSummaryPrompt } from './prompts/summary';
import { buildClassificationPrompt } from './prompts/classification';
import { buildStylePrompt } from './prompts/style';

export type AnalysisType = 'summary' | 'classification' | 'style';
export const ALL_ANALYSIS_TYPES: AnalysisType[] = ['summary', 'classification', 'style'];

const MAX_TEXT_LENGTH = 12000;

const PROMPT_BUILDERS: Record<AnalysisType, (title: string, text: string) => { system: string; user: string }> = {
  summary: buildSummaryPrompt,
  classification: buildClassificationPrompt,
  style: buildStylePrompt,
};

// Singleton OpenAI client
let openaiClient: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (openaiClient) return openaiClient;

  const config = useRuntimeConfig();
  if (!config.aiApiKey) {
    throw new Error('AI_API_KEY is not configured');
  }

  const options: ConstructorParameters<typeof OpenAI>[0] = {
    apiKey: config.aiApiKey,
  };
  if (config.aiBaseUrl) {
    options.baseURL = config.aiBaseUrl;
  }

  openaiClient = new OpenAI(options);
  return openaiClient;
}

/**
 * Extract readable text from article HTML using cheerio.
 * Targets WeChat article-specific selectors.
 */
export function extractArticleText(html: string): string {
  const $ = cheerio.load(html);

  // Remove non-content elements
  $('script, style, noscript, iframe, svg, head, nav, footer, header').remove();

  // Try WeChat-specific content selectors
  let text = '';
  const selectors = ['#js_content', '.rich_media_content', '#js_article', 'article'];
  for (const selector of selectors) {
    const el = $(selector);
    if (el.length) {
      text = el.text();
      break;
    }
  }

  // Fallback to body
  if (!text) {
    text = $('body').text();
  }

  // Clean up whitespace
  text = text.replace(/\s+/g, ' ').trim();

  // Truncate if too long
  if (text.length > MAX_TEXT_LENGTH) {
    text = text.slice(0, MAX_TEXT_LENGTH) + '...(内容已截断)';
  }

  return text;
}

/**
 * Call OpenAI-compatible API for a chat completion.
 */
async function createCompletion(system: string, user: string): Promise<{ content: string; tokensUsed: number }> {
  const client = getOpenAIClient();
  const config = useRuntimeConfig();

  const response = await client.chat.completions.create({
    model: config.aiModel,
    temperature: 0.3,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });

  const content = response.choices[0]?.message?.content || '{}';
  const tokensUsed = response.usage?.total_tokens || 0;

  return { content, tokensUsed };
}

export interface AnalyzeResult {
  type: AnalysisType;
  result: Record<string, unknown>;
  tokensUsed: number;
  skipped?: boolean;
}

/**
 * Analyze a single article. Supports selective types and force re-analysis.
 */
export async function analyzeArticle(
  url: string,
  types: AnalysisType[] = ALL_ANALYSIS_TYPES,
  force = false,
): Promise<AnalyzeResult[]> {
  // Fetch HTML from database
  const htmlRow = getArticleHtml(url);
  if (!htmlRow) {
    throw new Error(`Article HTML not found for url: ${url}`);
  }

  // Extract text
  const text = extractArticleText(htmlRow.html);
  if (text.length < 50) {
    throw new Error('Article text too short for analysis (< 50 chars)');
  }

  const config = useRuntimeConfig();
  const results: AnalyzeResult[] = [];

  for (const type of types) {
    // Skip if already analyzed (unless force)
    if (!force) {
      const existing = getAnalysis(url, type);
      if (existing) {
        results.push({ type, result: JSON.parse(existing.result), tokensUsed: 0, skipped: true });
        continue;
      }
    }

    // Build prompt and call AI
    const promptBuilder = PROMPT_BUILDERS[type];
    const { system, user } = promptBuilder(htmlRow.title, text);
    const { content, tokensUsed } = await createCompletion(system, user);

    // Parse and validate JSON response
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error(`Failed to parse AI response as JSON for type ${type}: ${content.slice(0, 100)}`);
    }

    // Save to database
    upsertAnalysis({
      url,
      analysis_type: type,
      result: JSON.stringify(parsed),
      model: config.aiModel,
      provider: config.aiProvider,
      tokens_used: tokensUsed,
      created_at: Math.floor(Date.now() / 1000),
    });

    results.push({ type, result: parsed, tokensUsed });
  }

  return results;
}
