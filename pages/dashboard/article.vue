<script setup lang="ts">
import type {
  ColDef,
  FilterChangedEvent,
  GetRowIdParams,
  GridApi,
  GridOptions,
  GridReadyEvent,
  ICellRendererParams,
  SelectionChangedEvent,
  ValueFormatterParams,
  ValueGetterParams,
} from 'ag-grid-community';
import { AgGridVue } from 'ag-grid-vue3';
import { defu } from 'defu';
import type { PreviewArticle } from '#components';
import { type ArticleDownloadRow, mapServerArticleRowToDownloadRow } from '#shared/utils/article-download-rows';
import { buildHtmlDownloadLabel, getArticlesMissingHtml } from '#shared/utils/crawled-article-download';
import { durationToSeconds, formatItemShowType, formatTimeStamp } from '#shared/utils/helpers';
import { validateHTMLContent } from '#shared/utils/html';
import { buildServerArticleRow } from '#shared/utils/server-articles';
import {
  fetchServerArticleAccounts,
  fetchServerArticleHtml,
  fetchServerArticles,
  type ServerArticleAccountRow,
  saveServerArticles,
} from '~/apis/server';
import GridAlbum from '~/components/grid/Album.vue';
import GridArticleActions from '~/components/grid/ArticleActions.vue';
import GridCoverTooltip from '~/components/grid/CoverTooltip.vue';
import GridStatusBar from '~/components/grid/StatusBar.vue';
import toastFactory from '~/composables/toast';
import { isDev, websiteName } from '~/config';
import { sharedGridOptions } from '~/config/shared-grid-options';
import type { Preferences } from '~/types/preferences';
import { CrawledHtmlDownloader } from '~/utils/download/CrawledHtmlDownloader';
import { CrawledHtmlExporter } from '~/utils/download/CrawledHtmlExporter';
import { CrawledMarkdownExporter } from '~/utils/download/CrawledMarkdownExporter';
import { CrawledPdfExporter } from '~/utils/download/CrawledPdfExporter';
import type { DownloaderStatus, DownloadMetadata } from '~/utils/download/types';
import { createBooleanColumnFilterParams, createDateColumnFilterParams } from '~/utils/grid';

useHead({
  title: `文章下载 | ${websiteName}`,
});

// 当前页面的数据模型。数据来源是服务端 SQLite。
type Article = ArticleDownloadRow;

let globalRowData: Article[] = [];
const toast = toastFactory();

const columnDefs = ref<ColDef[]>([
  {
    headerName: 'ID',
    field: 'aid',
    cellDataType: 'text',
    filter: 'agTextColumnFilter',
    minWidth: 150,
    initialHide: true,
    cellClass: 'flex justify-center items-center font-mono',
  },
  {
    headerName: '链接',
    field: 'link',
    cellDataType: 'text',
    filter: 'agTextColumnFilter',
    minWidth: 150,
    initialHide: true,
    cellClass: 'font-mono',
  },
  {
    headerName: '标题',
    field: 'title',
    cellDataType: 'text',
    filter: 'agTextColumnFilter',
    tooltipField: 'title',
    minWidth: 200,
  },
  {
    headerName: '封面',
    field: 'cover',
    sortable: false,
    filter: false,
    cellRenderer: (params: ICellRendererParams) => {
      return `<img alt="" src="${params.value}" style="height: 40px; width: 40px; object-fit: cover;" />`;
    },
    tooltipField: 'cover',
    tooltipComponent: GridCoverTooltip,
    minWidth: 80,
    hide: true,
    cellClass: 'flex justify-center items-center',
  },
  {
    headerName: '摘要',
    field: 'digest',
    cellDataType: 'text',
    filter: 'agTextColumnFilter',
    tooltipField: 'digest',
    minWidth: 200,
    initialHide: true,
  },
  {
    headerName: '创建时间',
    field: 'create_time',
    valueFormatter: p => formatTimeStamp(p.value),
    filter: 'agDateColumnFilter',
    filterParams: createDateColumnFilterParams(),
    filterValueGetter: (params: ValueGetterParams) => {
      return new Date(params.getValue('create_time') * 1000);
    },
    minWidth: 180,
    initialHide: true,
    cellClass: 'flex justify-center items-center font-mono',
  },
  {
    headerName: '发布时间',
    field: 'update_time',
    valueFormatter: p => formatTimeStamp(p.value),
    filter: 'agDateColumnFilter',
    filterParams: createDateColumnFilterParams(),
    filterValueGetter: (params: ValueGetterParams) => {
      return new Date(params.getValue('update_time') * 1000);
    },
    minWidth: 180,
    cellClass: 'flex justify-center items-center font-mono',
  },
  {
    headerName: '是否已删除',
    field: 'is_deleted',
    cellDataType: 'boolean',
    filter: 'agSetColumnFilter',
    filterParams: createBooleanColumnFilterParams('已删除', '未删除'),
    minWidth: 150,
    initialHide: true,
    cellClass: 'flex justify-center items-center',
  },
  {
    headerName: '文章状态',
    field: '_status',
    valueFormatter: p => p.value,
    filter: 'agSetColumnFilter',
    filterParams: {
      valueFormatter: (p: ValueFormatterParams) => p.value,
    },
    minWidth: 150,
    initialHide: true,
    cellClass: 'flex justify-center items-center',
  },
  {
    headerName: '内容已下载',
    field: 'contentDownload',
    cellDataType: 'boolean',
    filter: 'agSetColumnFilter',
    filterParams: createBooleanColumnFilterParams('已下载', '未下载'),
    minWidth: 150,
    cellClass: 'flex justify-center items-center',
  },
  {
    field: 'commentDownload',
    headerName: '留言已下载',
    cellDataType: 'boolean',
    filter: 'agSetColumnFilter',
    filterParams: createBooleanColumnFilterParams('已下载', '未下载'),
    minWidth: 150,
    cellClass: 'flex justify-center items-center',
  },
  {
    headerName: '阅读',
    field: 'readNum',
    cellDataType: 'number',
    filter: 'agNumberColumnFilter',
    minWidth: 100,
    cellClass: 'flex justify-center items-center font-mono',
  },
  {
    headerName: '点赞',
    field: 'oldLikeNum',
    cellDataType: 'number',
    filter: 'agNumberColumnFilter',
    minWidth: 100,
    cellClass: 'flex justify-center items-center font-mono',
  },
  {
    headerName: '分享',
    field: 'shareNum',
    cellDataType: 'number',
    filter: 'agNumberColumnFilter',
    minWidth: 100,
    cellClass: 'flex justify-center items-center font-mono',
  },
  {
    headerName: '喜欢',
    field: 'likeNum',
    cellDataType: 'number',
    filter: 'agNumberColumnFilter',
    minWidth: 100,
    cellClass: 'flex justify-center items-center font-mono',
  },
  {
    headerName: '留言',
    field: 'commentNum',
    cellDataType: 'number',
    filter: 'agNumberColumnFilter',
    minWidth: 100,
    cellClass: 'flex justify-center items-center font-mono',
  },
  {
    field: 'author_name',
    headerName: '作者',
    cellDataType: 'text',
    filter: 'agSetColumnFilter',
    minWidth: 150,
    cellClass: 'flex justify-center items-center',
  },
  {
    headerName: '是否原创',
    valueGetter: p => p.data && p.data.copyright_stat === 1 && p.data.copyright_type === 1,
    cellDataType: 'boolean',
    filter: 'agSetColumnFilter',
    filterParams: createBooleanColumnFilterParams('原创', '非原创'),
    minWidth: 150,
    cellClass: 'flex justify-center items-center',
  },
  {
    headerName: '文章类型',
    field: 'item_show_type',
    valueFormatter: p => formatItemShowType(p.value),
    filter: 'agSetColumnFilter',
    filterParams: {
      valueFormatter: (p: ValueFormatterParams) => formatItemShowType(p.value),
    },
    minWidth: 150,
    initialHide: true,
    cellClass: 'flex justify-center items-center',
  },
  {
    headerName: '媒体时长',
    field: 'media_duration',
    valueGetter: params => durationToSeconds(params.data.media_duration), // 用于排序和过滤
    valueFormatter: params => params.data.media_duration,
    filter: 'agNumberColumnFilter',
    comparator: (a, b) => a - b,
    minWidth: 150,
    initialHide: true,
    cellClass: 'flex justify-center items-center font-mono',
  },
  {
    headerName: '所属合集',
    field: 'appmsg_album_infos',
    cellRenderer: GridAlbum,
    sortable: false,
    filter: false,
    valueFormatter: p => p.value.map((album: any) => album.title).join(','),
    minWidth: 150,
    initialHide: true,
  },
  {
    headerName: '操作',
    field: 'link',
    sortable: false,
    filter: false,
    cellRenderer: GridArticleActions,
    cellRendererParams: {
      onPreview: (params: ICellRendererParams) => {
        preview(params.data);
      },
      onGotoLink: (params: ICellRendererParams) => {
        window.open(params.value, '_blank');
      },
    },
    maxWidth: 100,
    pinned: 'right',
    cellClass: 'flex justify-center items-center',
  },
]);

// 注意，`defu`函数最左边的参数优先级最高
const gridOptions: GridOptions = defu(
  {
    getRowId: (params: GetRowIdParams) => `${params.data.fakeid}:${params.data.aid}`,
    statusBar: {
      statusPanels: [
        {
          statusPanel: GridStatusBar,
          align: 'left',
        },
      ],
    },
  },
  sharedGridOptions
);

const gridApi = shallowRef<GridApi | null>(null);
function onGridReady(params: GridReadyEvent) {
  gridApi.value = params.api;

  restoreColumnState();
  gridApi.value.setGridOption('rowData', globalRowData);
}

function onColumnStateChange() {
  if (gridApi.value) {
    saveColumnState();
  }
}
function saveColumnState() {
  const state = gridApi.value?.getColumnState();
  localStorage.setItem('agGridColumnState', JSON.stringify(state));
}

function restoreColumnState() {
  const stateStr = localStorage.getItem('agGridColumnState');
  if (stateStr) {
    const state = JSON.parse(stateStr);
    gridApi.value?.applyColumnState({
      state,
      applyOrder: true,
    });
  }
}

function onFilterChanged(event: FilterChangedEvent) {
  event.api.deselectAll();
}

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
    globalRowData = [];
    gridApi.value?.setGridOption('rowData', globalRowData);
  }
});

async function loadAccounts() {
  accountsLoading.value = true;
  try {
    const response = await fetchServerArticleAccounts();
    accounts.value = response.accounts;

    if (!selectedAccount.value || !accounts.value.some(account => account.fakeid === selectedAccount.value?.fakeid)) {
      selectedAccount.value = accounts.value[0];
    }

    if (!selectedAccount.value) {
      globalRowData = [];
      gridApi.value?.setGridOption('rowData', globalRowData);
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
    globalRowData = articles.filter(article => (hideDeleted.value ? !article.is_deleted : true));
    gridApi.value?.setGridOption('rowData', globalRowData);
  } finally {
    loading.value = false;
  }
}

function updateRow(article: Article) {
  const rowNode = gridApi.value?.getRowNode(`${article.fakeid}:${article.aid}`);
  if (rowNode) {
    rowNode.updateData(article);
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

const selectedArticles = shallowRef<Article[]>([]);
function onSelectionChanged(event: SelectionChangedEvent) {
  selectedArticles.value = (event.selectedNodes || []).map(node => node.data);
}
const selectedArticleUrls = computed(() => {
  return selectedArticles.value.map(article => article.link);
});
const contentNotDownloadedCount = computed(() => {
  return selectedArticles.value.filter(article => !article.contentDownload).length;
});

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
    const article = globalRowData.find(article => article.link === url);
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
    const article = globalRowData.find(article => article.link === url);
    if (article) {
      article._status = status;
      updateRow(article);
      void persistArticleState(article);
    }
  },
  onDelete(url: string) {
    const article = globalRowData.find(article => article.link === url);
    if (article) {
      article.is_deleted = true;
      article._status = '已删除';
      updateRow(article);
      void persistArticleState(article);
    }
  },
  onMetadata(url: string, metadata: DownloadMetadata) {
    const article = globalRowData.find(article => article.link === url);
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
    const article = globalRowData.find(article => article.link === url);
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

    const article = globalRowData.find(item => item.link === url);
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
    const article = globalRowData.find(item => item.link === url);
    if (!article) return;
    article.is_deleted = true;
    article._status = '已删除';
    updateRow(article);
    void persistArticleState(article);
  });
  htmlDownloader.on('download:exception', (url: string, status: string) => {
    const article = globalRowData.find(item => item.link === url);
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
  <div class="h-full">
    <Teleport defer to="#title">
      <h1 class="text-[28px] leading-[34px] text-slate-12 dark:text-slate-50 font-bold">文章下载</h1>
    </Teleport>

    <div class="flex flex-col h-full divide-y divide-gray-200">
      <!-- 顶部筛选与操作区 -->
      <header class="flex flex-col items-start lg:flex-row lg:items-center lg:justify-between gap-2 px-3 py-2">
        <div class="flex flex-col xl:flex-row gap-2">
          <div class="flex space-x-3">
            <USelectMenu
              v-model="selectedAccount"
              size="md"
              color="gray"
              searchable
              searchable-placeholder="筛选公众号..."
              clear-search-on-close
              :options="accounts"
              option-attribute="nickname"
              placeholder="请选择公众号"
              class="w-80"
              :loading="accountsLoading"
            >
              <template #label>
                <UAvatar v-if="selectedAccount?.round_head_img" :src="selectedAccount.round_head_img" size="2xs" />
                <span v-if="selectedAccount" class="max-w-30 line-clamp-1">{{ selectedAccount.nickname }}</span>
                <span v-if="selectedAccount" class="shrink-0">({{ selectedAccount.article_count }}篇)</span>
              </template>
              <template #option="{ option: account }">
                <UAvatar v-if="account.round_head_img" :src="account.round_head_img" size="sm" />
                <div>
                  <p class="text-[16px]">{{ account.nickname }}</p>
                  <p class="text-gray-500 text-sm">SQLite 文章数: {{ account.article_count }}</p>
                </div>
              </template>
              <template #option-empty="{ query }"> 未找到匹配「{{ query }}」的公众号 </template>
              <template #empty> 暂无已同步文章目录，请先同步公众号消息或添加单篇文章 </template>
            </USelectMenu>
          </div>
        </div>
        <div class="flex items-center space-x-2">
          <UButton v-if="htmlDownloading || legacyDownloadBtnLoading" color="black" @click="stopAnyDownload">停止</UButton>
          <ButtonGroup
            :items="[
              { label: '文章内容', event: 'download-article-html' },
              { label: '阅读量 (需要Credential)', event: 'download-article-metadata' },
              { label: '留言内容 (需要Credential)', event: 'download-article-comment' },
            ]"
            @download-article-html="downloadMissingHtml(selectedArticles)"
            @download-article-metadata="downloadSelectedMetadata"
            @download-article-comment="downloadSelectedComment"
          >
            <UButton
              :loading="htmlDownloading || legacyDownloadBtnLoading"
              :disabled="!selectedAccount"
              color="white"
              class="font-mono"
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
              color="white"
              class="font-mono"
              :label="exportBtnLoading ? `${exportPhase} ${exportCompletedCount}/${exportTotalCount}` : '导出'"
              trailing-icon="i-heroicons-chevron-down-20-solid"
            />
          </ButtonGroup>

          <UButton
            :disabled="!selectedAccount"
            :icon="copied ? 'i-lucide:check' : 'i-heroicons-link-16-solid'"
            label="复制公众号链接"
            :color="copied ? 'green' : 'blue'"
            @click="copyWechatLink"
          />
          <UButton v-if="isDev" @click="debug">调试</UButton>
        </div>
      </header>

      <ag-grid-vue
        style="width: 100%; height: 100%"
        :loading="loading"
        :rowData="globalRowData"
        :columnDefs="columnDefs"
        :gridOptions="gridOptions"
        @grid-ready="onGridReady"
        @filter-changed="onFilterChanged"
        @column-moved="onColumnStateChange"
        @column-visible="onColumnStateChange"
        @column-pinned="onColumnStateChange"
        @column-resized="onColumnStateChange"
        @selection-changed="onSelectionChanged"
      ></ag-grid-vue>
    </div>

    <PreviewArticle ref="previewArticleRef" />
  </div>
</template>
