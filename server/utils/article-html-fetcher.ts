import * as cheerio from 'cheerio';
import { upsertArticleHtml } from '../repositories/articleHtml';

export type ArticleHtmlFetchStatus = 'Success' | 'Deleted' | 'Exception' | 'Error';

export interface FetchArticleHtmlInput {
    url: string;
    fakeid: string;
    title?: string;
}

export interface FetchArticleHtmlResult {
    success: boolean;
    status: ArticleHtmlFetchStatus;
    comment_id: string | null;
}

interface FetchArticleHtmlOptions {
    fetcher?: typeof fetch;
    now?: () => number;
}

function extractCommentId(html: string): string | null {
    const patterns = [
        /var comment_id = '(?<comment_id>\d+)' \|\| '0';/,
        /comment_id:\s*JsDecode\('(?<comment_id>\d+)'\)/,
        /d\.comment_id\s*=\s*xml \? getXmlValue\('comment_id\.DATA'\) : '(?<comment_id>\d+)';/,
        /window\.comment_id\s*=\s*'(?<comment_id>\d+)'/,
    ];

    for (const pattern of patterns) {
        const match = html.match(pattern);
        if (match?.groups?.comment_id) {
            return match.groups.comment_id;
        }
    }

    return null;
}

export function validateFetchedArticleHtml(html: string): [ArticleHtmlFetchStatus, string | null] {
    const $ = cheerio.load(html);
    const $jsArticle = $('#js_article');
    const $weuiMsg = $('.weui-msg');
    const $msgBlock = $('.mesg-block');

    if ($jsArticle.length === 1) {
        return ['Success', extractCommentId(html)];
    }

    if ($weuiMsg.length === 1) {
        const msg = $('.weui-msg .weui-msg__title').text().trim().replace(/\n+/g, '').replace(/ +/g, ' ');
        if (msg && ['The content has been deleted by the author.', '该内容已被发布者删除'].includes(msg)) {
            return ['Deleted', null];
        }
        return ['Exception', msg];
    }

    if ($msgBlock.length === 1) {
        const msg = $msgBlock.text().trim().replace(/\n+/g, '').replace(/ +/g, ' ');
        return ['Exception', msg];
    }

    return ['Error', null];
}

function assertFetchArticleHtmlInput(input: FetchArticleHtmlInput) {
    if (!input?.url || !input?.fakeid) {
        throw new Error('url and fakeid are required');
    }

    try {
        new URL(input.url);
    } catch {
        throw new Error(`invalid article url: ${input.url}`);
    }
}

export async function fetchAndSaveArticleHtml(
    input: FetchArticleHtmlInput,
    options: FetchArticleHtmlOptions = {}
): Promise<FetchArticleHtmlResult> {
    assertFetchArticleHtmlInput(input);

    const fetcher = options.fetcher || fetch;
    const response = await fetcher(input.url, {
        redirect: 'follow',
        headers: {
            accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            referer: 'https://mp.weixin.qq.com/',
            'user-agent':
                'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123 Safari/537.36',
        },
    });

    if (!response.ok) {
        throw new Error(`HTTP error while fetching article html: ${response.status}`);
    }

    const html = await response.text();
    const [status, commentId] = validateFetchedArticleHtml(html);

    if (status !== 'Success') {
        return {
            success: false,
            status,
            comment_id: commentId,
        };
    }

    await upsertArticleHtml({
        url: input.url,
        fakeid: input.fakeid,
        title: input.title || '',
        html,
        fetched_at: options.now ? options.now() : Math.floor(Date.now() / 1000),
    });

    return {
        success: true,
        status,
        comment_id: commentId,
    };
}
