import { formatElapsedTime } from '#shared/utils/helpers';
import toastFactory from '~/composables/toast';
import { CrawledHtmlExporter } from '~/utils/download/CrawledHtmlExporter';
import { CrawledMarkdownExporter } from '~/utils/download/CrawledMarkdownExporter';
import { CrawledPdfExporter } from '~/utils/download/CrawledPdfExporter';
import { Exporter } from '~/utils/download/Exporter';
import type { ExporterStatus } from '~/utils/download/types';

export default () => {
    const toast = toastFactory();

    const loading = ref(false);
    const phase = ref('导出中');
    const completed_count = ref(0);
    const total_count = ref(0);

    // 导出 excel
    async function export2excel(urls: string[]) {
        if (urls.length === 0) {
            toast.warning('提示', '请先选择文章');
            return;
        }

        const manager = new Exporter(urls);
        manager.on('export:begin', () => {
            phase.value = '导出中';
            completed_count.value = 0;
            total_count.value = 0;
        });
        manager.on('export:total', (total: number) => {
            total_count.value = total;
        });
        manager.on('export:progress', (num: number) => {
            completed_count.value = num;
        });
        manager.on('export:finish', (seconds: number) => {
            console.debug('耗时:', formatElapsedTime(seconds));
            toast.success('Excel 导出完成', `本次导出耗时 ${formatElapsedTime(seconds)}`);
        });

        try {
            loading.value = true;
            await manager.startExport('excel');
        } catch (error) {
            console.error('导出任务失败:', error);
            alert((error as Error).message);
        } finally {
            loading.value = false;
        }
    }

    // 导出 json
    async function export2json(urls: string[]) {
        if (urls.length === 0) {
            toast.warning('提示', '请先选择文章');
            return;
        }

        const manager = new Exporter(urls);
        manager.on('export:begin', () => {
            phase.value = '导出中';
            completed_count.value = 0;
            total_count.value = 0;
        });
        manager.on('export:total', (total: number) => {
            total_count.value = total;
        });
        manager.on('export:progress', (num: number) => {
            completed_count.value = num;
        });
        manager.on('export:finish', (seconds: number) => {
            console.debug('耗时:', formatElapsedTime(seconds));
            toast.success('Json 导出完成', `本次导出耗时 ${formatElapsedTime(seconds)}`);
        });

        try {
            loading.value = true;
            await manager.startExport('json');
        } catch (error) {
            console.error('导出任务失败:', error);
            alert((error as Error).message);
        } finally {
            loading.value = false;
        }
    }

    // 导出 html
    async function export2html(urls: string[]) {
        if (urls.length === 0) {
            toast.warning('提示', '请先选择文章');
            return;
        }

        const manager = new CrawledHtmlExporter(urls);
        manager.on('export:begin', () => {
            phase.value = '准备导出';
            completed_count.value = 0;
            total_count.value = 0;
        });
        manager.on('export:total', (total: number) => {
            phase.value = '写入中';
            total_count.value = total;
        });
        manager.on('export:progress', (index: number) => {
            completed_count.value = index;
        });
        manager.on('export:finish', () => {
            toast.success('HTML 导出完成', '已从 SQLite 正文缓存导出 HTML 文件');
        });

        try {
            loading.value = true;
            await manager.startExport();
        } catch (error) {
            console.error('导出任务失败:', error);
            alert((error as Error).message);
        } finally {
            loading.value = false;
        }
    }

    // 导出 txt
    async function export2txt(urls: string[]) {
        if (urls.length === 0) {
            toast.warning('提示', '请先选择文章');
            return;
        }

        const manager = new Exporter(urls);
        manager.on('export:begin', () => {
            phase.value = '资源解析中';
            completed_count.value = 0;
            total_count.value = 0;
        });
        manager.on('export:total', (total: number) => {
            phase.value = '导出中';
            completed_count.value = 0;
            total_count.value = total;
        });
        manager.on('export:progress', (index: number) => {
            completed_count.value = index;
        });
        manager.on('export:finish', (seconds: number) => {
            console.debug('耗时:', formatElapsedTime(seconds));
            toast.success('Txt 导出完成', `本次导出耗时 ${formatElapsedTime(seconds)}`);
        });

        try {
            loading.value = true;
            await manager.startExport('txt');
        } catch (error) {
            console.error('导出任务失败:', error);
            alert((error as Error).message);
        } finally {
            loading.value = false;
        }
    }

    // 导出 markdown
    async function export2markdown(urls: string[]) {
        if (urls.length === 0) {
            toast.success('提示', '请先选择文章');
            return;
        }

        const manager = new CrawledMarkdownExporter(urls);
        manager.on('export:begin', () => {
            phase.value = '准备导出';
            completed_count.value = 0;
            total_count.value = 0;
        });
        manager.on('export:total', (total: number) => {
            phase.value = '写入中';
            completed_count.value = 0;
            total_count.value = total;
        });
        manager.on('export:download', () => {
            phase.value = '下载图片中';
        });
        manager.on('export:download:progress', (_url: string, _success: boolean, status: ExporterStatus) => {
            completed_count.value = status.completed.length;
        });
        manager.on('export:progress', (index: number) => {
            phase.value = '写入中';
            completed_count.value = index;
        });
        manager.on('export:finish', () => {
            toast.success('Markdown 导出完成', '已从 SQLite 正文缓存导出 Markdown');
        });

        try {
            loading.value = true;
            await manager.startExport('remote');
        } catch (error) {
            console.error('导出任务失败:', error);
            alert((error as Error).message);
        } finally {
            loading.value = false;
        }
    }

    // 导出 word
    async function export2word(urls: string[]) {
        if (urls.length === 0) {
            toast.warning('提示', '请先选择文章');
            return;
        }

        const manager = new Exporter(urls);
        manager.on('export:begin', () => {
            phase.value = '资源解析中';
            completed_count.value = 0;
            total_count.value = 0;
        });
        manager.on('export:total', (total: number) => {
            phase.value = '导出中';
            completed_count.value = 0;
            total_count.value = total;
        });
        manager.on('export:progress', (index: number) => {
            completed_count.value = index;
        });
        manager.on('export:finish', (seconds: number) => {
            console.debug('耗时:', formatElapsedTime(seconds));
            toast.success('Word 导出完成', `本次导出耗时 ${formatElapsedTime(seconds)}`);
        });

        try {
            loading.value = true;
            await manager.startExport('word');
        } catch (error) {
            console.error('导出任务失败:', error);
            alert((error as Error).message);
        } finally {
            loading.value = false;
        }
    }

    // 导出 pdf
    async function export2pdf(urls: string[]) {
        if (urls.length === 0) {
            toast.warning('提示', '请先选择文章');
            return;
        }

        const manager = new CrawledPdfExporter(urls);
        manager.on('export:begin', () => {
            phase.value = '准备导出';
            completed_count.value = 0;
            total_count.value = 0;
        });
        manager.on('export:total', (total: number) => {
            phase.value = '渲染中';
            total_count.value = total;
        });
        manager.on('export:progress', (index: number) => {
            completed_count.value = index;
        });
        manager.on('export:finish', () => {
            toast.success('PDF 导出已打开', '请在浏览器打印窗口中选择“另存为 PDF”');
        });

        try {
            loading.value = true;
            await manager.startExport();
        } catch (error) {
            console.error('导出任务失败:', error);
            alert((error as Error).message);
        } finally {
            loading.value = false;
        }
    }

    const needsContentFormats = new Set(['html', 'text', 'markdown', 'word']);

    function exportFile(
        type: 'excel' | 'json' | 'html' | 'text' | 'markdown' | 'word' | 'pdf',
        urls: string[],
        contentNotDownloadedCount?: number
    ) {
        if (needsContentFormats.has(type) && contentNotDownloadedCount) {
            toast.warning('提示', `有 ${contentNotDownloadedCount} 篇文章尚未抓取内容，请先抓取内容后再导出`);
            return;
        }

        switch (type) {
            case 'excel':
                return export2excel(urls);
            case 'json':
                return export2json(urls);
            case 'html':
                return export2html(urls);
            case 'text':
                return export2txt(urls);
            case 'markdown':
                return export2markdown(urls);
            case 'word':
                return export2word(urls);
            case 'pdf':
                return export2pdf(urls);
        }
    }

    return {
        loading,
        phase,
        completed_count,
        total_count,
        exportFile,
    };
};
