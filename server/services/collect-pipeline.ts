import { analyzeArticle } from '~/server/ai';
import type { ArticleRow } from '~/server/repositories/articles';
import { getArticleHtml, upsertArticleHtml } from '~/server/repositories/articleHtml';

const USER_AGENT =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36 WAE/1.0';

function wait(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Run the collect pipeline for a set of newly collected articles.
 * Phase 1: Download HTML for each article.
 * Phase 2: Trigger AI analysis for articles with HTML.
 * Runs in the background — caller should not await this.
 */
export async function runCollectPipeline(articles: ArticleRow[]): Promise<void> {
    // Phase 1: Download HTML
    for (const article of articles) {
        if (!article.link) continue;

        // Skip if HTML already exists
        const existingHtml = await getArticleHtml(article.link);
        if (existingHtml) continue;

        try {
            const response = await fetch(article.link, {
                headers: {
                    'User-Agent': USER_AGENT,
                    Referer: 'https://mp.weixin.qq.com/',
                },
            });

            if (!response.ok) {
                console.warn(`[collect-pipeline] HTML fetch failed for ${article.link}: HTTP ${response.status}`);
                continue;
            }

            const html = await response.text();
            await upsertArticleHtml({
                url: article.link,
                fakeid: article.fakeid,
                title: article.title,
                html,
                fetched_at: Math.floor(Date.now() / 1000),
            });
            console.log(`[collect-pipeline] HTML fetched for: ${article.title}`);
        } catch (err: any) {
            console.warn(`[collect-pipeline] HTML fetch error for ${article.link}:`, err?.message);
        }

        await wait(2000);
    }

    // Phase 2: AI analysis
    const config = useRuntimeConfig();
    if (!config.aiApiKey) {
        console.log('[collect-pipeline] AI_API_KEY not configured, skipping analysis phase');
        return;
    }

    for (const article of articles) {
        if (!article.link) continue;

        // Only analyze if HTML exists
        const htmlRow = await getArticleHtml(article.link);
        if (!htmlRow) continue;

        try {
            await analyzeArticle(article.link);
            console.log(`[collect-pipeline] Analysis complete for: ${article.title}`);
        } catch (err: any) {
            console.warn(`[collect-pipeline] Analysis error for ${article.link}:`, err?.message);
        }

        await wait(1000);
    }
}
