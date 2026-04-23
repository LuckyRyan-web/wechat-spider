<script setup lang="ts">
import type { PreviewArticle } from '#components';
import { type ArticleDownloadRow, mapServerArticleRowToDownloadRow } from '#shared/utils/article-download-rows';
import { buildHtmlDownloadLabel, getArticlesMissingHtml } from '#shared/utils/crawled-article-download';
import { formatTimeStamp } from '#shared/utils/helpers';
import { validateHTMLContent } from '#shared/utils/html';
import { buildServerArticleRow } from '#shared/utils/server-articles';
import {
    fetchServerArticleAccounts,
    fetchServerArticleHtml,
    fetchServerArticles,
    type ServerArticleAccountRow,
    saveServerArticles,
} from '~/apis/server';
import ColumnVisibilityPopover from '~/components/table/ColumnVisibilityPopover.vue';
import toastFactory from '~/composables/toast';
import { isDev, websiteName } from '~/config';
import type { Preferences } from '~/types/preferences';
import { CrawledHtmlDownloader } from '~/utils/download/CrawledHtmlDownloader';
import { CrawledHtmlExporter } from '~/utils/download/CrawledHtmlExporter';
import { CrawledMarkdownExporter } from '~/utils/download/CrawledMarkdownExporter';
import { CrawledPdfExporter } from '~/utils/download/CrawledPdfExporter';
import type { DownloaderStatus, DownloadMetadata } from '~/utils/download/types';
import {
    type ColumnVisibilityState,
    createColumnVisibilityState,
    type DisplayColumn,
    getVisibleTableColumns,
} from '~/utils/table-columns';

useHead({
    title: `文章下载 | ${websiteName}`,
});

// 当前页面的数据模型。数据来源是服务端 SQLite。
type Article = ArticleDownloadRow;

const globalRowData = ref<Article[]>([]);
const toast = toastFactory();

const tableColumns: DisplayColumn[] = [
    { key: 'select', label: '选择', required: true },
    { key: 'title', label: '标题' },
    { key: 'cover', label: '封面', visible: false },
    { key: 'digest', label: '摘要', visible: false },
    { key: 'update_time', label: '发布时间' },
    { key: 'author_name', label: '作者' },
    { key: 'readNum', label: '阅读' },
    { key: 'oldLikeNum', label: '点赞' },
    { key: 'shareNum', label: '分享', visible: false },
    { key: 'likeNum', label: '喜欢', visible: false },
    { key: 'commentNum', label: '留言', visible: false },
    { key: 'contentDownload', label: '正文缓存' },
    { key: 'commentDownload', label: '留言缓存', visible: false },
    { key: 'is_deleted', label: '删除状态', visible: false },
    { key: '_status', label: '文章状态', visible: false },
    { key: 'appmsg_album_infos', label: '所属合集', visible: false },
    { key: 'link', label: '链接', visible: false },
    { key: 'aid', label: 'ID', visible: false },
    { key: 'action', label: '操作', required: true },
];

const columnVisibility = useLocalStorage<ColumnVisibilityState>(
    'tableColumnVisibility-article',
    createColumnVisibilityState(tableColumns)
);
const visibleColumns = computed(() => getVisibleTableColumns(tableColumns, columnVisibility.value));

const preferences = usePreferences();
const hideDeleted = computed(() => (preferences.value as unknown as Preferences).hideDeleted);

const previewArticleRef = ref<typeof PreviewArticle | null>(null);

function preview(article: Article) {
    previewArticleRef.value!.open(article);
}

const loading = ref(false);
const accounts = ref<ServerArticleAccountRow[]>([]);
const accountsLoading = ref(false);

// 只能选择单个账号
const selectedAccount = ref<ServerArticleAccountRow | undefined>();

watch(selectedAccount, newVal => {
    if (newVal) {
        switchTableData(newVal.fakeid).catch(() => {});
    } else {
        globalRowData.value = [];
        selectedArticles.value = [];
    }
});

async function loadAccounts() {
    accountsLoading.value = true;
    try {
        const response = await fetchServerArticleAccounts();
        accounts.value = response.accounts;

        if (
            !selectedAccount.value ||
            !accounts.value.some(account => account.fakeid === selectedAccount.value?.fakeid)
        ) {
            selectedAccount.value = accounts.value[0];
        }

        if (!selectedAccount.value) {
            globalRowData.value = [];
            selectedArticles.value = [];
        }
    } finally {
        accountsLoading.value = false;
    }
}

async function fetchAllServerArticles(fakeid: string) {
    const rows = [];
    const pageSize = 200;
    let offset = 0;
    let total = 0;

    do {
        const response = await fetchServerArticles(fakeid, pageSize, offset);
        rows.push(...response.articles);
        total = response.total;
        offset += response.articles.length;
        if (response.articles.length === 0) {
            break;
        }
    } while (offset < total);

    return rows;
}

async function switchTableData(fakeid: string) {
    loading.value = true;
    try {
        const rows = await fetchAllServerArticles(fakeid);
        const articles = rows.map(row => mapServerArticleRowToDownloadRow(row));
        globalRowData.value = articles.filter(article => (hideDeleted.value ? !article.is_deleted : true));
        reconcileSelectedArticles();
    } finally {
        loading.value = false;
    }
}

function updateRow(article: Article) {
    const current = globalRowData.value.find(item => item.link === article.link);
    if (current) {
        Object.assign(current, article);
        reconcileSelectedArticles();
    }
}

async function persistArticleState(article: Article) {
    try {
        await saveServerArticles([buildServerArticleRow(article.fakeid, article, article)]);
    } catch (error) {
        console.error('同步文章状态到 SQLite 失败:', error);
    }
}

onMounted(() => {
    loadAccounts().catch(error => {
        console.error('加载 SQLite 公众号列表失败:', error);
    });
});

const selectedArticles = ref<Article[]>([]);
function reconcileSelectedArticles() {
    const selectedLinks = new Set(selectedArticles.value.map(article => article.link));
    selectedArticles.value = globalRowData.value.filter(article => selectedLinks.has(article.link));
}
const selectedArticleUrls = computed(() => {
    return selectedArticles.value.map(article => article.link);
});
const contentNotDownloadedCount = computed(() => {
    return selectedArticles.value.filter(article => !article.contentDownload).length;
});
const selectedAccountLabel = computed(() => selectedAccount.value?.nickname || '未选择公众号');
const currentPageCachedCount = computed(() => globalRowData.value.filter(article => article.contentDownload).length);
const currentPageMetadataCount = computed(
    () => globalRowData.value.filter(article => typeof article.readNum === 'number').length
);

const htmlDownloading = ref(false);
const htmlDownloadCompleted = ref(0);
const htmlDownloadTotal = ref(0);
let htmlDownloader: CrawledHtmlDownloader | null = null;

const htmlDownloadLabel = computed(() =>
    buildHtmlDownloadLabel(htmlDownloading.value, htmlDownloadCompleted.value, htmlDownloadTotal.value)
);

const {
    loading: legacyDownloadBtnLoading,
    completed_count: legacyDownloadCompletedCount,
    total_count: legacyDownloadTotalCount,
    download,
    stop: stopLegacyDownload,
} = useDownloader({
    onContent(url: string) {
        const article = globalRowData.value.find(article => article.link === url);
        if (article) {
            article.contentDownload = true;
            article._status = '正常';
            updateRow(article);
            article.is_deleted = false;
            void persistArticleState(article);
        } else {
            console.warn(`${url} not found in table data when update contentDownload`);
        }
    },
    onStatusChange(url: string, status: string) {
        const article = globalRowData.value.find(article => article.link === url);
        if (article) {
            article._status = status;
            updateRow(article);
            void persistArticleState(article);
        }
    },
    onDelete(url: string) {
        const article = globalRowData.value.find(article => article.link === url);
        if (article) {
            article.is_deleted = true;
            article._status = '已删除';
            updateRow(article);
            void persistArticleState(article);
        }
    },
    onMetadata(url: string, metadata: DownloadMetadata) {
        const article = globalRowData.value.find(article => article.link === url);
        if (article) {
            article.readNum = metadata.readNum;
            article.oldLikeNum = metadata.oldLikeNum;
            article.shareNum = metadata.shareNum;
            article.likeNum = metadata.likeNum;
            article.commentNum = metadata.commentNum;

            if ((preferences.value as unknown as Preferences).downloadConfig.metadataOverrideContent) {
                // 如果同步下载文章内容，则更新相关字段
                article.contentDownload = true;
                article._status = '正常';
                article.is_deleted = false;
            }

            updateRow(article);
            void persistArticleState(article);
        } else {
            console.warn(`${url} not found in table data when update metadata`);
        }
    },
    onComment(url: string) {
        const article = globalRowData.value.find(article => article.link === url);
        if (article) {
            article.commentDownload = true;
            updateRow(article);
            void persistArticleState(article);
        } else {
            console.warn(`${url} not found in table data when update commentDownload`);
        }
    },
});

async function downloadMissingHtml(targetArticles: Article[]) {
    if (htmlDownloading.value) {
        toast.info('提示', '已有 HTML 下载任务正在运行');
        return;
    }

    const missingArticles = getArticlesMissingHtml(targetArticles);
    if (missingArticles.length === 0) {
        toast.info('无需下载', '选中文章都已经有 HTML 正文缓存');
        return;
    }

    htmlDownloader = new CrawledHtmlDownloader(missingArticles);
    htmlDownloading.value = true;

    htmlDownloader.on('download:begin', () => {
        htmlDownloadCompleted.value = 0;
        htmlDownloadTotal.value = missingArticles.length;
    });
    htmlDownloader.on('download:progress', (url: string, success: boolean, status: DownloaderStatus) => {
        htmlDownloadCompleted.value = status.completed.length;
        htmlDownloadTotal.value = missingArticles.length;

        const article = globalRowData.value.find(item => item.link === url);
        if (!article) return;

        if (success) {
            article.contentDownload = true;
            article._status = '正常';
            article.is_deleted = false;
            updateRow(article);
            void persistArticleState(article);
        }
    });
    htmlDownloader.on('download:deleted', (url: string) => {
        const article = globalRowData.value.find(item => item.link === url);
        if (!article) return;
        article.is_deleted = true;
        article._status = '已删除';
        updateRow(article);
        void persistArticleState(article);
    });
    htmlDownloader.on('download:exception', (url: string, status: string) => {
        const article = globalRowData.value.find(item => item.link === url);
        if (!article) return;
        article._status = status;
        updateRow(article);
        void persistArticleState(article);
    });

    try {
        await htmlDownloader.startDownload();
        await loadAccounts();
    } catch (error: any) {
        console.error('下载文章 HTML 失败:', error);
        toast.error('正文 HTML 下载失败', error?.message || '下载正文 HTML 时出错');
    } finally {
        htmlDownloader.removeAllListeners();
        htmlDownloader = null;
        htmlDownloading.value = false;
        htmlDownloadCompleted.value = 0;
        htmlDownloadTotal.value = 0;
    }
}

async function downloadSelectedMetadata() {
    await download('metadata', selectedArticleUrls.value);
}

async function downloadSelectedComment() {
    await download('comment', selectedArticleUrls.value);
}

function stopAnyDownload() {
    htmlDownloader?.stop();
    stopLegacyDownload();
}

const {
    loading: legacyExportBtnLoading,
    phase: legacyExportPhase,
    completed_count: legacyExportCompletedCount,
    total_count: legacyExportTotalCount,
    exportFile: legacyExportFile,
} = useExporter();

const serverExporting = ref(false);
const serverExportPhase = ref('导出中');
const serverExportCompleted = ref(0);
const serverExportTotal = ref(0);

const exportBtnLoading = computed(() => legacyExportBtnLoading.value || serverExporting.value);
const exportPhase = computed(() => (serverExporting.value ? serverExportPhase.value : legacyExportPhase.value));
const exportCompletedCount = computed(() =>
    serverExporting.value ? serverExportCompleted.value : legacyExportCompletedCount.value
);
const exportTotalCount = computed(() =>
    serverExporting.value ? serverExportTotal.value : legacyExportTotalCount.value
);

async function exportSelectedLegacy(type: 'excel' | 'json' | 'text' | 'word') {
    const exportPreferences = (preferences.value as unknown as Preferences).exportConfig;
    const requiresContent =
        type === 'text' ||
        type === 'word' ||
        (type === 'excel' && exportPreferences.exportExcelIncludeContent) ||
        (type === 'json' && exportPreferences.exportJsonIncludeContent);

    if (requiresContent && contentNotDownloadedCount.value > 0) {
        toast.warning('提示', `有 ${contentNotDownloadedCount.value} 篇文章尚未抓取内容，请先抓取内容后再导出`);
        return;
    }

    await legacyExportFile(type, selectedArticleUrls.value, requiresContent ? contentNotDownloadedCount.value : 0);
}

async function exportSelectedHtml() {
    if (contentNotDownloadedCount.value > 0) {
        toast.warning('提示', `有 ${contentNotDownloadedCount.value} 篇文章尚未抓取内容，请先抓取内容后再导出`);
        return;
    }

    const exporter = new CrawledHtmlExporter(selectedArticleUrls.value);
    exporter.on('export:begin', () => {
        serverExportPhase.value = '准备导出';
        serverExportCompleted.value = 0;
        serverExportTotal.value = 0;
    });
    exporter.on('export:total', (total: number) => {
        serverExportPhase.value = '写入中';
        serverExportCompleted.value = 0;
        serverExportTotal.value = total;
    });
    exporter.on('export:progress', (completed: number) => {
        serverExportPhase.value = '写入中';
        serverExportCompleted.value = completed;
        serverExportTotal.value = selectedArticleUrls.value.length;
    });

    serverExporting.value = true;
    try {
        const exported = await exporter.startExport();
        if (exported) {
            toast.success('HTML 导出完成', '已从 SQLite 正文缓存导出 HTML 文件');
        }
    } catch (error: any) {
        toast.error('HTML 导出失败', error?.message || '导出 HTML 时出错');
    } finally {
        serverExporting.value = false;
    }
}

async function exportSelectedMarkdown() {
    if (contentNotDownloadedCount.value > 0) {
        toast.warning('提示', `有 ${contentNotDownloadedCount.value} 篇文章尚未抓取内容，请先抓取内容后再导出`);
        return;
    }

    const exporter = new CrawledMarkdownExporter(selectedArticleUrls.value);
    exporter.on('export:begin', () => {
        serverExportPhase.value = '准备导出';
        serverExportCompleted.value = 0;
        serverExportTotal.value = 0;
    });
    exporter.on('export:total', (total: number) => {
        serverExportPhase.value = '写入中';
        serverExportCompleted.value = 0;
        serverExportTotal.value = total;
    });
    exporter.on('export:progress', (completed: number) => {
        serverExportPhase.value = '写入中';
        serverExportCompleted.value = completed;
        serverExportTotal.value = selectedArticleUrls.value.length;
    });

    serverExporting.value = true;
    try {
        const exported = await exporter.startExport('remote');
        if (exported) {
            toast.success('Markdown 导出完成', '已从 SQLite 正文缓存导出 Markdown');
        }
    } catch (error: any) {
        toast.error('Markdown 导出失败', error?.message || '导出 Markdown 时出错');
    } finally {
        serverExporting.value = false;
    }
}

async function exportSelectedPdf() {
    if (contentNotDownloadedCount.value > 0) {
        toast.warning('提示', `有 ${contentNotDownloadedCount.value} 篇文章尚未抓取内容，请先抓取内容后再导出`);
        return;
    }

    const exporter = new CrawledPdfExporter(selectedArticleUrls.value);
    exporter.on('export:begin', () => {
        serverExportPhase.value = '准备导出';
        serverExportCompleted.value = 0;
        serverExportTotal.value = 0;
    });
    exporter.on('export:total', (total: number) => {
        serverExportPhase.value = '渲染中';
        serverExportCompleted.value = 0;
        serverExportTotal.value = total;
    });
    exporter.on('export:progress', (completed: number) => {
        serverExportPhase.value = '渲染中';
        serverExportCompleted.value = completed;
        serverExportTotal.value = selectedArticleUrls.value.length;
    });

    serverExporting.value = true;
    try {
        const exported = await exporter.startExport();
        if (exported) {
            toast.success('PDF 导出已打开', '请在浏览器打印窗口中选择“另存为 PDF”');
        }
    } catch (error: any) {
        toast.error('PDF 导出失败', error?.message || '导出 PDF 时出错');
    } finally {
        serverExporting.value = false;
    }
}

async function debug() {
    const cache = await fetchServerArticleHtml('https://mp.weixin.qq.com/s/0IEaqpJIBGykHFKqj-7xqw');
    console.log(cache);
    const result = validateHTMLContent(cache.html);
    console.log(result);
}

const copied = ref(false);
function copyWechatLink() {
    const link = `https://mp.weixin.qq.com/mp/profile_ext?action=home&__biz=${selectedAccount.value?.fakeid}&scene=124#wechat_redirect`;
    navigator.clipboard.writeText(link);

    copied.value = true;
    setTimeout(() => {
        copied.value = false;
    }, 1000);
}
</script>

<template>
    <div class="flex h-full min-h-0 flex-col">
        <Teleport defer to="#title">
            <h1>文章下载</h1>
        </Teleport>

        <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 py-4 sm:px-6 sm:py-6">
            <div class="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                <p class="max-w-3xl text-sm leading-6 text-muted">
                    选择公众号后查看本地目录文章，补齐正文 HTML、抓取元数据，并导出为多种格式。
                </p>

                <div class="flex flex-wrap gap-2 xl:justify-end">
                    <UBadge color="neutral" variant="subtle">当前公众号: {{ selectedAccountLabel }}</UBadge>
                    <UBadge color="neutral" variant="subtle">已选: {{ selectedArticles.length }} 篇</UBadge>
                    <UBadge color="primary" variant="soft">当前页: {{ globalRowData.length }} 篇</UBadge>
                </div>
            </div>

            <UDashboardToolbar
                :ui="{
                    root: 'min-h-0 flex-wrap items-start justify-between gap-3 overflow-visible rounded-lg border border-default bg-elevated/30 px-4 py-3',
                    left: 'min-w-0 flex-1 flex-wrap items-center gap-3',
                    right: 'flex-wrap items-center justify-end gap-2',
                }"
            >
                <template #left>
                    <USelectMenu
                        v-model="selectedAccount"
                        size="sm"
                        color="neutral"
                        variant="outline"
                        :search-input="{ placeholder: '筛选公众号...' }"
                        :items="accounts"
                        label-key="nickname"
                        placeholder="请选择公众号"
                        class="w-full sm:max-w-80"
                        :loading="accountsLoading"
                    >
                        <template #default>
                            <UAvatar
                                v-if="selectedAccount?.round_head_img"
                                :src="selectedAccount.round_head_img"
                                size="2xs"
                            />
                            <span v-if="selectedAccount" class="max-w-30 line-clamp-1">{{
                                selectedAccount.nickname
                            }}</span>
                            <span v-if="selectedAccount" class="shrink-0">({{ selectedAccount.article_count }}篇)</span>
                            <span v-else class="text-muted">请选择公众号</span>
                        </template>
                        <template #item="{ item: account }">
                            <UAvatar v-if="account.round_head_img" :src="account.round_head_img" size="sm" />
                            <div>
                                <p class="text-[16px] text-highlighted">{{ account.nickname }}</p>
                                <p class="text-sm text-muted">SQLite 文章数: {{ account.article_count }}</p>
                            </div>
                        </template>
                        <template #empty="{ searchTerm }">
                            <span v-if="searchTerm">未找到匹配「{{ searchTerm }}」的公众号</span>
                            <span v-else>暂无已同步文章目录，请先同步公众号消息或添加单篇文章</span>
                        </template>
                    </USelectMenu>

                    <UBadge color="neutral" variant="subtle">目录 {{ globalRowData.length }} 篇</UBadge>
                    <UBadge color="neutral" variant="subtle">已缓存 {{ currentPageCachedCount }} 篇</UBadge>
                </template>

                <template #right>
                    <UButton
                        v-if="htmlDownloading || legacyDownloadBtnLoading"
                        color="error"
                        variant="soft"
                        size="sm"
                        label="停止"
                        @click="stopAnyDownload"
                    />
                    <ButtonGroup
                        :items="[
                            { label: '文章内容', event: 'download-article-html' },
                            { label: '阅读量 (需要Credential)', event: 'download-article-metadata' },
                            { label: '留言内容 (需要Credential)', event: 'download-article-comment' },
                        ]"
                        @download-article-html="download('html', selectedArticleUrls)"
                        @download-article-metadata="downloadSelectedMetadata"
                        @download-article-comment="downloadSelectedComment"
                    >
                        <UButton
                            :loading="htmlDownloading || legacyDownloadBtnLoading"
                            :disabled="!selectedAccount"
                            color="primary"
                            variant="soft"
                            size="sm"
                            :label="
                                htmlDownloading
                                    ? htmlDownloadLabel
                                    : legacyDownloadBtnLoading
                                      ? `抓取中 ${legacyDownloadCompletedCount}/${legacyDownloadTotalCount}`
                                      : '抓取'
                            "
                            trailing-icon="i-heroicons-chevron-down-20-solid"
                        />
                    </ButtonGroup>

                    <ButtonGroup
                        :items="[
                            { label: 'Excel', event: 'export-article-excel' },
                            { label: 'JSON', event: 'export-article-json' },
                            { label: 'HTML', event: 'export-article-html' },
                            { label: 'Txt', event: 'export-article-text' },
                            { label: 'Markdown', event: 'export-article-markdown' },
                            { label: 'Word (内测中)', event: 'export-article-word' },
                            { label: 'PDF', event: 'export-article-pdf' },
                        ]"
                        @export-article-excel="exportSelectedLegacy('excel')"
                        @export-article-json="exportSelectedLegacy('json')"
                        @export-article-html="exportSelectedHtml"
                        @export-article-text="exportSelectedLegacy('text')"
                        @export-article-markdown="exportSelectedMarkdown"
                        @export-article-word="exportSelectedLegacy('word')"
                        @export-article-pdf="exportSelectedPdf"
                    >
                        <UButton
                            :loading="exportBtnLoading"
                            :disabled="!selectedAccount"
                            color="neutral"
                            variant="outline"
                            size="sm"
                            :label="
                                exportBtnLoading ? `${exportPhase} ${exportCompletedCount}/${exportTotalCount}` : '导出'
                            "
                            trailing-icon="i-heroicons-chevron-down-20-solid"
                        />
                    </ButtonGroup>

                    <UButton
                        :disabled="!selectedAccount"
                        :icon="copied ? 'i-lucide:check' : 'i-heroicons-link-16-solid'"
                        label="复制公众号链接"
                        :color="copied ? 'success' : 'neutral'"
                        variant="outline"
                        size="sm"
                        @click="copyWechatLink"
                    />
                    <UButton v-if="isDev" color="neutral" variant="ghost" size="sm" @click="debug">调试</UButton>
                </template>
            </UDashboardToolbar>

            <div class="grid gap-4 xl:grid-cols-3">
                <UCard variant="subtle" :ui="{ body: 'p-4' }">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">HTML Cached</p>
                    <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">
                        {{ currentPageCachedCount }}
                    </p>
                    <p class="mt-1 text-sm leading-6 text-muted">当前页已缓存正文 HTML 的文章数量。</p>
                </UCard>

                <UCard variant="subtle" :ui="{ body: 'p-4' }">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Metadata Ready</p>
                    <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">
                        {{ currentPageMetadataCount }}
                    </p>
                    <p class="mt-1 text-sm leading-6 text-muted">当前页已抓取阅读数据的文章数量。</p>
                </UCard>

                <UCard variant="subtle" :ui="{ body: 'p-4' }">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Missing Content</p>
                    <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">
                        {{ contentNotDownloadedCount }}
                    </p>
                    <p class="mt-1 text-sm leading-6 text-muted">当前选中但尚未抓取正文内容的文章数量。</p>
                </UCard>
            </div>

            <UCard
                variant="outline"
                class="flex min-h-0 flex-1 flex-col overflow-hidden"
                :ui="{
                    header: 'px-4 py-4 sm:px-5',
                    body: 'min-h-0 flex-1 overflow-hidden p-0',
                }"
            >
                <template #header>
                    <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Inventory</p>
                            <h2 class="mt-1 text-base font-semibold text-highlighted">文章目录</h2>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <UBadge color="neutral" variant="subtle">已选 {{ selectedArticles.length }} 篇</UBadge>
                            <ColumnVisibilityPopover v-model="columnVisibility" :columns="tableColumns" />
                        </div>
                    </div>
                </template>

                <div class="min-h-0 flex-1 overflow-auto px-4 pb-4 sm:px-5 sm:pb-5">
                    <UTable
                        v-model="selectedArticles"
                        by="link"
                        sticky
                        :loading="loading"
                        :columns="visibleColumns"
                        :rows="globalRowData"
                        :empty-state="{ icon: 'i-lucide:file-text', label: '暂无文章数据' }"
                    >
                        <template #title-data="{ row }">
                            <div class="min-w-[240px] max-w-[420px]">
                                <p class="line-clamp-1 font-medium text-highlighted" :title="row.title">
                                    {{ row.title }}
                                </p>
                                <p v-if="row.digest" class="mt-1 line-clamp-2 text-xs text-muted">{{ row.digest }}</p>
                            </div>
                        </template>

                        <template #cover-data="{ row }">
                            <img
                                v-if="row.cover"
                                :src="row.cover"
                                class="size-10 rounded-lg border border-default object-cover"
                                alt=""
                            />
                            <span v-else class="text-xs text-muted">-</span>
                        </template>

                        <template #digest-data="{ row }">
                            <p class="max-w-[320px] line-clamp-2 text-sm text-toned">{{ row.digest || '-' }}</p>
                        </template>

                        <template #update_time-data="{ row }">
                            <span class="font-mono text-xs text-muted">{{ formatTimeStamp(row.update_time) }}</span>
                        </template>

                        <template #author_name-data="{ row }">
                            <span class="text-sm text-toned">{{ row.author_name || '-' }}</span>
                        </template>

                        <template #readNum-data="{ row }">
                            <span class="font-mono text-sm text-toned">{{ row.readNum ?? '-' }}</span>
                        </template>

                        <template #oldLikeNum-data="{ row }">
                            <span class="font-mono text-sm text-toned">{{ row.oldLikeNum ?? '-' }}</span>
                        </template>

                        <template #shareNum-data="{ row }">
                            <span class="font-mono text-sm text-toned">{{ row.shareNum ?? '-' }}</span>
                        </template>

                        <template #likeNum-data="{ row }">
                            <span class="font-mono text-sm text-toned">{{ row.likeNum ?? '-' }}</span>
                        </template>

                        <template #commentNum-data="{ row }">
                            <span class="font-mono text-sm text-toned">{{ row.commentNum ?? '-' }}</span>
                        </template>

                        <template #contentDownload-data="{ row }">
                            <UBadge :color="row.contentDownload ? 'success' : 'neutral'" variant="subtle">
                                {{ row.contentDownload ? '已缓存' : '未缓存' }}
                            </UBadge>
                        </template>

                        <template #commentDownload-data="{ row }">
                            <UBadge :color="row.commentDownload ? 'info' : 'neutral'" variant="subtle">
                                {{ row.commentDownload ? '已缓存' : '未缓存' }}
                            </UBadge>
                        </template>

                        <template #is_deleted-data="{ row }">
                            <UBadge :color="row.is_deleted ? 'error' : 'success'" variant="subtle">
                                {{ row.is_deleted ? '已删除' : '正常' }}
                            </UBadge>
                        </template>

                        <template #_status-data="{ row }">
                            <span class="text-sm text-toned">{{ row._status || '-' }}</span>
                        </template>

                        <template #appmsg_album_infos-data="{ row }">
                            <p class="flex max-w-[220px] flex-wrap gap-1">
                                <UBadge
                                    v-for="album in row.appmsg_album_infos"
                                    :key="album.id"
                                    color="info"
                                    variant="soft"
                                    size="xs"
                                    :label="`#${album.title}`"
                                />
                            </p>
                        </template>

                        <template #link-data="{ row }">
                            <span class="max-w-[260px] truncate font-mono text-xs text-muted">{{ row.link }}</span>
                        </template>

                        <template #aid-data="{ row }">
                            <span class="font-mono text-xs text-muted">{{ row.aid }}</span>
                        </template>

                        <template #action-data="{ row }">
                            <div class="flex items-center justify-center gap-1">
                                <UTooltip text="访问原文" :content="{ side: 'top' }">
                                    <UButton
                                        icon="i-lucide:external-link"
                                        color="neutral"
                                        square
                                        variant="ghost"
                                        @click="window.open(row.link, '_blank')"
                                    />
                                </UTooltip>
                                <UTooltip text="预览" :content="{ side: 'top' }">
                                    <UButton
                                        :disabled="!row.contentDownload || row.downloading"
                                        icon="i-heroicons:fire-16-solid"
                                        :color="row.contentDownload ? 'primary' : 'error'"
                                        square
                                        variant="ghost"
                                        @click="preview(row)"
                                    />
                                </UTooltip>
                            </div>
                        </template>
                    </UTable>
                </div>
            </UCard>
        </div>

        <PreviewArticle ref="previewArticleRef" />
    </div>
</template>
