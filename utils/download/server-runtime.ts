import { type ArticleDownloadRow, mapServerArticleRowToDownloadRow } from '#shared/utils/article-download-rows';
import { validateHTMLContent } from '#shared/utils/html';
import {
    fetchServerArticle,
    fetchServerArticleAccounts,
    fetchServerArticleHtml,
    type ServerArticleAccountRow,
} from '~/apis/server';
import type { HtmlDownloadAsset } from '~/utils/download/types';

let accountSummariesPromise: Promise<ServerArticleAccountRow[]> | null = null;

export async function resolveArticle(url: string): Promise<ArticleDownloadRow | null> {
    try {
        const row = await fetchServerArticle(url);
        return mapServerArticleRowToDownloadRow(row);
    } catch {
        return null;
    }
}

export async function resolveHtmlAsset(url: string): Promise<HtmlDownloadAsset | null> {
    try {
        const row = await fetchServerArticleHtml(url);
        const [status, commentID] = validateHTMLContent(row.html);

        return {
            fakeid: row.fakeid,
            url: row.url,
            title: row.title,
            file: new Blob([row.html], { type: 'text/html' }),
            commentID: status === 'Success' ? commentID : null,
        };
    } catch {
        return null;
    }
}

export async function resolveAccountSummaries(force = false): Promise<ServerArticleAccountRow[]> {
    if (!accountSummariesPromise || force) {
        accountSummariesPromise = fetchServerArticleAccounts()
            .then(response => response.accounts)
            .catch(error => {
                accountSummariesPromise = null;
                throw error;
            });
    }

    return accountSummariesPromise;
}
