import { normalizeHtml, parseCgiDataNew } from '#shared/utils/html';
import { renderHTMLFromCgiDataNew } from '#shared/utils/renderer';
import { fetchServerArticleHtml, type ServerArticleHtmlRow } from '~/apis/server';
import { BaseDownloader } from './BaseDownloader';
import type { DownloadOptions } from './types';

interface RenderedPdfArticle {
    htmlRow: ServerArticleHtmlRow;
    renderedHtml: string;
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export class CrawledPdfExporter extends BaseDownloader {
    private printWindow: Window | null = null;

    constructor(urls: string[], options: DownloadOptions = {}) {
        super(urls, options);
    }

    public async startExport(): Promise<boolean> {
        if (this.isRunning) {
            throw new Error('导出任务正在运行中，无需重复启动');
        }

        this.printWindow = window.open('', '_blank', 'width=900,height=1200');
        if (!this.printWindow) {
            throw new Error('浏览器阻止了打印窗口，请允许弹窗后重试');
        }

        this.writeLoadingDocument();
        this.isRunning = true;
        this.emit('export:begin');
        this.emit('export:total', this.urls.length);

        try {
            const articles: RenderedPdfArticle[] = [];
            for (let index = 0; index < this.urls.length; index++) {
                articles.push(await this.getRenderedArticle(this.urls[index]));
                this.emit('export:progress', index + 1);
            }

            this.writePrintDocument(articles);
        } finally {
            this.isRunning = false;
            this.cancelAllPending();
            this.emit('export:finish');
        }

        return true;
    }

    private async getRenderedArticle(url: string): Promise<RenderedPdfArticle> {
        const htmlRow = await fetchServerArticleHtml(url);
        const cgiData = await parseCgiDataNew(htmlRow.html);
        const renderedHtml = cgiData
            ? await renderHTMLFromCgiDataNew(cgiData, false)
            : normalizeHtml(htmlRow.html, 'html');

        return { htmlRow, renderedHtml };
    }

    private writeLoadingDocument() {
        this.printWindow!.document.open();
        this.printWindow!.document.write(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>PDF 导出准备中</title>
  <style>
    body {
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
      padding: 48px;
      color: #111827;
    }
  </style>
</head>
<body>
  <h1>PDF 导出准备中</h1>
  <p>正在从 SQLite 正文缓存读取文章，请稍候...</p>
</body>
</html>`);
        this.printWindow!.document.close();
    }

    private writePrintDocument(articles: RenderedPdfArticle[]) {
        const title =
            articles.length === 1
                ? articles[0].htmlRow.title || '微信文章导出'
                : `微信文章导出（${articles.length}篇）`;
        const sections = articles
            .map(article => `<section class="article-page">${this.extractBodyHtml(article.renderedHtml)}</section>`)
            .join('\n');

        this.printWindow!.document.open();
        this.printWindow!.document.write(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>${escapeHtml(title)}</title>
  <style>
    @page {
      size: A4;
      margin: 12mm;
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      background: #f3f4f6;
      color: rgba(0, 0, 0, 0.9);
      font-family: "PingFang SC", system-ui, -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
      line-height: 1.6;
    }

    img,
    video,
    svg {
      max-width: 100%;
      height: auto;
    }

    .article-page {
      max-width: 794px;
      min-height: 1123px;
      margin: 24px auto;
      padding: 32px;
      background: #fff;
      break-after: page;
      page-break-after: always;
      overflow-wrap: break-word;
    }

    .article-page:last-child {
      break-after: auto;
      page-break-after: auto;
    }

    @media print {
      body {
        background: #fff;
      }

      .article-page {
        max-width: none;
        min-height: 0;
        margin: 0;
        padding: 0;
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
${sections}
<script>
  async function waitForImages() {
    const images = Array.from(document.images).filter(img => !img.complete);
    if (images.length === 0) return;

    await Promise.race([
      Promise.all(images.map(img => new Promise(resolve => {
        img.onload = resolve;
        img.onerror = resolve;
      }))),
      new Promise(resolve => setTimeout(resolve, 5000)),
    ]);
  }

  window.addEventListener('load', async () => {
    await waitForImages();
    window.focus();
    setTimeout(() => window.print(), 250);
  });
</script>
</body>
</html>`);
        this.printWindow!.document.close();
    }

    private extractBodyHtml(html: string): string {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        return doc.body?.innerHTML || html;
    }
}
