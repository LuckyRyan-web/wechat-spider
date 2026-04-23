export interface HtmlStatusArticle {
    has_html?: boolean | number | null;
}

export function getArticlesMissingHtml<T extends HtmlStatusArticle>(articles: T[]): T[] {
    return articles.filter(article => !article.has_html);
}

export function buildHtmlDownloadLabel(isDownloading: boolean, completed: number, total: number): string {
    if (!isDownloading || total <= 0) {
        return '下载正文 HTML';
    }

    return `下载正文 HTML ${completed}/${total}`;
}
