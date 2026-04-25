import * as cheerio from 'cheerio';
import OpenAI from 'openai';
import TurndownService from 'turndown';
import { getAnalysis, upsertAnalysis } from '~/server/repositories/analysis';
import { getArticleHtml } from '~/server/repositories/articleHtml';
import { getAiCategories } from '~/server/repositories/settings';
import { formatDebugPreview, formatSecretStatus, isAiAnalysisDebugEnabled } from '../utils/ai-debug';
import { buildUnifiedPrompt } from './prompts/unified';

export type AnalysisType = 'summary' | 'classification' | 'style';
export const ALL_ANALYSIS_TYPES: AnalysisType[] = ['summary', 'classification', 'style'];

const MAX_TEXT_LENGTH = 12000;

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
 * Extract article content as Markdown using Turndown.
 * Targets WeChat article-specific selectors, converts HTML structure
 * to Markdown to preserve headings, lists, bold, links, etc.
 */
export function extractArticleMarkdown(html: string): string {
    const $ = cheerio.load(html);

    // Remove non-content elements
    $('script, style, noscript, iframe, svg, head, nav, footer, header').remove();

    // Remove images (not useful for text-based AI analysis)
    $('img').remove();

    // Try WeChat-specific content selectors
    let contentHtml = '';
    const selectors = ['#js_content', '.rich_media_content', '#js_article', 'article'];
    for (const selector of selectors) {
        const el = $(selector);
        if (el.length) {
            contentHtml = el.html() || '';
            break;
        }
    }

    // Fallback to body
    if (!contentHtml) {
        contentHtml = $('body').html() || '';
    }

    if (!contentHtml.trim()) {
        return '';
    }

    // Convert HTML to Markdown
    const turndown = new TurndownService({
        headingStyle: 'atx',
        bulletListMarker: '-',
        codeBlockStyle: 'fenced',
    });

    // Remove empty links and spans that don't add content
    turndown.addRule('emptyElements', {
        filter: node => {
            return (node.nodeName === 'A' || node.nodeName === 'SPAN') && !node.textContent?.trim();
        },
        replacement: () => '',
    });

    let markdown = turndown.turndown(contentHtml);

    // Clean up excessive whitespace
    markdown = markdown.replace(/\n{3,}/g, '\n\n').trim();

    // Truncate if too long
    if (markdown.length > MAX_TEXT_LENGTH) {
        markdown = markdown.slice(0, MAX_TEXT_LENGTH) + '\n\n...(内容已截断)';
    }

    return markdown;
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
 * Unified AI response structure from the single analysis call.
 */
interface UnifiedAnalysisResponse {
    // Summary
    summary?: string;
    keywords?: string[];
    // Classification
    category?: string;
    tags?: string[];
    topic?: string;
    // Style
    style?: string;
    readability?: number;
    quality?: number;
}

function logAiDebug(phase: string, payload: Record<string, unknown>): void {
    const config = useRuntimeConfig();
    if (!isAiAnalysisDebugEnabled(config.debugAiAnalysis)) {
        return;
    }

    console.log(`[ai][debug] ${phase}`, payload);
}

function summarizeAnalysisResult(parsed: UnifiedAnalysisResponse): Record<string, unknown> {
    return {
        summaryLength: parsed.summary?.length || 0,
        keywordCount: parsed.keywords?.length || 0,
        category: parsed.category || '',
        tagCount: parsed.tags?.length || 0,
        topicLength: parsed.topic?.length || 0,
        styleLength: parsed.style?.length || 0,
        readability: parsed.readability ?? null,
        quality: parsed.quality ?? null,
    };
}

/**
 * Analyze a single article with a unified prompt.
 * One API call returns summary + classification + style,
 * stored as separate rows for backward compatibility.
 */
export async function analyzeArticle(url: string, force = false): Promise<AnalyzeResult[]> {
    // Fetch HTML from database
    const htmlRow = await getArticleHtml(url);
    if (!htmlRow) {
        throw new Error(`Article HTML not found for url: ${url}`);
    }

    // Check if all analysis types already exist (unless force)
    if (!force) {
        const existingResults: AnalyzeResult[] = [];
        let allExist = true;
        for (const type of ALL_ANALYSIS_TYPES) {
            const existing = await getAnalysis(url, type);
            if (existing) {
                existingResults.push({ type, result: JSON.parse(existing.result), tokensUsed: 0, skipped: true });
            } else {
                allExist = false;
            }
        }
        if (allExist) {
            return existingResults;
        }
    }

    // Extract content as Markdown
    const markdown = extractArticleMarkdown(htmlRow.html);
    if (markdown.length < 50) {
        throw new Error('Article text too short for analysis (< 50 chars)');
    }

    // Build unified prompt with dynamic categories
    const config = useRuntimeConfig();
    const categories = await getAiCategories();
    const { system, user } = buildUnifiedPrompt(htmlRow.title, markdown, categories);
    const requestStartedAt = Date.now();

    logAiDebug('request', {
        url,
        title: htmlRow.title,
        force,
        model: config.aiModel,
        provider: config.aiProvider,
        baseUrl: config.aiBaseUrl || '[default]',
        apiKeyStatus: formatSecretStatus(config.aiApiKey),
        markdownLength: markdown.length,
        markdownPreview: formatDebugPreview(markdown),
        categoryCount: categories.length,
        categories,
        systemPreview: formatDebugPreview(system),
        userPreview: formatDebugPreview(user),
    });

    // Single API call
    let content: string;
    let tokensUsed: number;
    try {
        ({ content, tokensUsed } = await createCompletion(system, user));
    } catch (error) {
        logAiDebug('request-error', {
            url,
            title: htmlRow.title,
            model: config.aiModel,
            provider: config.aiProvider,
            durationMs: Date.now() - requestStartedAt,
            error: error instanceof Error ? error.message : String(error),
        });
        throw error;
    }

    const durationMs = Date.now() - requestStartedAt;

    logAiDebug('response', {
        url,
        title: htmlRow.title,
        model: config.aiModel,
        provider: config.aiProvider,
        durationMs,
        tokensUsed,
        rawPreview: formatDebugPreview(content),
    });

    // Parse response
    let parsed: UnifiedAnalysisResponse;
    try {
        parsed = JSON.parse(content);
    } catch (error) {
        logAiDebug('parse-error', {
            url,
            title: htmlRow.title,
            model: config.aiModel,
            provider: config.aiProvider,
            durationMs,
            tokensUsed,
            rawPreview: formatDebugPreview(content),
            error: error instanceof Error ? error.message : String(error),
        });
        throw new Error(`Failed to parse AI response as JSON: ${content.slice(0, 200)}`);
    }

    const now = Math.floor(Date.now() / 1000);
    const perTypeTokens = Math.ceil(tokensUsed / 3);

    // Split unified response into 3 rows for backward compatibility
    const summaryResult = {
        summary: parsed.summary || '',
        keywords: parsed.keywords || [],
    };
    const classificationResult = {
        category: parsed.category || '其他',
        tags: parsed.tags || [],
        topic: parsed.topic || '',
    };
    const styleResult = {
        style: parsed.style || '',
        readability: parsed.readability ?? 0,
        quality: parsed.quality ?? 0,
    };

    const typeResults: { type: AnalysisType; result: Record<string, unknown> }[] = [
        { type: 'summary', result: summaryResult },
        { type: 'classification', result: classificationResult },
        { type: 'style', result: styleResult },
    ];

    const results: AnalyzeResult[] = [];
    for (const { type, result } of typeResults) {
        await upsertAnalysis({
            url,
            analysis_type: type,
            result: JSON.stringify(result),
            model: config.aiModel,
            provider: config.aiProvider,
            tokens_used: perTypeTokens,
            created_at: now,
        });
        results.push({ type, result, tokensUsed: perTypeTokens });
    }

    logAiDebug('result', {
        url,
        title: htmlRow.title,
        durationMs,
        tokensUsed,
        perTypeTokens,
        parsedSummary: summarizeAnalysisResult(parsed),
    });

    console.log(`[ai] Unified analysis done for: ${htmlRow.title} (${tokensUsed} tokens)`);
    return results;
}
