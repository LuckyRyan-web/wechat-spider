import mime from 'mime';
import { filterInvalidFilenameChars } from '#shared/utils/helpers';
import { normalizeHtml, parseCgiDataNew } from '#shared/utils/html';
import {
    collectMarkdownImageResources,
    renderMarkdownFromHtml,
    rewriteHtmlImageSources,
} from '#shared/utils/markdown-export';
import { renderHTMLFromCgiDataNew } from '#shared/utils/renderer';
import { fetchServerArticleHtml, type ServerArticleHtmlRow } from '~/apis/server';
import { BaseDownloader } from './BaseDownloader';
import type { DownloadOptions } from './types';

export type CrawledMarkdownExportMode = 'remote' | 'local';

interface RenderedArticle {
    htmlRow: ServerArticleHtmlRow;
    renderedHtml: string;
}

export class CrawledMarkdownExporter extends BaseDownloader {
    private exportRootDirectoryHandle: FileSystemDirectoryHandle | null = null;

    constructor(urls: string[], options: DownloadOptions = {}) {
        super(urls, options);
    }

    public async startExport(mode: CrawledMarkdownExportMode = 'remote'): Promise<boolean> {
        if (this.isRunning) {
            throw new Error('导出任务正在运行中，无需重复启动');
        }

        try {
            await this.acquireExportDirectoryHandle();
        } catch (err) {
            console.error(err);
            return false;
        }

        this.isRunning = true;
        this.emit('export:begin');
        this.emit('export:total', this.urls.length);

        try {
            for (let index = 0; index < this.urls.length; index++) {
                await this.exportArticle(this.urls[index], mode, index);
                this.emit('export:progress', index + 1);
            }
        } finally {
            this.isRunning = false;
            this.cancelAllPending();
            this.emit('export:finish');
        }

        return true;
    }

    private async exportArticle(url: string, mode: CrawledMarkdownExportMode, index: number) {
        const article = await this.getRenderedArticle(url);
        const filename = this.buildFileName(article.htmlRow, index);

        if (mode === 'remote') {
            const markdown = renderMarkdownFromHtml(article.renderedHtml);
            await this.writeFile(`${filename}.md`, new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
            return;
        }

        const dirname = filename;
        const urlMap = await this.downloadArticleImages(article.renderedHtml, article.htmlRow.fakeid, dirname);
        const markdown = renderMarkdownFromHtml(rewriteHtmlImageSources(article.renderedHtml, urlMap));
        await this.writeFile(`${dirname}/index.md`, new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
    }

    private async getRenderedArticle(url: string): Promise<RenderedArticle> {
        const htmlRow = await fetchServerArticleHtml(url);
        const cgiData = await parseCgiDataNew(htmlRow.html);
        const renderedHtml = cgiData
            ? await renderHTMLFromCgiDataNew(cgiData, false)
            : normalizeHtml(htmlRow.html, 'html');

        return { htmlRow, renderedHtml };
    }

    private async downloadArticleImages(html: string, fakeid: string, dirname: string): Promise<Map<string, string>> {
        const resources = collectMarkdownImageResources(html);
        const urlMap = new Map<string, string>();
        this.emit('export:download', resources.length);

        for (let index = 0; index < resources.length; index++) {
            const resourceUrl = resources[index];
            const blob = await this.downloadResource(resourceUrl, fakeid);

            if (blob) {
                const ext = this.getResourceExtension(resourceUrl, blob);
                const localPath = `./assets/${String(index + 1).padStart(3, '0')}.${ext}`;
                await this.writeFile(`${dirname}/${localPath.replace(/^\.\//, '')}`, blob);
                urlMap.set(resourceUrl, localPath);
            }

            this.emit('export:download:progress', resourceUrl, Boolean(blob), {
                completed: [...urlMap.keys()],
                total: resources.length,
            });
        }

        return urlMap;
    }

    private async downloadResource(url: string, fakeid: string): Promise<Blob | null> {
        this.pending.add(url);

        for (let attempt = 0; attempt < this.options.maxRetries; attempt++) {
            const proxy = this.proxyManager.getBestProxy();

            try {
                const blob = await this.download(fakeid, url, proxy);
                this.pending.delete(url);
                this.completed.add(url);
                this.proxyManager.recordSuccess(proxy);
                return blob;
            } catch (error) {
                await this.handleDownloadFailure(proxy, url, attempt, error);
            }
        }

        this.pending.delete(url);
        this.failed.add(url);
        return null;
    }

    private getResourceExtension(url: string, blob: Blob): string {
        const contentType = blob.type.split(';')[0];
        const contentExt = contentType ? mime.getExtension(contentType) : '';
        if (contentExt) {
            return contentExt === 'jpeg' ? 'jpg' : contentExt;
        }

        try {
            const parsed = new URL(url);
            const wxFormat = parsed.searchParams.get('wx_fmt') || parsed.searchParams.get('tp');
            if (wxFormat) {
                return wxFormat.replace(/^image\//, '').replace('jpeg', 'jpg');
            }
        } catch {
            // Keep default extension when the remote URL cannot be parsed.
        }

        return 'bin';
    }

    private buildFileName(article: ServerArticleHtmlRow, index: number): string {
        const title = article.title || `未命名文章_${index + 1}`;
        return filterInvalidFilenameChars(title) || `未命名文章_${index + 1}`;
    }

    private async acquireExportDirectoryHandle(): Promise<void> {
        if (!this.exportRootDirectoryHandle) {
            this.exportRootDirectoryHandle = await window.showDirectoryPicker({
                mode: 'readwrite',
                startIn: 'downloads',
            });
        }
    }

    private async writeFile(path: string, file: Blob): Promise<void> {
        const segment = path.split('/');
        const filename = segment[segment.length - 1];
        let directory = this.exportRootDirectoryHandle!;

        if (segment.length > 1) {
            for (const name of segment.slice(0, -1)) {
                directory = await directory.getDirectoryHandle(name, { create: true });
            }
        }

        const fileHandle = await directory.getFileHandle(filename, { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(file);
        await writable.close();
    }
}
