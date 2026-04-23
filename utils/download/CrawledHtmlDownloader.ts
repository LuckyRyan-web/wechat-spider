import { fetchAndSaveServerArticleHtml, type ServerArticleRow } from '~/apis/server';
import { DEFAULT_OPTIONS } from './constants';
import type { Callback, DownloaderStatus, DownloadOptions } from './types';

type DownloadableCrawledArticle = Pick<ServerArticleRow, 'fakeid' | 'link' | 'title'>;

export class CrawledHtmlDownloader {
    private readonly urls: string[];
    private readonly pending = new Set<string>();
    private readonly completed = new Set<string>();
    private readonly failed = new Set<string>();
    private readonly deleted = new Set<string>();
    private readonly articleByLink: Map<string, DownloadableCrawledArticle>;
    private readonly events = new Map<string, Callback[]>();
    private readonly options: Required<DownloadOptions>;
    private isRunning = false;
    private isStopping = false;

    constructor(articles: DownloadableCrawledArticle[], options: DownloadOptions = {}) {
        this.urls = articles.map(article => article.link).reverse();
        this.articleByLink = new Map(articles.map(article => [article.link, article]));
        this.options = {
            concurrency: options.concurrency ?? 3,
            timeout: options.timeout ?? DEFAULT_OPTIONS.TIMEOUT,
            maxRetries: options.maxRetries ?? DEFAULT_OPTIONS.MAX_RETRIES,
            cooldownPeriod: options.cooldownPeriod ?? DEFAULT_OPTIONS.COOLDOWN_PERIOD,
            maxFailures: options.maxFailures ?? DEFAULT_OPTIONS.MAX_FAILURES,
        };
        this.validateInputs(articles);
    }

    public on(type: string, listener: Callback) {
        if (!this.events.has(type)) {
            this.events.set(type, []);
        }
        this.events.get(type)!.push(listener);
    }

    public removeAllListeners() {
        this.events.clear();
    }

    public getStatus(): DownloaderStatus {
        return {
            pending: [...this.pending],
            completed: [...this.completed],
            failed: [...this.failed],
            deleted: [...this.deleted],
            proxy: new Map(),
        };
    }

    public async startDownload() {
        if (this.isRunning) {
            throw new Error('HTML 下载任务正在运行中，无需重复启动');
        }

        this.isRunning = true;
        const start = Date.now();
        this.emit('download:begin');

        try {
            await this.processDownloadQueue();
        } finally {
            this.isRunning = false;
            const elapse = Math.round((Date.now() - start) / 1000);
            this.emit('download:finish', elapse, this.getStatus());
        }
    }

    public stop() {
        this.isStopping = true;
    }

    private emit(type: string, ...args: any[]) {
        this.events.get(type)?.forEach(fn => {
            fn.call(type, ...args);
        });
    }

    private async processDownloadQueue() {
        const activePromises = new Set<Promise<void>>();

        begin: while (this.urls.length > 0 || activePromises.size > 0) {
            while (activePromises.size < this.options.concurrency && this.urls.length > 0) {
                if (this.isStopping) {
                    break begin;
                }

                const url = this.urls.pop()!;
                const promise = this.downloadArticleHtml(url);
                activePromises.add(promise);
                promise.finally(() => {
                    activePromises.delete(promise);
                    this.emit('download:progress', url, this.completed.has(url), this.getStatus());
                });
            }

            if (activePromises.size > 0) {
                await Promise.race(activePromises);
            }
        }

        if (this.isStopping) {
            this.emit('download:stop');
        }
    }

    private async downloadArticleHtml(url: string): Promise<void> {
        this.pending.add(url);
        const article = this.articleByLink.get(url);

        if (!article) {
            this.pending.delete(url);
            this.failed.add(url);
            return;
        }

        for (let attempt = 0; attempt < this.options.maxRetries; attempt++) {
            try {
                const result = await fetchAndSaveServerArticleHtml(article);

                if (result.status === 'Success') {
                    this.pending.delete(url);
                    this.completed.add(url);
                    return;
                }

                if (result.status === 'Deleted') {
                    this.emit('download:deleted', url);
                    this.pending.delete(url);
                    this.deleted.add(url);
                    return;
                }

                if (result.status === 'Exception') {
                    this.emit('download:exception', url, result.comment_id || '文章状态异常');
                    this.pending.delete(url);
                    this.failed.add(url);
                    return;
                }

                throw new Error(`文章 HTML 解析失败: ${url}`);
            } catch (error) {
                console.warn(`Attempt ${attempt + 1} failed for ${url} using server fetch:`, error);
            }
        }

        this.pending.delete(url);
        this.failed.add(url);
    }

    private validateInputs(articles: DownloadableCrawledArticle[]) {
        articles.forEach(article => {
            if (!article.fakeid) {
                throw new Error(`文章缺少 fakeid: ${article.link}`);
            }

            try {
                new URL(article.link);
            } catch {
                throw new Error(`非法URL: ${article.link}`);
            }
        });
    }
}
