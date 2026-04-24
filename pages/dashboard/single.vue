<script setup lang="ts">
import dayjs from 'dayjs';
import { onMounted } from 'vue';
import { buildCandidateArticleRows } from '#shared/utils/candidate-articles';
import { formatTimeStamp } from '#shared/utils/helpers';
import { parseCgiDataNew } from '#shared/utils/html';
import { buildServerArticleRow } from '#shared/utils/server-articles';
import { fetchAccountArticleList } from '~/apis';
import { saveCandidateArticles } from '~/apis/candidates';
import {
    deleteServerArticle,
    fetchServerArticleHtml,
    fetchSingleServerArticles,
    type ServerSingleArticleRow,
    saveServerArticles,
} from '~/apis/server';
import LoginModal from '~/components/modal/Login.vue';
import PreviewArticle from '~/components/preview/Article.vue';
import ColumnVisibilityPopover from '~/components/table/ColumnVisibilityPopover.vue';
import toastFactory from '~/composables/toast';
import { websiteName } from '~/config';
import type { Preferences } from '~/types/preferences';
import type { AppMsgEx, AppMsgExWithFakeID } from '~/types/types';
import type { ArticleMetadata, DownloadMetadata } from '~/utils/download/types';
import {
    type ColumnVisibilityState,
    createColumnVisibilityState,
    type DisplayColumn,
    getVisibleTableColumns,
} from '~/utils/table-columns';

useHead({
    title: `单篇文章下载 | ${websiteName}`,
});

interface SingleArticleRow extends Partial<ArticleMetadata> {
    id: string;
    fakeid: string;
    link: string;
    title: string;
    author_name: string;
    digest: string;
    cover?: string;
    create_time: number;
    update_time: number;
    appmsgid: number;
    itemidx: number;
    aid: string;
    contentDownload: boolean;
    commentDownload: boolean;
    accountName?: string | null;
    _status: string;
    is_deleted: boolean;
}

interface DiscoveredAccount {
    fakeid: string;
    nickname: string;
    round_head_img: string;
}

const SINGLE_ARTICLE_FAKEID = 'SINGLE_ARTICLE_FAKEID';

const preferences = usePreferences();

const toast = toastFactory();
const modal = useModal();
const inputUrl = ref('');
const globalRowData = ref<SingleArticleRow[]>([]);

const tableColumns: DisplayColumn[] = [
    { key: 'select', label: '选择', required: true },
    { key: 'title', label: '标题' },
    { key: 'link', label: '链接', visible: false },
    { key: 'author_name', label: '作者' },
    { key: 'update_time', label: '发布时间' },
    { key: 'contentDownload', label: '正文缓存' },
    { key: 'commentDownload', label: '留言缓存', visible: false },
    { key: 'readNum', label: '阅读' },
    { key: 'oldLikeNum', label: '点赞' },
    { key: 'shareNum', label: '分享', visible: false },
    { key: 'likeNum', label: '喜欢', visible: false },
    { key: 'commentNum', label: '留言', visible: false },
    { key: '_status', label: '文章状态', visible: false },
    { key: 'fakeid', label: 'fakeid', visible: false },
    { key: 'action', label: '操作', required: true },
];

const columnVisibility = useLocalStorage<ColumnVisibilityState>(
    'tableColumnVisibility-single',
    createColumnVisibilityState(tableColumns)
);
const visibleColumns = computed(() => getVisibleTableColumns(tableColumns, columnVisibility.value));
const previewArticleRef = ref<typeof PreviewArticle | null>(null);
const discoveryPromptedFakeids = new Set<string>();
const accountDiscoveryOpen = ref(false);
const accountDiscoveryLoading = ref(false);
const accountDiscoverySaving = ref(false);
const discoveredAccount = ref<DiscoveredAccount | null>(null);
const discoveredArticles = ref<AppMsgEx[]>([]);
const discoveredTotalCount = ref(0);
const accountDiscoveryColumns: DisplayColumn[] = [
    { key: 'title', label: '标题' },
    { key: 'digest', label: '摘要' },
    { key: 'create_time', label: '发布时间' },
    { key: 'action', label: '操作' },
];

const discoveredAccountName = computed(
    () => discoveredAccount.value?.nickname || discoveredAccount.value?.fakeid || ''
);

function normalizeUrl(url: string) {
    const trimmed = url.trim();
    if (!trimmed) throw new Error('链接不能为空');
    const hasProtocol = /^https?:\/\//i.test(trimmed);
    const normalized = hasProtocol ? trimmed : `https://${trimmed}`;
    const parsed = new URL(normalized);
    if (parsed.hostname !== 'mp.weixin.qq.com') {
        throw new Error('请输入有效的公众号文章链接!');
    }
    return parsed.toString();
}

function parseUrlParams(url: string) {
    const parsed = new URL(url);
    const params = parsed.searchParams;
    const fakeid = params.get('__biz') || SINGLE_ARTICLE_FAKEID;
    const mid = params.get('mid') || params.get('appmsgid') || `${Date.now()}`;
    const idx = params.get('idx') || params.get('itemidx') || '1';
    return { fakeid, mid: Number(mid), idx: Number(idx) || 1 };
}

function hasStoredMetadata(row: Partial<ArticleMetadata>) {
    return ['readNum', 'oldLikeNum', 'shareNum', 'likeNum', 'commentNum'].some(key => {
        return typeof row[key as keyof ArticleMetadata] === 'number';
    });
}

function resolveArticleTitle(...titles: Array<string | undefined>) {
    return titles.find(title => title && title !== '未命名文章') || titles.find(Boolean) || '未命名文章';
}

function parseSingleArticleRaw(rawJson: string): Partial<SingleArticleRow> {
    try {
        return JSON.parse(rawJson) as Partial<SingleArticleRow>;
    } catch (error) {
        console.warn('解析单篇文章 raw_json 失败:', error);
        return {};
    }
}

function mapServerRowToSingleArticleRow(row: ServerSingleArticleRow): SingleArticleRow {
    const raw = parseSingleArticleRaw(row.raw_json);
    const { mid, idx } = parseUrlParams(row.link);

    return {
        id: raw.id || row.id,
        fakeid: row.fakeid,
        link: row.link,
        title: resolveArticleTitle(row.title, raw.title),
        author_name: raw.author_name || '--',
        digest: raw.digest || row.digest || '',
        cover: raw.cover || row.cover || '',
        create_time: raw.create_time || row.create_time || 0,
        update_time: raw.update_time || row.update_time || 0,
        appmsgid: raw.appmsgid || mid,
        itemidx: raw.itemidx || idx,
        aid: row.aid,
        contentDownload: Boolean(row.has_html),
        commentDownload: Boolean(raw.commentDownload),
        accountName: raw.accountName || null,
        _status: raw._status || '',
        is_deleted: Boolean(row.is_deleted),
        ...(hasStoredMetadata(raw)
            ? {
                  readNum: raw.readNum,
                  oldLikeNum: raw.oldLikeNum,
                  shareNum: raw.shareNum,
                  likeNum: raw.likeNum,
                  commentNum: raw.commentNum,
              }
            : {}),
    };
}

async function ensureLocalHtmlCache(row: SingleArticleRow) {
    if (!row.contentDownload) {
        return null;
    }

    try {
        const serverHtml = await fetchServerArticleHtml(row.link);
        return {
            fakeid: serverHtml.fakeid || row.fakeid,
            url: serverHtml.url,
            title: serverHtml.title || row.title,
            html: serverHtml.html,
        };
    } catch (error) {
        console.error('从服务端恢复单篇文章 HTML 失败:', error);
        return null;
    }
}

async function loadSingleArticleRows() {
    const rows: SingleArticleRow[] = [];
    const pageSize = 200;
    let offset = 0;
    let total = 0;

    do {
        const response = await fetchSingleServerArticles(pageSize, offset);
        total = response.total;
        rows.push(...response.articles.map(item => mapServerRowToSingleArticleRow(item)));
        offset += response.articles.length;
    } while (offset < total);

    globalRowData.value = rows;
}

onMounted(() => {
    loadSingleArticleRows().catch(error => {
        console.error('加载单篇文章列表失败:', error);
        toast.error('加载失败', '读取服务端单篇文章列表失败');
    });
});

function createRow(url: string): SingleArticleRow {
    const { fakeid, mid, idx } = parseUrlParams(url);
    const timestamp = dayjs().unix();
    const aid = `${mid}_${idx}`;
    const generatedId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random()}`;
    return {
        id: generatedId,
        fakeid,
        link: url,
        title: '未命名文章',
        author_name: '--',
        digest: '',
        create_time: timestamp,
        update_time: timestamp,
        appmsgid: mid,
        itemidx: idx,
        aid,
        contentDownload: false,
        commentDownload: false,
        accountName: null,
        _status: '',
        is_deleted: false,
    };
}

async function addArticle() {
    try {
        const normalized = normalizeUrl(inputUrl.value);
        if (globalRowData.value.some(row => row.link === normalized)) {
            toast.info('提示', '该链接已存在列表中');
            return;
        }
        const row = createRow(normalized);
        globalRowData.value = [row, ...globalRowData.value];
        await persistSingleArticleRow(row);
        inputUrl.value = '';
        await downloadRows([row], { silent: true });
    } catch (error: any) {
        toast.error('添加失败', error?.message || '链接格式不正确');
    }
}

function buildVirtualArticle(row: SingleArticleRow): AppMsgExWithFakeID {
    return {
        fakeid: row.fakeid,
        _status: row._status || '',
        aid: row.aid,
        album_id: '',
        appmsg_album_infos: [],
        appmsgid: row.appmsgid,
        author_name: row.author_name || '',
        ban_flag: 0,
        checking: 0,
        copyright_stat: 0,
        copyright_type: 0,
        cover: row.cover || '',
        cover_img: row.cover || '',
        cover_img_theme_color: undefined,
        create_time: row.create_time,
        digest: row.digest,
        has_red_packet_cover: 0,
        is_deleted: row.is_deleted,
        is_pay_subscribe: 0,
        item_show_type: 0,
        itemidx: row.itemidx,
        link: row.link,
        media_duration: '0:00',
        mediaapi_publish_status: 0,
        pic_cdn_url_1_1: row.cover || '',
        pic_cdn_url_3_4: row.cover || '',
        pic_cdn_url_16_9: row.cover || '',
        pic_cdn_url_235_1: row.cover || '',
        title: row.title,
        update_time: row.update_time,
        _single: true,
    };
}

async function syncSingleArticleToServer(row: SingleArticleRow, article: AppMsgExWithFakeID) {
    try {
        await saveServerArticles([buildServerArticleRow(row.fakeid, article, row)]);
    } catch (error) {
        console.error('写入服务端单篇文章缓存失败:', error);
    }
}

async function persistSingleArticleRow(row: SingleArticleRow) {
    const article = buildVirtualArticle(row);
    await syncSingleArticleToServer(row, article);
}

function updateRow(article: SingleArticleRow) {
    const current = globalRowData.value.find(row => row.id === article.id);
    if (current) {
        Object.assign(current, article);
        reconcileSelectedArticles();
    }
}

const selectedArticles = ref<SingleArticleRow[]>([]);
function reconcileSelectedArticles() {
    const selectedIds = new Set(selectedArticles.value.map(article => article.id));
    selectedArticles.value = globalRowData.value.filter(article => selectedIds.has(article.id));
}

function getSelectedRows(): SingleArticleRow[] {
    return selectedArticles.value;
}
const selectedArticleUrls = computed(() => {
    return selectedArticles.value.map(article => article.link);
});
const contentNotDownloadedCount = computed(() => {
    return selectedArticles.value.filter(article => !article.contentDownload).length;
});
const cachedArticleCount = computed(() => globalRowData.value.filter(article => article.contentDownload).length);

const {
    loading: downloadBtnLoading,
    completed_count: downloadCompletedCount,
    total_count: downloadTotalCount,
    download,
} = useDownloader({
    onFakeID(url: string, fakeid: string) {
        const article = globalRowData.value.find(article => article.link === url);
        if (article) {
            article.fakeid = fakeid;
            updateRow(article);

            void persistSingleArticleRow(article);
        }
    },
    async onContent(url: string) {
        const article = globalRowData.value.find(article => article.link === url);
        if (article) {
            const wasContentDownloaded = article.contentDownload;
            article.contentDownload = true;
            article._status = '正常';
            article.is_deleted = false;
            await updateRowFromHtml(article);

            updateRow(article);
            if (!wasContentDownloaded) {
                void openAccountDiscovery(article);
            }
        } else {
            console.warn(`${url} not found in table data when update contentDownload`);
        }
    },
    onStatusChange(url: string, status: string) {
        const article = globalRowData.value.find(article => article.link === url);
        if (article) {
            article._status = status;
            updateRow(article);

            void persistSingleArticleRow(article);
        }
    },
    onDelete(url: string) {
        const article = globalRowData.value.find(article => article.link === url);
        if (article) {
            article.is_deleted = true;
            article._status = '已删除';
            updateRow(article);

            void persistSingleArticleRow(article);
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
            void persistSingleArticleRow(article);
        } else {
            console.warn(`${url} not found in table data when update metadata`);
        }
    },
    onComment(url: string) {
        const article = globalRowData.value.find(article => article.link === url);
        if (article) {
            article.commentDownload = true;
            updateRow(article);
            void persistSingleArticleRow(article);
        } else {
            console.warn(`${url} not found in table data when update commentDownload`);
        }
    },
});

async function downloadRows(targetRows: SingleArticleRow[], options: { silent?: boolean } = {}) {
    const { silent = false } = options;
    if (targetRows.length === 0) {
        if (!silent) {
            toast.info('提示', '请先选择至少一篇文章');
        }
        return;
    }

    await Promise.all(
        targetRows.map(async row => {
            updateRow(row);
            await persistSingleArticleRow(row);
        })
    );

    const urls = targetRows.map(row => row.link);
    await download('html', urls);
}

async function updateRowFromHtml(row: SingleArticleRow) {
    const cache = await ensureLocalHtmlCache(row);
    if (!cache) return;
    const html = cache.html;
    if (cache.fakeid && cache.fakeid !== SINGLE_ARTICLE_FAKEID && row.fakeid !== cache.fakeid) {
        row.fakeid = cache.fakeid;
    }
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const title = doc.querySelector('#activity-name')?.textContent?.trim();
    const author =
        doc.querySelector('#js_author_name')?.textContent?.trim() || doc.querySelector('#js_name')?.textContent?.trim();
    const digest = doc.querySelector('#js_content')?.textContent?.trim()?.slice(0, 160) || row.digest;
    const cover =
        doc.querySelector<HTMLImageElement>('#js_cover')?.getAttribute('data-src') ||
        doc.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.getAttribute('content') ||
        row.cover ||
        '';
    const publishText = doc.querySelector('#publish_time')?.textContent?.trim();
    const ctMatch = html.match(/var ct = "(?<ts>\d+)";/);

    if (title) row.title = title;
    if (author) row.author_name = author;
    row.accountName = doc.querySelector('#js_name')?.textContent?.trim() || row.accountName || null;
    row.digest = digest || '';
    row.cover = cover;

    if (ctMatch?.groups?.ts) {
        row.update_time = Number(ctMatch.groups.ts);
        row.create_time = row.update_time;
    } else if (publishText) {
        const parsed = dayjs(publishText);
        if (parsed.isValid()) {
            row.update_time = parsed.unix();
            row.create_time = row.update_time;
        }
    }

    try {
        const cgiData = await parseCgiDataNew(html);
        const rawFakeid = cgiData?.bizuin;
        const fakeid =
            typeof rawFakeid === 'string' ? rawFakeid : typeof rawFakeid === 'number' ? String(rawFakeid) : '';
        const nickname = typeof cgiData?.nickname === 'string' ? cgiData.nickname.trim() : '';
        if (fakeid && row.fakeid !== fakeid) {
            row.fakeid = fakeid;
        }
        if (nickname && !row.accountName) {
            row.accountName = nickname;
        }
    } catch (error) {
        console.warn('从单篇文章 HTML 解析公众号信息失败:', error);
    }

    await persistSingleArticleRow(row);
}

function buildDiscoveredAccount(row: SingleArticleRow): DiscoveredAccount | null {
    if (!row.fakeid || row.fakeid === SINGLE_ARTICLE_FAKEID) {
        return null;
    }

    const nickname =
        row.accountName || (row.author_name && row.author_name !== '--' ? row.author_name : '') || row.fakeid;

    return {
        fakeid: row.fakeid,
        nickname,
        round_head_img: '',
    };
}

async function openAccountDiscovery(row: SingleArticleRow) {
    const account = buildDiscoveredAccount(row);
    if (!account || discoveryPromptedFakeids.has(account.fakeid)) {
        return;
    }

    discoveryPromptedFakeids.add(account.fakeid);
    accountDiscoveryLoading.value = true;

    try {
        const [articles, , totalCount] = await fetchAccountArticleList(account, 0);
        if (articles.length === 0) {
            return;
        }

        discoveredAccount.value = account;
        discoveredArticles.value = articles.slice(0, 20);
        discoveredTotalCount.value = totalCount;
        accountDiscoveryOpen.value = true;
    } catch (error: any) {
        discoveryPromptedFakeids.delete(account.fakeid);
        const message = error?.message || '';
        if (message === 'session expired' || message.includes('登录')) {
            modal.open(LoginModal);
            return;
        }
        toast.error('查询公众号文章失败', message || '无法获取该公众号近 20 篇文章');
    } finally {
        accountDiscoveryLoading.value = false;
    }
}

async function addDiscoveredAccountToCandidates() {
    if (!discoveredAccount.value || discoveredArticles.value.length === 0) {
        return;
    }

    accountDiscoverySaving.value = true;
    try {
        const candidates = buildCandidateArticleRows(discoveredAccount.value, discoveredArticles.value, 'single');
        const res = await saveCandidateArticles(candidates);
        toast.success(
            '已加入公众号管理',
            `已将公众号【${discoveredAccountName.value}】的近 ${discoveredArticles.value.length} 篇文章写入待筛选库，新增 ${res.new_count} 篇`
        );
        accountDiscoveryOpen.value = false;
    } catch (error: any) {
        toast.error('加入失败', error?.message || '写入待筛选库失败');
    } finally {
        accountDiscoverySaving.value = false;
    }
}

async function previewRow(row: SingleArticleRow) {
    if (!row.contentDownload) {
        toast.warning('提示', '请先抓取该文章内容');
        return;
    }
    const article = buildVirtualArticle(row) as AppMsgExWithFakeID;
    previewArticleRef.value?.open(article);
}

const {
    loading: exportBtnLoading,
    phase: exportPhase,
    completed_count: exportCompletedCount,
    total_count: exportTotalCount,
    exportFile,
} = useExporter();

async function deleteRowData(row: SingleArticleRow) {
    await deleteServerArticle(row.link);
}

async function removeRows() {
    const selectedRows = getSelectedRows();
    if (selectedRows.length === 0) {
        toast.info('提示', '请选择要移除的文章');
        return;
    }
    try {
        await Promise.all(selectedRows.map(row => deleteRowData(row)));
        globalRowData.value = globalRowData.value.filter(row => !selectedRows.some(sel => sel.id === row.id));
        selectedArticles.value = [];
        toast.success('移除成功', `已移除 ${selectedRows.length} 篇文章`);
    } catch (error: any) {
        toast.error('移除失败', error?.message || '删除本地缓存时出错');
    }
}
</script>

<template>
    <div class="flex h-full min-h-0 flex-col">
        <Teleport defer to="#title">
            <h1>单篇文章下载</h1>
        </Teleport>

        <div class="flex min-h-0 flex-1 flex-col overflow-auto px-4 pt-2 pb-4 sm:px-6 sm:pt-3 sm:pb-6">
            <div class="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
                <div class="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                    <UInput v-model="inputUrl" placeholder="请输入公众号文章链接" class="w-full sm:min-w-96 sm:flex-1"
                        icon="i-lucide:link" size="md" @keyup.enter="addArticle" />
                    <UButton color="primary" icon="i-lucide:plus" size="sm" @click="addArticle">添加</UButton>
                    <ToolbarStat>队列 {{ globalRowData.length }} 篇</ToolbarStat>
                    <ToolbarStat>已缓存 {{ cachedArticleCount }} 篇</ToolbarStat>
                    <ToolbarStat>已选 {{ selectedArticles.length }} 篇</ToolbarStat>
                </div>

                <div class="flex flex-wrap items-center gap-1.5">
                    <ColumnVisibilityPopover v-model="columnVisibility" :columns="tableColumns" />
                    <ButtonGroup :items="[
                        { label: '修复fakeid', event: 'fix-fakeid' },
                        { label: '文章内容', event: 'download-article-html' },
                        { label: '阅读量 (需要Credential)', event: 'download-article-metadata' },
                        { label: '留言内容 (需要Credential)', event: 'download-article-comment' },
                    ]" @fix-fakeid="download('fakeid', selectedArticleUrls)"
                        @download-article-html="download('html', selectedArticleUrls)"
                        @download-article-metadata="download('metadata', selectedArticleUrls)"
                        @download-article-comment="download('comment', selectedArticleUrls)">
                        <UButton :loading="downloadBtnLoading" :disabled="selectedArticleUrls.length === 0"
                            color="primary" variant="soft" size="sm" :label="downloadBtnLoading ? `抓取中 ${downloadCompletedCount}/${downloadTotalCount}` : '抓取'
                                " trailing-icon="i-heroicons-chevron-down-20-solid" />
                    </ButtonGroup>
                    <ButtonGroup :items="[
                        { label: 'Excel', event: 'export-article-excel' },
                        { label: 'JSON', event: 'export-article-json' },
                        { label: 'HTML', event: 'export-article-html' },
                        { label: 'Txt', event: 'export-article-text' },
                        { label: 'Markdown', event: 'export-article-markdown' },
                    ]" @export-article-excel="exportFile('excel', selectedArticleUrls)"
                        @export-article-json="exportFile('json', selectedArticleUrls)"
                        @export-article-html="exportFile('html', selectedArticleUrls, contentNotDownloadedCount)"
                        @export-article-text="exportFile('text', selectedArticleUrls, contentNotDownloadedCount)"
                        @export-article-markdown="exportFile('markdown', selectedArticleUrls, contentNotDownloadedCount)">
                        <UButton :loading="exportBtnLoading" :disabled="selectedArticleUrls.length === 0"
                            color="neutral" variant="outline" size="sm" :label="exportBtnLoading ? `${exportPhase} ${exportCompletedCount}/${exportTotalCount}` : '导出'
                                " trailing-icon="i-heroicons-chevron-down-20-solid" />
                    </ButtonGroup>
                    <UButton color="error" variant="soft" size="sm" :disabled="selectedArticleUrls.length === 0"
                        @click="removeRows">
                        移除
                    </UButton>
                </div>
            </div>

            <UTable v-model="selectedArticles" by="id" sticky :columns="visibleColumns" :rows="globalRowData"
                class="mt-4 shrink-0" :empty-state="{ icon: 'i-lucide:file-plus-2', label: '暂无单篇文章' }">
                <template #title-data="{ row }">
                    <div class="min-w-[240px] max-w-[420px]">
                        <p class="line-clamp-1 font-medium text-highlighted" :title="row.title">
                            {{ row.title }}
                        </p>
                        <p class="mt-1 line-clamp-2 text-xs text-muted">{{ row.digest || row.link }}</p>
                    </div>
                </template>

                <template #link-data="{ row }">
                    <span class="max-w-[320px] truncate font-mono text-xs text-muted">{{ row.link }}</span>
                </template>

                <template #author_name-data="{ row }">
                    <span class="text-sm text-toned">{{ row.author_name || '-' }}</span>
                </template>

                <template #update_time-data="{ row }">
                    <span class="font-mono text-xs text-muted">
                        {{ row.update_time ? formatTimeStamp(row.update_time) : '--' }}
                    </span>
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

                <template #_status-data="{ row }">
                    <span class="text-sm text-toned">{{ row._status || '-' }}</span>
                </template>

                <template #fakeid-data="{ row }">
                    <span class="font-mono text-xs text-muted">{{ row.fakeid }}</span>
                </template>

                <template #action-data="{ row }">
                    <div class="flex items-center justify-center gap-1">
                        <UTooltip text="访问原文" :content="{ side: 'top' }">
                            <UButton icon="i-lucide:external-link" color="neutral" square variant="ghost"
                                @click="window.open(row.link, '_blank', 'noopener')" />
                        </UTooltip>
                        <UTooltip text="预览" :content="{ side: 'top' }">
                            <UButton :disabled="!row.contentDownload" icon="i-heroicons:fire-16-solid"
                                :color="row.contentDownload ? 'primary' : 'error'" square variant="ghost"
                                @click="previewRow(row)" />
                        </UTooltip>
                    </div>
                </template>
            </UTable>
        </div>

        <UModal
            v-model:open="accountDiscoveryOpen"
            :title="`发现公众号：${discoveredAccountName}`"
            :description="`近 ${discoveredArticles.length} 篇 / 共 ${discoveredTotalCount} 篇`"
            :ui="{ content: 'w-[calc(100vw-2rem)] max-w-4xl', footer: 'justify-end' }"
        >
            <template #body>
                <UTable
                    sticky
                    :columns="accountDiscoveryColumns"
                    :rows="discoveredArticles"
                    class="max-h-[60vh] overflow-auto"
                    :empty-state="{ icon: 'i-lucide:inbox', label: '没有可加入的文章' }"
                >
                    <template #title-data="{ row }">
                        <div class="max-w-[360px]">
                            <a
                                :href="row.link"
                                target="_blank"
                                class="line-clamp-1 font-medium text-highlighted hover:underline"
                                :title="row.title"
                            >
                                {{ row.title }}
                            </a>
                        </div>
                    </template>

                    <template #digest-data="{ row }">
                        <p class="max-w-[320px] line-clamp-2 text-sm text-muted">{{ row.digest || '-' }}</p>
                    </template>

                    <template #create_time-data="{ row }">
                        <span class="font-mono text-xs text-muted">
                            {{ row.create_time ? formatTimeStamp(row.create_time) : '--' }}
                        </span>
                    </template>

                    <template #action-data="{ row }">
                        <UTooltip text="访问原文" :content="{ side: 'top' }">
                            <UButton
                                icon="i-lucide:external-link"
                                color="neutral"
                                square
                                variant="ghost"
                                size="sm"
                                :to="row.link"
                                target="_blank"
                                tag="a"
                            />
                        </UTooltip>
                    </template>
                </UTable>
            </template>

            <template #footer>
                <UButton color="neutral" variant="outline" size="sm" @click="accountDiscoveryOpen = false">
                    跳过
                </UButton>
                <UButton
                    color="primary"
                    size="sm"
                    icon="i-lucide:plus"
                    :loading="accountDiscoverySaving || accountDiscoveryLoading"
                    :disabled="discoveredArticles.length === 0"
                    @click="addDiscoveredAccountToCandidates"
                >
                    加入公众号管理
                </UButton>
            </template>
        </UModal>

        <PreviewArticle ref="previewArticleRef" />
    </div>
</template>
