import * as cheerio from 'cheerio';
import TurndownService from 'turndown';

function normalizeResourceUrl(url: string): string {
    const trimmed = url.trim();
    if (trimmed.startsWith('//')) {
        return `https:${trimmed}`;
    }
    return trimmed;
}

function isDownloadableImageUrl(url: string): boolean {
    const normalized = normalizeResourceUrl(url);
    return /^https?:\/\//i.test(normalized);
}

function isRenderableImageUrl(url: string): boolean {
    const normalized = normalizeResourceUrl(url);
    return !!normalized && !/^(?:data|blob):/i.test(normalized);
}

function normalizeHtmlImages(html: string): string {
    const $ = cheerio.load(html, null, false);

    $('img').each((_, elem) => {
        const $img = $(elem);
        const rawUrl = $img.attr('src') || $img.attr('data-src') || '';

        if (!isRenderableImageUrl(rawUrl)) {
            $img.remove();
            return;
        }

        $img.attr('src', normalizeResourceUrl(rawUrl));
        $img.removeAttr('data-src');
        $img.removeAttr('data-type');
    });

    return $.html();
}

export function collectMarkdownImageResources(html: string): string[] {
    const $ = cheerio.load(html, null, false);
    const resources = new Set<string>();

    $('img').each((_, elem) => {
        const $img = $(elem);
        const rawUrl = $img.attr('src') || $img.attr('data-src') || '';
        if (isDownloadableImageUrl(rawUrl)) {
            resources.add(normalizeResourceUrl(rawUrl));
        }
    });

    return [...resources];
}

export function rewriteHtmlImageSources(html: string, urlMap: Map<string, string>): string {
    const $ = cheerio.load(html, null, false);

    $('img').each((_, elem) => {
        const $img = $(elem);
        const rawUrl = $img.attr('src') || $img.attr('data-src') || '';
        const normalizedUrl = normalizeResourceUrl(rawUrl);
        const localPath = urlMap.get(normalizedUrl);

        if (localPath) {
            $img.attr('src', localPath);
            $img.removeAttr('data-src');
        }
    });

    return $.html();
}

export function renderMarkdownFromHtml(html: string): string {
    const turndownService = new TurndownService({
        headingStyle: 'atx',
        codeBlockStyle: 'fenced',
    });

    return turndownService.turndown(normalizeHtmlImages(html));
}
