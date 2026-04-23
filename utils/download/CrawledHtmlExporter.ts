import { filterInvalidFilenameChars } from '#shared/utils/helpers';
import { normalizeHtml, parseCgiDataNew } from '#shared/utils/html';
import { buildStandaloneHtmlDocument } from '#shared/utils/html-export';
import { renderHTMLFromCgiDataNew } from '#shared/utils/renderer';
import { fetchServerArticleHtml, type ServerArticleHtmlRow } from '~/apis/server';
import { BaseDownloader } from './BaseDownloader';
import type { DownloadOptions } from './types';

interface RenderedHtmlArticle {
    htmlRow: ServerArticleHtmlRow;
    renderedHtml: string;
}

export class CrawledHtmlExporter extends BaseDownloader {
    private exportRootDirectoryHandle: FileSystemDirectoryHandle | null = null;

    constructor(urls: string[], options: DownloadOptions = {}) {
        super(urls, options);
    }

    public async startExport(): Promise<boolean> {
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
                await this.exportArticle(this.urls[index], index);
                this.emit('export:progress', index + 1);
            }
        } finally {
            this.isRunning = false;
            this.cancelAllPending();
            this.emit('export:finish');
        }

        return true;
    }

    private async exportArticle(url: string, index: number) {
        const article = await this.getRenderedArticle(url);
        const filename = this.buildFileName(article.htmlRow, index);
        const html = buildStandaloneHtmlDocument(article.htmlRow.title || filename, article.renderedHtml);

        await this.writeFile(`${filename}.html`, new Blob([html], { type: 'text/html;charset=utf-8' }));
    }

    private async getRenderedArticle(url: string): Promise<RenderedHtmlArticle> {
        const htmlRow = await fetchServerArticleHtml(url);
        const cgiData = await parseCgiDataNew(htmlRow.html);
        const renderedHtml = cgiData
            ? await renderHTMLFromCgiDataNew(cgiData, false)
            : normalizeHtml(htmlRow.html, 'html');

        return { htmlRow, renderedHtml };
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
