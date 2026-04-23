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
import HtmlRenderer from '~/components/preview/HtmlRenderer.vue';
import toastFactory from '~/composables/toast';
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
const toast = toastFactory();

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
const currentPageCachedCount = computed(() => articles.value.filter(article => article.has_html).length);
const currentPageAnalyzedCount = computed(() => articles.value.filter(article => article.has_analysis).length);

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

function buildDeleteConfirmMessage(count: number, title?: string) {
  const target = count === 1 && title ? `《${title}》` : `已选中的 ${count} 篇文章`;
  return `确定删除${target}吗？\n这会同时删除文章记录、HTML 正文缓存和 AI 分析结果。`;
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
  if (!confirm(buildDeleteConfirmMessage(1, row.title))) return;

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
}

async function deleteSelectedArticles() {
  if (selectedArticles.value.length === 0) {
    toast.info('提示', '请先勾选要删除的文章');
    return;
  }

  if (!confirm(buildDeleteConfirmMessage(selectedArticles.value.length))) return;

  bulkDeleting.value = true;

  try {
    const response = await deleteServerArticles(selectedArticleLinks.value);
    toast.success('删除成功', `已删除 ${response.deleted_count} 篇文章`);
    await reloadAfterDelete();
  } catch (err: any) {
    console.error('[CrawledArticles] batch delete failed:', err?.message);
    toast.error('删除失败', err?.data?.statusMessage || err?.message || '批量删除文章时出错');
  } finally {
    bulkDeleting.value = false;
  }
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
    <div class="flex flex-col gap-4">
      <section
        class="rounded-[28px] border border-slate-200/80 bg-white/90 p-5 shadow-[0_18px_45px_rgba(15,23,42,0.05)]"
      >
        <div class="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.3em] text-sky-700">Synced Library</p>
            <h2 class="mt-2 text-2xl font-semibold tracking-[-0.04em] text-slate-950">已同步文章目录与缓存状态</h2>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              从本地 SQLite 目录筛选文章，批量补齐正文 HTML、导出 Markdown / HTML / PDF，并查看 AI 分析结果。
            </p>
          </div>

          <div class="flex flex-wrap gap-2 xl:justify-end">
            <span class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-600">
              公众号: {{ selectedAccountLabel }}
            </span>
            <span class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-600">
              已选: {{ selectedArticles.length }} 篇
            </span>
            <span class="rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-sm font-medium text-sky-700">
              当前结果: {{ total }} 篇
            </span>
          </div>
        </div>

        <div class="mt-5 grid gap-3 md:grid-cols-3">
          <div class="rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Cached HTML</p>
            <p class="mt-3 text-3xl font-semibold tracking-[-0.05em] text-slate-950">{{ currentPageCachedCount }}</p>
            <p class="mt-2 text-sm text-slate-500">当前页已缓存正文 HTML 的文章数量</p>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Analyzed</p>
            <p class="mt-3 text-3xl font-semibold tracking-[-0.05em] text-slate-950">{{ currentPageAnalyzedCount }}</p>
            <p class="mt-2 text-sm text-slate-500">当前页已有 AI 分析结果的文章数量</p>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Missing HTML</p>
            <p class="mt-3 text-3xl font-semibold tracking-[-0.05em] text-slate-950">{{ selectedContentNotDownloadedCount }}</p>
            <p class="mt-2 text-sm text-slate-500">当前选中但尚未缓存正文 HTML 的文章数量</p>
          </div>
        </div>
      </section>

      <section
        class="rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_18px_45px_rgba(15,23,42,0.05)]"
      >
        <div class="border-b border-slate-200/80 px-5 py-4">
          <p class="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">Filters & Actions</p>
          <h3 class="mt-2 text-lg font-semibold text-slate-950">筛选与批量操作</h3>
        </div>

        <div class="space-y-4 px-5 py-4">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="flex flex-wrap items-center gap-3">
              <USelectMenu
                v-model="selectedFakeid"
                :items="accountOptions"
                value-key="value"
                label-key="label"
                :search-input="false"
                placeholder="全部公众号"
                class="w-56"
                size="sm"
                :loading="accountsLoading"
              />
              <USelectMenu
                v-model="selectedHtmlStatus"
                :items="htmlStatusOptions"
                value-key="value"
                label-key="label"
                :search-input="false"
                class="w-36"
                size="sm"
              />
              <USelectMenu
                v-model="selectedAnalysisStatus"
                :items="analysisStatusOptions"
                value-key="value"
                label-key="label"
                :search-input="false"
                class="w-32"
                size="sm"
              />
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <ColumnVisibilityPopover v-model="columnVisibility" :columns="tableColumns" />
              <UButton
                v-if="selectedMissingHtmlArticles.length > 0"
                color="blue"
                variant="soft"
                size="xs"
                icon="i-lucide:download"
                :disabled="loading || markdownExporting"
                :loading="htmlDownloading"
                @click="downloadSelectedMissingHtml"
              >
                {{ htmlDownloadLabel }}
              </UButton>
              <ButtonGroup
                :items="[
                  { label: 'HTML', event: 'export-html' },
                  { label: 'PDF', event: 'export-pdf' },
                  { label: 'Markdown', event: 'export-markdown' },
                  { label: 'Markdown + 图片资源', event: 'export-markdown-local' },
                ]"
                @export-html="exportSelectedHtml"
                @export-pdf="exportSelectedPdf"
                @export-markdown="exportSelectedMarkdown('remote')"
                @export-markdown-local="exportSelectedMarkdown('local')"
              >
                <UButton
                  color="white"
                  variant="solid"
                  size="xs"
                  icon="i-lucide:download"
                  :disabled="selectedArticles.length === 0 || loading || htmlDownloading"
                  :loading="markdownExporting"
                  :label="markdownExportLabel"
                  trailing-icon="i-heroicons-chevron-down-20-solid"
                />
              </ButtonGroup>
              <UButton
                color="rose"
                variant="soft"
                size="xs"
                icon="i-lucide:trash-2"
                :disabled="selectedArticles.length === 0 || loading || htmlDownloading"
                :loading="bulkDeleting"
                @click="deleteSelectedArticles"
              >
                删除所选
              </UButton>
              <UButton icon="i-lucide:refresh-cw" size="xs" variant="ghost" :loading="loading" @click="loadArticles">
                刷新
              </UButton>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-3 text-sm">
            <span class="text-slate-500">共 {{ total }} 篇已同步文章</span>
            <span v-if="selectedArticles.length > 0" class="font-medium text-rose-500">已选 {{ selectedArticles.length }} 篇</span>
          </div>
        </div>
      </section>

      <section
        class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_18px_45px_rgba(15,23,42,0.05)]"
      >
        <div class="border-b border-slate-200/80 px-5 py-4">
          <p class="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">Article Inventory</p>
          <h3 class="mt-2 text-lg font-semibold text-slate-950">同步文章列表</h3>
        </div>

        <div class="min-h-0 flex-1 overflow-auto p-4">
          <UTable
            v-model="selectedArticles"
            by="link"
            :columns="visibleColumns"
            :rows="articles"
            :loading="loading"
            :empty-state="{ icon: 'i-lucide:file-text', label: '暂无已同步文章目录' }"
          >
            <template #title-data="{ row }">
              <div class="max-w-md">
                <span class="line-clamp-1 font-medium" :title="row.title">{{ row.title }}</span>
                <p v-if="row.digest" class="mt-0.5 line-clamp-1 text-xs text-gray-400">{{ row.digest }}</p>
              </div>
            </template>

            <template #create_time-data="{ row }">
              <span class="text-sm text-gray-500">{{ formatTime(row.create_time) }}</span>
            </template>

            <template #has_html-data="{ row }">
              <div class="flex items-center gap-2">
                <UBadge :color="row.has_html ? 'green' : 'gray'" variant="subtle" size="xs">
                  {{ row.has_html ? '已缓存' : '未缓存' }}
                </UBadge>
                <UButton
                  v-if="!row.has_html"
                  size="2xs"
                  variant="ghost"
                  icon="i-lucide:download"
                  :loading="isArticleHtmlDownloading(row.link)"
                  :disabled="htmlDownloading && !isArticleHtmlDownloading(row.link)"
                  @click="downloadMissingHtml([row])"
                >
                  下载正文 HTML
                </UButton>
              </div>
            </template>

            <template #has_analysis-data="{ row }">
              <UBadge :color="row.has_analysis ? 'blue' : 'gray'" variant="subtle" size="xs">
                {{ row.has_analysis ? '已分析' : '未分析' }}
              </UBadge>
            </template>

            <template #actions-data="{ row }">
              <div class="flex items-center gap-1">
                <UButton
                  v-if="row.has_html"
                  size="xs"
                  variant="ghost"
                  icon="i-lucide:eye"
                  @click="previewArticle(row)"
                >
                  预览
                </UButton>
                <UButton
                  size="xs"
                  variant="ghost"
                  icon="i-lucide:brain"
                  @click="viewAnalysis(row)"
                >
                  分析
                </UButton>
                <UButton
                  size="xs"
                  variant="ghost"
                  icon="i-lucide:external-link"
                  :to="row.link"
                  target="_blank"
                >
                  原文
                </UButton>
                <UButton
                  size="xs"
                  variant="ghost"
                  color="rose"
                  icon="i-lucide:trash-2"
                  :loading="deletingLinks.includes(row.link)"
                  :disabled="bulkDeleting || htmlDownloading"
                  @click="deleteArticle(row)"
                >
                  删除
                </UButton>
              </div>
            </template>
          </UTable>
        </div>

        <div v-if="totalPages > 1" class="flex items-center justify-center gap-2 border-t border-slate-200/80 px-4 py-4">
          <UButton size="xs" variant="ghost" :disabled="page <= 1" @click="page--">
            上一页
          </UButton>
          <span class="text-sm text-gray-500">{{ page }} / {{ totalPages }}</span>
          <UButton size="xs" variant="ghost" :disabled="page >= totalPages" @click="page++">
            下一页
          </UButton>
        </div>
      </section>
    </div>

    <!-- HTML Preview Modal -->
    <USlideover v-model:open="previewOpen">
      <template #content>
        <UCard class="h-full flex flex-col">
          <template #header>
            <div class="flex items-center justify-between">
              <h3 class="text-base font-semibold line-clamp-1">{{ previewTitle }}</h3>
              <UButton icon="i-lucide:x" size="xs" variant="ghost" @click="previewOpen = false" />
            </div>
          </template>

          <div v-if="previewLoading" class="flex items-center justify-center py-8">
            <UIcon name="i-lucide:loader-2" class="animate-spin text-2xl text-gray-400" />
          </div>
          <HtmlRenderer v-else :html="previewHtml" v-model:show="previewOpen" />
        </UCard>
      </template>
    </USlideover>

    <!-- AI Analysis Modal -->
    <UModal v-model:open="analysisOpen">
      <template #content>
        <UCard>
          <template #header>
            <div class="flex items-center justify-between">
              <h3 class="text-base font-semibold line-clamp-1">AI 分析 - {{ analysisTitle }}</h3>
              <div class="flex items-center gap-2">
                <UButton
                  size="xs"
                  color="green"
                  :loading="analysisTriggering"
                  :disabled="analysisLoading"
                  @click="runAnalysis(false)"
                >
                  {{ analysisResults.length > 0 ? '重新分析' : '开始分析' }}
                </UButton>
                <UButton icon="i-lucide:x" size="xs" variant="ghost" @click="analysisOpen = false" />
              </div>
            </div>
          </template>

          <div v-if="analysisLoading" class="flex items-center justify-center py-8">
            <UIcon name="i-lucide:loader-2" class="animate-spin text-2xl text-gray-400" />
          </div>

          <div v-else-if="analysisResults.length === 0" class="text-center py-8 text-gray-400">
            <UIcon name="i-lucide:brain" class="text-3xl mb-2" />
            <p>暂无分析结果，点击上方「开始分析」触发 AI 分析</p>
          </div>

          <div v-else class="space-y-4">
            <div v-for="item in analysisResults" :key="item.type" class="border rounded-lg p-3 space-y-2">
              <div class="flex items-center gap-2">
                <UBadge color="blue" variant="subtle">{{ analysisLabels[item.type] || item.type }}</UBadge>
                <span v-if="item.model" class="text-xs text-gray-400">{{ item.model }}</span>
              </div>

            <div v-if="item.type === 'summary'" class="space-y-2">
              <p class="text-sm">{{ (item.result as any).summary }}</p>
              <div v-if="(item.result as any).keywords" class="flex flex-wrap gap-1">
                <UBadge v-for="kw in (item.result as any).keywords" :key="kw" variant="subtle" color="gray" size="xs">
                  {{ kw }}
                </UBadge>
              </div>
            </div>

            <div v-else-if="item.type === 'classification'" class="space-y-2">
              <UBadge color="green" variant="solid">{{ (item.result as any).category }}</UBadge>
              <p v-if="(item.result as any).topic" class="text-sm text-gray-600 dark:text-gray-400">
                {{ (item.result as any).topic }}
              </p>
              <div v-if="(item.result as any).tags" class="flex flex-wrap gap-1">
                <UBadge v-for="tag in (item.result as any).tags" :key="tag" variant="subtle" color="purple" size="xs">
                  {{ tag }}
                </UBadge>
              </div>
            </div>

            <div v-else-if="item.type === 'style'" class="space-y-2">
              <div class="flex items-center gap-3 text-sm">
                <span>风格: <strong>{{ (item.result as any).style }}</strong></span>
                <span>可读性: <strong>{{ (item.result as any).readability }}</strong>/10</span>
                <span>质量: <strong>{{ (item.result as any).quality }}</strong>/10</span>
              </div>
              <p v-if="(item.result as any).analysis" class="text-sm text-gray-600 dark:text-gray-400">
                {{ (item.result as any).analysis }}
              </p>
            </div>

            <div v-else>
              <pre class="text-xs overflow-auto whitespace-pre-wrap">{{ JSON.stringify(item.result, null, 2) }}</pre>
            </div>
          </div>
          </div>
        </UCard>
      </template>
    </UModal>
  </div>
</template>
