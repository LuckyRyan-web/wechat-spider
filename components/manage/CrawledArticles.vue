<script setup lang="ts">
import { buildHtmlDownloadLabel, getArticlesMissingHtml } from '#shared/utils/crawled-article-download';
import { formatElapsedTime } from '#shared/utils/helpers';
import { parseCgiDataNew } from '#shared/utils/html';
import { renderHTMLFromCgiDataNew } from '#shared/utils/renderer';
import {
    type AiAnalysisResult,
    deleteServerArticle,
    deleteServerArticles,
    fetchAiAnalysisResult,
    fetchServerArticleAccounts,
    fetchServerArticleHtml,
    fetchServerArticles,
    type ServerArticleAccountRow,
    type ServerArticleRow,
    triggerAiAnalysis,
} from '~/apis/server';
import ConfirmModal from '~/components/modal/Confirm.vue';
import HtmlRenderer from '~/components/preview/HtmlRenderer.vue';
import ColumnVisibilityPopover from '~/components/table/ColumnVisibilityPopover.vue';
import toastFactory from '~/composables/toast';
import { dashboardTableCardUi } from '~/utils/dashboard-ui';
import { CrawledHtmlDownloader } from '~/utils/download/CrawledHtmlDownloader';
import { CrawledHtmlExporter } from '~/utils/download/CrawledHtmlExporter';
import { CrawledMarkdownExporter, type CrawledMarkdownExportMode } from '~/utils/download/CrawledMarkdownExporter';
import { CrawledPdfExporter } from '~/utils/download/CrawledPdfExporter';
import type { DownloaderStatus } from '~/utils/download/types';
import {
    type ColumnVisibilityState,
    createColumnVisibilityState,
    type DisplayColumn,
    getVisibleTableColumns,
} from '~/utils/table-columns';

const ALL_ACCOUNTS_VALUE = '__all__';
const ALL_FILTER_VALUE = 'all';
const BATCH_ANALYSIS_CONCURRENCY = 2;

const accounts = ref<ServerArticleAccountRow[]>([]);
const selectedFakeid = ref(ALL_ACCOUNTS_VALUE);
const selectedHtmlStatus = ref(ALL_FILTER_VALUE);
const selectedAnalysisStatus = ref(ALL_FILTER_VALUE);
const selectedArticles = ref<ServerArticleRow[]>([]);
const articles = ref<ServerArticleRow[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 50;
const loading = ref(false);
const accountsLoading = ref(false);
const deletingLinks = ref<string[]>([]);
const bulkDeleting = ref(false);
const htmlDownloading = ref(false);
const htmlDownloadCompleted = ref(0);
const htmlDownloadTotal = ref(0);
const htmlDownloadingLinks = ref<string[]>([]);
const markdownExporting = ref(false);
const markdownExportPhase = ref('导出中');
const markdownExportCompleted = ref(0);
const markdownExportTotal = ref(0);
const batchAnalysisVisible = ref(false);
const batchAnalysisRunning = ref(false);
const batchAnalysisTotal = ref(0);
const batchAnalysisCompleted = ref(0);
const batchAnalysisFailed = ref(0);
const batchAnalysisActive = ref(0);
const batchAnalysisSkipped = ref(0);
const batchAnalysisRunningLinks = ref<string[]>([]);
const toast = toastFactory();
const modal = useModal();

// Preview state
const previewOpen = ref(false);
const previewHtml = ref('');
const previewTitle = ref('');
const previewLoading = ref(false);

// AI analysis state
const analysisOpen = ref(false);
const analysisResults = ref<AiAnalysisResult[]>([]);
const analysisTitle = ref('');
const analysisLoading = ref(false);
const analysisUrl = ref('');
const analysisTriggering = ref(false);

const tableColumns: DisplayColumn[] = [
    { key: 'select', label: '选择', required: true },
    { key: 'title', label: '标题' },
    { key: 'create_time', label: '发布时间' },
    { key: 'has_html', label: '正文 HTML' },
    { key: 'has_analysis', label: 'AI 分析' },
    { key: 'actions', label: '操作', required: true },
];
const columnVisibility = useLocalStorage<ColumnVisibilityState>(
    'tableColumnVisibility-crawled-articles',
    createColumnVisibilityState(tableColumns)
);
const visibleColumns = computed(() => getVisibleTableColumns(tableColumns, columnVisibility.value));
const crawledTableCardUi = {
    ...dashboardTableCardUi,
    body: 'min-h-0 flex-1 overflow-auto p-0 sm:p-0',
};

const htmlStatusOptions = [
    { label: '全部正文', value: ALL_FILTER_VALUE },
    { label: '有正文 HTML', value: 'has' },
    { label: '无正文 HTML', value: 'missing' },
];

const analysisStatusOptions = [
    { label: '全部分析', value: ALL_FILTER_VALUE },
    { label: '已分析', value: 'analyzed' },
    { label: '未分析', value: 'unanalyzed' },
];

const selectedQueryFakeid = computed(() => (selectedFakeid.value === ALL_ACCOUNTS_VALUE ? '' : selectedFakeid.value));
const selectedHtmlFilter = computed(() => {
    if (selectedHtmlStatus.value === 'has') return true;
    if (selectedHtmlStatus.value === 'missing') return false;
    return undefined;
});
const selectedAnalysisFilter = computed(() => {
    if (selectedAnalysisStatus.value === 'analyzed') return true;
    if (selectedAnalysisStatus.value === 'unanalyzed') return false;
    return undefined;
});
const totalAccountArticles = computed(() => accounts.value.reduce((sum, account) => sum + account.article_count, 0));
const selectedArticleLinks = computed(() => selectedArticles.value.map(article => article.link));
const selectedMissingHtmlArticles = computed(() => getArticlesMissingHtml(selectedArticles.value));
const selectedAnalyzableArticles = computed(() => selectedArticles.value.filter(article => article.has_html));
const selectedContentNotDownloadedCount = computed(() => selectedMissingHtmlArticles.value.length);
const htmlDownloadLabel = computed(() =>
    buildHtmlDownloadLabel(htmlDownloading.value, htmlDownloadCompleted.value, htmlDownloadTotal.value)
);
const markdownExportLabel = computed(() => {
    if (!markdownExporting.value) {
        return '导出';
    }

    if (markdownExportTotal.value <= 0) {
        return markdownExportPhase.value;
    }

    return `${markdownExportPhase.value} ${markdownExportCompleted.value}/${markdownExportTotal.value}`;
});
const batchAnalysisSettledCount = computed(() => batchAnalysisCompleted.value + batchAnalysisFailed.value);
const batchAnalysisProgressColor = computed(() => {
    if (batchAnalysisRunning.value) return 'primary';
    if (batchAnalysisFailed.value > 0) return 'warning';
    return 'success';
});
const batchAnalysisStatusText = computed(() => {
    if (!batchAnalysisVisible.value || batchAnalysisTotal.value === 0) return '';

    const skippedText = batchAnalysisSkipped.value > 0 ? `，跳过 ${batchAnalysisSkipped.value}` : '';
    return `进行中 ${batchAnalysisActive.value}，已完成 ${batchAnalysisCompleted.value}，失败 ${batchAnalysisFailed.value}${skippedText}`;
});
const accountOptions = computed(() => [
    {
        label: `全部公众号${totalAccountArticles.value ? `（${totalAccountArticles.value} 篇）` : ''}`,
        value: ALL_ACCOUNTS_VALUE,
    },
    ...accounts.value.map(account => ({
        label: `${account.nickname}${account.article_count ? `（${account.article_count} 篇）` : ''}`,
        value: account.fakeid,
        avatar: account.round_head_img ? { src: account.round_head_img } : undefined,
    })),
]);

const totalPages = computed(() => Math.ceil(total.value / pageSize));
const selectedAccountLabel = computed(() => {
    if (selectedFakeid.value === ALL_ACCOUNTS_VALUE) return '全部公众号';
    return accounts.value.find(account => account.fakeid === selectedFakeid.value)?.nickname || '当前公众号';
});

async function loadAccounts() {
    accountsLoading.value = true;
    try {
        const res = await fetchServerArticleAccounts();
        accounts.value = res.accounts;
        if (!selectedFakeid.value) {
            selectedFakeid.value = ALL_ACCOUNTS_VALUE;
        }

        if (
            selectedFakeid.value !== ALL_ACCOUNTS_VALUE &&
            !accounts.value.some(account => account.fakeid === selectedFakeid.value)
        ) {
            selectedFakeid.value = ALL_ACCOUNTS_VALUE;
        }
    } catch (err: any) {
        console.error('[CrawledArticles] load accounts failed:', err?.message);
    } finally {
        accountsLoading.value = false;
    }
}

async function loadArticles() {
    loading.value = true;
    try {
        const offset = (page.value - 1) * pageSize;
        const res = await fetchServerArticles(selectedQueryFakeid.value, pageSize, offset, {
            hasHtml: selectedHtmlFilter.value,
            hasAnalysis: selectedAnalysisFilter.value,
        });
        articles.value = res.articles;
        total.value = res.total;
        selectedArticles.value = selectedArticles.value.filter(selected =>
            res.articles.some(article => article.link === selected.link)
        );
    } catch (err: any) {
        console.error('[CrawledArticles] load articles failed:', err?.message);
    } finally {
        loading.value = false;
    }
}

function formatTime(ts: number): string {
    if (!ts) return '-';
    return new Date(ts * 1000).toLocaleString('zh-CN');
}

async function previewArticle(row: ServerArticleRow) {
    previewTitle.value = row.title;
    previewHtml.value = '';
    previewOpen.value = true;
    previewLoading.value = true;
    try {
        const res = await fetchServerArticleHtml(row.link);
        previewTitle.value = res.title || row.title;
        const cgiData = await parseCgiDataNew(res.html);
        previewHtml.value = cgiData
            ? await renderHTMLFromCgiDataNew(cgiData, false)
            : normalizeRawWechatHtmlForPreview(res.html);
    } catch {
        previewHtml.value = '<p style="color:red;padding:20px;">HTML 内容未找到</p>';
    } finally {
        previewLoading.value = false;
    }
}

function normalizeRawWechatHtmlForPreview(html: string) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    doc.querySelector('#js_content')?.removeAttribute('style');
    doc.querySelectorAll('script').forEach(script => script.remove());
    return doc.documentElement.outerHTML;
}

async function viewAnalysis(row: ServerArticleRow) {
    analysisTitle.value = row.title;
    analysisUrl.value = row.link;
    analysisResults.value = [];
    analysisOpen.value = true;
    analysisLoading.value = true;
    try {
        analysisResults.value = await fetchAiAnalysisResult(row.link);
    } catch {
        analysisResults.value = [];
    } finally {
        analysisLoading.value = false;
    }
}

async function runAnalysis(force = false) {
    if (!analysisUrl.value) return;
    analysisTriggering.value = true;
    try {
        const results = await triggerAiAnalysis(analysisUrl.value, force);
        analysisResults.value = results;
        // Update the row's has_analysis flag in the table
        articles.value = articles.value.map(a => (a.link === analysisUrl.value ? { ...a, has_analysis: 1 } : a));
    } catch (err: any) {
        toast.error('分析失败', err?.data?.statusMessage || err?.message || 'AI 分析时出错');
    } finally {
        analysisTriggering.value = false;
    }
}

function buildDeleteConfirmDescription() {
    return '这会同时删除文章记录、HTML 正文缓存和 AI 分析结果。';
}

function buildDeleteConfirmTitle(count: number, title?: string) {
    const target = count === 1 && title ? `《${title}》` : `已选中的 ${count} 篇文章`;
    return `确定删除${target}吗？`;
}

async function reloadAfterDelete() {
    selectedArticles.value = [];
    await loadAccounts();
    await loadArticles();

    if (page.value > 1 && articles.value.length === 0) {
        page.value -= 1;
    }
}

async function deleteArticle(row: ServerArticleRow) {
    if (bulkDeleting.value || deletingLinks.value.includes(row.link)) return;

    modal.open(ConfirmModal, {
        title: buildDeleteConfirmTitle(1, row.title),
        description: buildDeleteConfirmDescription(),
        confirmLabel: '删除',
        async onConfirm() {
            deletingLinks.value = [...deletingLinks.value, row.link];

            try {
                await deleteServerArticle(row.link);
                toast.success('删除成功', `已删除《${row.title}》`);
                await reloadAfterDelete();
            } catch (err: any) {
                console.error('[CrawledArticles] delete article failed:', err?.message);
                toast.error('删除失败', err?.data?.statusMessage || err?.message || '删除文章时出错');
            } finally {
                deletingLinks.value = deletingLinks.value.filter(link => link !== row.link);
            }
        },
    });
}

async function deleteSelectedArticles() {
    if (selectedArticles.value.length === 0) {
        toast.info('提示', '请先勾选要删除的文章');
        return;
    }

    const selectedLinks = selectedArticleLinks.value;

    modal.open(ConfirmModal, {
        title: buildDeleteConfirmTitle(selectedArticles.value.length),
        description: buildDeleteConfirmDescription(),
        confirmLabel: '删除所选',
        async onConfirm() {
            bulkDeleting.value = true;

            try {
                const response = await deleteServerArticles(selectedLinks);
                toast.success('删除成功', `已删除 ${response.deleted_count} 篇文章`);
                await reloadAfterDelete();
            } catch (err: any) {
                console.error('[CrawledArticles] batch delete failed:', err?.message);
                toast.error('删除失败', err?.data?.statusMessage || err?.message || '批量删除文章时出错');
            } finally {
                bulkDeleting.value = false;
            }
        },
    });
}

function isArticleHtmlDownloading(link: string) {
    return htmlDownloadingLinks.value.includes(link);
}

function markArticleHtmlDownloaded(link: string) {
    articles.value = articles.value.map(article => (article.link === link ? { ...article, has_html: 1 } : article));
    selectedArticles.value = selectedArticles.value.map(article =>
        article.link === link ? { ...article, has_html: 1 } : article
    );
}

function isArticleAnalyzing(link: string) {
    return batchAnalysisRunningLinks.value.includes(link);
}

function markArticleAnalyzed(link: string) {
    articles.value = articles.value.map(article => (article.link === link ? { ...article, has_analysis: 1 } : article));
    selectedArticles.value = selectedArticles.value.map(article =>
        article.link === link ? { ...article, has_analysis: 1 } : article
    );
}

function resetBatchAnalysisProgress(total: number, skipped: number) {
    batchAnalysisVisible.value = true;
    batchAnalysisRunning.value = true;
    batchAnalysisTotal.value = total;
    batchAnalysisCompleted.value = 0;
    batchAnalysisFailed.value = 0;
    batchAnalysisActive.value = 0;
    batchAnalysisSkipped.value = skipped;
    batchAnalysisRunningLinks.value = [];
}

async function runBatchAnalysisWorker(queue: ServerArticleRow[]) {
    while (queue.length > 0) {
        const article = queue.shift();
        if (!article) return;

        batchAnalysisActive.value += 1;
        batchAnalysisRunningLinks.value = [...batchAnalysisRunningLinks.value, article.link];

        try {
            await triggerAiAnalysis(article.link);
            batchAnalysisCompleted.value += 1;
            markArticleAnalyzed(article.link);
        } catch (err: any) {
            batchAnalysisFailed.value += 1;
            console.error('[CrawledArticles] batch analysis failed:', article.link, err?.message);
        } finally {
            batchAnalysisActive.value = Math.max(0, batchAnalysisActive.value - 1);
            batchAnalysisRunningLinks.value = batchAnalysisRunningLinks.value.filter(link => link !== article.link);
        }
    }
}

async function analyzeSelectedArticles() {
    if (batchAnalysisRunning.value) {
        toast.info('提示', '已有批量分析任务正在运行');
        return;
    }

    if (selectedArticles.value.length === 0) {
        toast.info('提示', '请先勾选要分析的文章');
        return;
    }

    const skipped = selectedArticles.value.filter(article => !article.has_html).length;
    const targets = selectedAnalyzableArticles.value.map(article => ({ ...article }));

    if (skipped > 0) {
        toast.warning('已跳过未缓存正文', `有 ${skipped} 篇文章尚未下载正文 HTML，不会进入分析队列`);
    }

    if (targets.length === 0) {
        toast.warning('无法分析', '选中文章都还没有正文 HTML，请先下载正文 HTML');
        return;
    }

    resetBatchAnalysisProgress(targets.length, skipped);

    const queue = [...targets];
    const workerCount = Math.min(BATCH_ANALYSIS_CONCURRENCY, queue.length);

    try {
        await Promise.all(Array.from({ length: workerCount }, () => runBatchAnalysisWorker(queue)));

        if (batchAnalysisFailed.value > 0) {
            toast.warning(
                '批量分析完成',
                `成功 ${batchAnalysisCompleted.value} 篇，失败 ${batchAnalysisFailed.value} 篇`
            );
        } else {
            toast.success('批量分析完成', `已分析 ${batchAnalysisCompleted.value} 篇文章`);
        }

        await loadAccounts();
        await loadArticles();
    } finally {
        batchAnalysisRunning.value = false;
        batchAnalysisActive.value = 0;
        batchAnalysisRunningLinks.value = [];
    }
}

async function downloadMissingHtml(targetArticles: ServerArticleRow[]) {
    if (htmlDownloading.value) {
        toast.info('提示', '已有正文 HTML 下载任务正在运行');
        return;
    }

    const missingArticles = getArticlesMissingHtml(targetArticles);
    if (missingArticles.length === 0) {
        toast.info('无需下载', '选中文章都已经有正文 HTML 缓存');
        return;
    }

    const downloader = new CrawledHtmlDownloader(missingArticles);
    htmlDownloading.value = true;
    htmlDownloadingLinks.value = missingArticles.map(article => article.link);

    downloader.on('download:begin', () => {
        htmlDownloadCompleted.value = 0;
        htmlDownloadTotal.value = missingArticles.length;
    });
    downloader.on('download:progress', (url: string, success: boolean, status: DownloaderStatus) => {
        htmlDownloadCompleted.value = status.completed.length;
        htmlDownloadTotal.value = missingArticles.length;

        if (success) {
            markArticleHtmlDownloaded(url);
        }
    });
    downloader.on('download:deleted', (url: string) => {
        console.warn(`[CrawledArticles] article deleted while downloading html: ${url}`);
    });
    downloader.on('download:exception', (url: string, message: string) => {
        console.warn(`[CrawledArticles] article html download exception: ${url}`, message);
    });
    downloader.on('download:finish', async (seconds: number, status: DownloaderStatus) => {
        toast.success(
            '正文 HTML 下载完成',
            `耗时 ${formatElapsedTime(seconds)}，成功:${status.completed.length}，失败:${status.failed.length}，已删除:${status.deleted.length}`
        );
    });

    try {
        await downloader.startDownload();
        await loadAccounts();
        await loadArticles();
    } catch (err: any) {
        console.error('[CrawledArticles] download html failed:', err?.message);
        toast.error('正文 HTML 下载失败', err?.data?.statusMessage || err?.message || '下载正文 HTML 时出错');
    } finally {
        htmlDownloading.value = false;
        htmlDownloadingLinks.value = [];
        htmlDownloadCompleted.value = 0;
        htmlDownloadTotal.value = 0;
        downloader.removeAllListeners();
    }
}

async function downloadSelectedMissingHtml() {
    if (selectedArticles.value.length === 0) {
        toast.info('提示', '请先勾选要下载正文 HTML 的文章');
        return;
    }

    await downloadMissingHtml(selectedArticles.value);
}

async function exportSelectedMarkdown(mode: CrawledMarkdownExportMode) {
    if (selectedArticles.value.length === 0) {
        toast.info('提示', '请先勾选要导出的文章');
        return;
    }

    if (selectedContentNotDownloadedCount.value > 0) {
        toast.warning(
            '提示',
            `有 ${selectedContentNotDownloadedCount.value} 篇文章尚未下载正文 HTML，请先下载正文 HTML 后再导出`
        );
        return;
    }

    const exporter = new CrawledMarkdownExporter(selectedArticleLinks.value);
    exporter.on('export:begin', () => {
        markdownExportPhase.value = '准备导出';
        markdownExportCompleted.value = 0;
        markdownExportTotal.value = 0;
    });
    exporter.on('export:total', (total: number) => {
        markdownExportPhase.value = '写入中';
        markdownExportCompleted.value = 0;
        markdownExportTotal.value = total;
    });
    exporter.on('export:download', (total: number) => {
        if (mode === 'local' && total > 0) {
            markdownExportPhase.value = '图片下载中';
            markdownExportCompleted.value = 0;
            markdownExportTotal.value = total;
        }
    });
    exporter.on(
        'export:download:progress',
        (_url: string, _success: boolean, status: { completed: string[]; total: number }) => {
            if (mode === 'local') {
                markdownExportCompleted.value = status.completed.length;
                markdownExportTotal.value = status.total;
            }
        }
    );
    exporter.on('export:progress', (completed: number) => {
        markdownExportPhase.value = '写入中';
        markdownExportCompleted.value = completed;
        markdownExportTotal.value = selectedArticles.value.length;
    });

    markdownExporting.value = true;
    try {
        const exported = await exporter.startExport(mode);
        if (exported) {
            toast.success('Markdown 导出完成', mode === 'local' ? '已导出 Markdown 和本地图片资源' : '已导出 Markdown');
        }
    } catch (err: any) {
        console.error('[CrawledArticles] export markdown failed:', err?.message);
        toast.error('导出失败', err?.data?.statusMessage || err?.message || '导出 Markdown 时出错');
    } finally {
        markdownExporting.value = false;
    }
}

async function exportSelectedHtml() {
    if (selectedArticles.value.length === 0) {
        toast.info('提示', '请先勾选要导出的文章');
        return;
    }

    if (selectedContentNotDownloadedCount.value > 0) {
        toast.warning(
            '提示',
            `有 ${selectedContentNotDownloadedCount.value} 篇文章尚未下载正文 HTML，请先下载正文 HTML 后再导出`
        );
        return;
    }

    const exporter = new CrawledHtmlExporter(selectedArticleLinks.value);
    exporter.on('export:begin', () => {
        markdownExportPhase.value = '准备导出';
        markdownExportCompleted.value = 0;
        markdownExportTotal.value = 0;
    });
    exporter.on('export:total', (total: number) => {
        markdownExportPhase.value = '写入中';
        markdownExportCompleted.value = 0;
        markdownExportTotal.value = total;
    });
    exporter.on('export:progress', (completed: number) => {
        markdownExportPhase.value = '写入中';
        markdownExportCompleted.value = completed;
        markdownExportTotal.value = selectedArticles.value.length;
    });

    markdownExporting.value = true;
    try {
        const exported = await exporter.startExport();
        if (exported) {
            toast.success('HTML 导出完成', '已从 SQLite 正文缓存导出 HTML 文件');
        }
    } catch (err: any) {
        console.error('[CrawledArticles] export html failed:', err?.message);
        toast.error('导出失败', err?.data?.statusMessage || err?.message || '导出 HTML 时出错');
    } finally {
        markdownExporting.value = false;
    }
}

async function exportSelectedPdf() {
    if (selectedArticles.value.length === 0) {
        toast.info('提示', '请先勾选要导出的文章');
        return;
    }

    if (selectedContentNotDownloadedCount.value > 0) {
        toast.warning(
            '提示',
            `有 ${selectedContentNotDownloadedCount.value} 篇文章尚未下载正文 HTML，请先下载正文 HTML 后再导出`
        );
        return;
    }

    const exporter = new CrawledPdfExporter(selectedArticleLinks.value);
    exporter.on('export:begin', () => {
        markdownExportPhase.value = '准备导出';
        markdownExportCompleted.value = 0;
        markdownExportTotal.value = 0;
    });
    exporter.on('export:total', (total: number) => {
        markdownExportPhase.value = '渲染中';
        markdownExportCompleted.value = 0;
        markdownExportTotal.value = total;
    });
    exporter.on('export:progress', (completed: number) => {
        markdownExportPhase.value = '渲染中';
        markdownExportCompleted.value = completed;
        markdownExportTotal.value = selectedArticles.value.length;
    });

    markdownExporting.value = true;
    try {
        const exported = await exporter.startExport();
        if (exported) {
            toast.success('PDF 导出已打开', '请在浏览器打印窗口中选择“另存为 PDF”');
        }
    } catch (err: any) {
        console.error('[CrawledArticles] export pdf failed:', err?.message);
        toast.error('导出失败', err?.data?.statusMessage || err?.message || '导出 PDF 时出错');
    } finally {
        markdownExporting.value = false;
    }
}

const analysisLabels: Record<string, string> = {
    summary: '摘要',
    classification: '分类',
    style: '风格',
};

function resetArticleList() {
    selectedArticles.value = [];
    if (page.value === 1) {
        loadArticles();
        return;
    }

    page.value = 1;
}

watch([selectedFakeid, selectedHtmlStatus, selectedAnalysisStatus], resetArticleList);

watch(page, () => {
    selectedArticles.value = [];
    loadArticles();
});

onMounted(() => {
    loadAccounts();
    loadArticles();
});
</script>

<template>
    <div>
        <div class="flex min-h-0 flex-1 flex-col gap-3">
            <div class="flex flex-wrap items-center justify-between gap-1.5">
                <div class="flex flex-wrap items-center gap-1.5">
                    <USelect
                        v-model="selectedFakeid"
                        :items="accountOptions"
                        value-key="value"
                        label-key="label"
                        placeholder="全部公众号"
                        class="min-w-48"
                        size="md"
                        :loading="accountsLoading"
                    />
                    <USelect
                        v-model="selectedHtmlStatus"
                        :items="htmlStatusOptions"
                        value-key="value"
                        label-key="label"
                        class="min-w-36"
                        size="md"
                    />
                    <USelect
                        v-model="selectedAnalysisStatus"
                        :items="analysisStatusOptions"
                        value-key="value"
                        label-key="label"
                        class="min-w-36"
                        size="md"
                    />
                </div>

                <div class="flex flex-wrap items-center gap-1.5">
                    <ColumnVisibilityPopover v-model="columnVisibility" :columns="tableColumns" />
                    <UButton v-if="selectedMissingHtmlArticles.length > 0" color="primary" variant="soft" size="sm"
                        icon="i-lucide-download" :disabled="loading || markdownExporting || batchAnalysisRunning"
                        :loading="htmlDownloading"
                        @click="downloadSelectedMissingHtml">
                        {{ htmlDownloadLabel }}
                    </UButton>
                    <UButton
                        color="primary"
                        variant="soft"
                        size="sm"
                        icon="i-lucide-brain"
                        :disabled="
                            selectedArticles.length === 0 ||
                            loading ||
                            htmlDownloading ||
                            markdownExporting ||
                            bulkDeleting
                        "
                        :loading="batchAnalysisRunning"
                        @click="analyzeSelectedArticles"
                    >
                        {{
                            batchAnalysisRunning
                                ? `分析中 ${batchAnalysisSettledCount}/${batchAnalysisTotal}`
                                : `分析所选 (${selectedAnalyzableArticles.length})`
                        }}
                    </UButton>
                    <ButtonGroup :items="[
                        { label: 'HTML', event: 'export-html' },
                        { label: 'PDF', event: 'export-pdf' },
                        { label: 'Markdown', event: 'export-markdown' },
                        { label: 'Markdown + 图片资源', event: 'export-markdown-local' },
                    ]" @export-html="exportSelectedHtml" @export-pdf="exportSelectedPdf"
                        @export-markdown="exportSelectedMarkdown('remote')"
                        @export-markdown-local="exportSelectedMarkdown('local')">
                        <UButton color="neutral" variant="solid" size="sm" icon="i-lucide-download"
                            :disabled="selectedArticles.length === 0 || loading || htmlDownloading || batchAnalysisRunning"
                            :loading="markdownExporting" :label="markdownExportLabel"
                            trailing-icon="i-heroicons-chevron-down-20-solid" />
                    </ButtonGroup>
                    <UButton color="error" variant="soft" size="sm" icon="i-lucide-trash-2"
                        :disabled="selectedArticles.length === 0 || loading || htmlDownloading || batchAnalysisRunning"
                        :loading="bulkDeleting"
                        @click="deleteSelectedArticles">
                        删除所选
                    </UButton>
                    <UButton icon="i-lucide-refresh-cw" size="sm" color="neutral" variant="ghost" :loading="loading"
                        @click="loadArticles">
                        刷新
                    </UButton>
                </div>
            </div>

            <UAlert
                v-if="batchAnalysisVisible"
                icon="i-lucide-brain"
                color="primary"
                variant="subtle"
                title="批量分析任务"
                :description="batchAnalysisStatusText"
                :close="
                    batchAnalysisRunning
                        ? false
                        : {
                              color: 'neutral',
                              variant: 'ghost',
                              size: 'sm',
                              onClick: () => (batchAnalysisVisible = false),
                          }
                "
                :ui="{ root: 'border border-default bg-elevated/40', description: 'mt-1' }"
            >
                <template #description>
                    <div class="mt-2 space-y-2">
                        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                            <span>{{ batchAnalysisStatusText }}</span>
                            <span>总数 {{ batchAnalysisTotal }}</span>
                        </div>
                        <UProgress
                            :model-value="batchAnalysisSettledCount"
                            :max="batchAnalysisTotal || 1"
                            :color="batchAnalysisProgressColor"
                            size="sm"
                        />
                    </div>
                </template>
            </UAlert>

            <UCard variant="outline" :ui="crawledTableCardUi">
                <div class="min-h-0 flex-1 overflow-auto">
                    <UTable v-model="selectedArticles" by="link" :columns="visibleColumns" :rows="articles"
                        :loading="loading" :empty-state="{ icon: 'i-lucide:file-text', label: '暂无已同步文章目录' }" sticky>
                        <template #title-data="{ row }">
                            <div class="max-w-md">
                                <a
                                    :href="row.link"
                                    target="_blank"
                                    class="line-clamp-1 font-medium text-highlighted hover:underline"
                                    :title="row.title"
                                >
                                    {{ row.title }}
                                </a>
                                <p v-if="row.digest" class="mt-0.5 line-clamp-1 text-xs text-muted">{{ row.digest }}</p>
                            </div>
                        </template>

                        <template #create_time-data="{ row }">
                            <span class="text-sm text-muted">{{ formatTime(row.create_time) }}</span>
                        </template>

                        <template #has_html-data="{ row }">
                            <div class="flex items-center gap-2">
                                <UBadge :color="row.has_html ? 'success' : 'neutral'" variant="subtle" size="md">
                                    {{ row.has_html ? '已缓存' : '未缓存' }}
                                </UBadge>
                                <UButton v-if="!row.has_html" size="2xs" variant="ghost" icon="i-lucide-download"
                                    :loading="isArticleHtmlDownloading(row.link)"
                                    :disabled="htmlDownloading && !isArticleHtmlDownloading(row.link)"
                                    @click="downloadMissingHtml([row])">
                                    下载正文 HTML
                                </UButton>
                            </div>
                        </template>

                        <template #has_analysis-data="{ row }">
                            <UBadge :color="row.has_analysis ? 'primary' : 'neutral'" variant="subtle" size="md">
                                {{ row.has_analysis ? '已分析' : '未分析' }}
                            </UBadge>
                        </template>

                        <template #actions-data="{ row }">
                            <div class="flex items-center gap-1">
                                <UButton v-if="row.has_html" size="xs" variant="ghost" color="neutral"
                                    icon="i-lucide-eye" @click="previewArticle(row)">
                                    预览
                                </UButton>
                                <UButton v-if="row.has_html" size="xs" variant="ghost" color="primary" icon="i-lucide-brain"
                                    :loading="isArticleAnalyzing(row.link)"
                                    :disabled="batchAnalysisRunning && !isArticleAnalyzing(row.link)"
                                    @click="viewAnalysis(row)">
                                    {{ isArticleAnalyzing(row.link) ? '分析中' : '分析' }}
                                </UButton>
                                <UButton size="xs" variant="ghost" color="error" icon="i-lucide-trash-2"
                                    :loading="deletingLinks.includes(row.link)"
                                    :disabled="bulkDeleting || htmlDownloading || batchAnalysisRunning" @click="deleteArticle(row)">
                                    删除
                                </UButton>
                            </div>
                        </template>
                    </UTable>
                </div>

                <template v-if="totalPages > 1" #footer>
                    <div class="flex items-center justify-center gap-2">
                        <UButton size="xs" color="neutral" variant="ghost" :disabled="page <= 1" @click="page--">
                            上一页
                        </UButton>
                        <span class="text-sm text-muted">{{ page }} / {{ totalPages }}</span>
                        <UButton size="xs" color="neutral" variant="ghost" :disabled="page >= totalPages"
                            @click="page++">
                            下一页
                        </UButton>
                    </div>
                </template>
            </UCard>
        </div>

        <!-- HTML Preview Modal -->
        <USlideover v-model:open="previewOpen">
            <template #content>
                <UCard class="h-full flex flex-col">
                    <template #header>
                        <div class="flex items-center justify-between">
                            <h3 class="line-clamp-1 text-base font-semibold text-highlighted">{{ previewTitle }}</h3>
                            <UButton icon="i-lucide:x" size="xs" color="neutral" variant="ghost"
                                @click="previewOpen = false" />
                        </div>
                    </template>

                    <div v-if="previewLoading" class="flex items-center justify-center py-8">
                        <UIcon name="i-lucide:loader-2" class="animate-spin text-2xl text-muted" />
                    </div>
                    <HtmlRenderer v-else :html="previewHtml" v-model:show="previewOpen" />
                </UCard>
            </template>
        </USlideover>

        <!-- AI Analysis Modal -->
        <UModal v-model:open="analysisOpen" :ui="{ content: 'w-[calc(100vw-2rem)] max-w-5xl' }">
            <template #content>
                <UCard class="max-h-[calc(100dvh-4rem)] overflow-hidden" :ui="{ body: 'overflow-y-auto' }">
                    <template #header>
                        <div class="flex items-center justify-between">
                            <h3 class="line-clamp-1 text-base font-semibold text-highlighted">
                                AI 分析 - {{ analysisTitle }}
                            </h3>
                            <div class="flex items-center gap-2">
                                <UButton size="xs" color="success" :loading="analysisTriggering"
                                    :disabled="analysisLoading" @click="runAnalysis(analysisResults.length > 0)">
                                    {{ analysisResults.length > 0 ? '重新分析' : '开始分析' }}
                                </UButton>
                                <UButton icon="i-lucide:x" size="xs" color="neutral" variant="ghost"
                                    @click="analysisOpen = false" />
                            </div>
                        </div>
                    </template>

                    <div v-if="analysisLoading || analysisTriggering" class="py-8 text-center text-muted"
                        aria-live="polite">
                        <UIcon name="i-lucide:loader-2" class="mb-2 animate-spin text-2xl text-muted" />
                        <p>{{ analysisTriggering ? '正在分析，请稍候...' : '正在加载分析结果...' }}</p>
                    </div>

                    <div v-else-if="analysisResults.length === 0" class="py-8 text-center text-muted">
                        <UIcon name="i-lucide:brain" class="text-3xl mb-2" />
                        <p>暂无分析结果，点击上方「开始分析」触发 AI 分析</p>
                    </div>

                    <div v-else class="space-y-4">
                        <div v-for="item in analysisResults" :key="item.type"
                            class="space-y-3 rounded-lg border border-muted p-4">
                            <div class="flex items-center gap-2">
                                <UBadge color="primary" variant="subtle" size="md">{{
                                    analysisLabels[item.type] || item.type
                                    }}</UBadge>
                                <span v-if="item.model" class="text-sm text-muted">{{ item.model }}</span>
                            </div>

                            <div v-if="item.type === 'summary'" class="space-y-3">
                                <p class="text-base leading-7 text-toned">{{ (item.result as any).summary }}</p>
                                <div v-if="(item.result as any).keywords" class="flex flex-wrap gap-2">
                                    <UBadge v-for="kw in (item.result as any).keywords" :key="kw" variant="subtle"
                                        color="neutral" size="md">
                                        {{ kw }}
                                    </UBadge>
                                </div>
                            </div>

                            <div v-else-if="item.type === 'classification'" class="space-y-3">
                                <UBadge color="success" variant="solid" size="lg">
                                    {{ (item.result as any).category }}
                                </UBadge>
                                <p v-if="(item.result as any).topic" class="text-base leading-7 text-toned">
                                    {{ (item.result as any).topic }}
                                </p>
                                <div v-if="(item.result as any).tags" class="flex flex-wrap gap-2">
                                    <UBadge v-for="tag in (item.result as any).tags" :key="tag" variant="subtle"
                                        color="secondary" size="md">
                                        {{ tag }}
                                    </UBadge>
                                </div>
                            </div>

                            <div v-else-if="item.type === 'style'" class="space-y-2">
                                <div class="flex items-center gap-3 text-sm text-toned">
                                    <span>风格: <strong>{{ (item.result as any).style }}</strong></span>
                                    <span>可读性: <strong>{{ (item.result as any).readability }}</strong>/10</span>
                                    <span>质量: <strong>{{ (item.result as any).quality }}</strong>/10</span>
                                </div>
                                <p v-if="(item.result as any).analysis" class="text-sm text-toned">
                                    {{ (item.result as any).analysis }}
                                </p>
                            </div>

                            <div v-else>
                                <pre
                                    class="overflow-auto whitespace-pre-wrap rounded-lg bg-elevated p-3 text-xs text-toned">{{
                                        JSON.stringify(item.result, null, 2) }}</pre>
                            </div>
                        </div>
                    </div>
                </UCard>
            </template>
        </UModal>
    </div>
</template>
