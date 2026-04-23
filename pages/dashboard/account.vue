<script setup lang="ts">
import { formatTimeStamp } from '#shared/utils/helpers';
import { getAccountSyncIntervalMs } from '#shared/utils/sync-intervals';
import { getArticleList } from '~/apis';
import { deleteServerArticlesByFakeid, fetchServerArticleAccounts, type ServerArticleAccountRow } from '~/apis/server';
import GlobalSearchAccountDialog from '~/components/global/SearchAccountDialog.vue';
import ConfirmModal from '~/components/modal/Confirm.vue';
import LoginModal from '~/components/modal/Login.vue';
import ColumnVisibilityPopover from '~/components/table/ColumnVisibilityPopover.vue';
import toastFactory from '~/composables/toast';
import useLoginCheck from '~/composables/useLoginCheck';
import { IMAGE_PROXY, websiteName } from '~/config';
import type { AccountManifest } from '~/types/account';
import type { Preferences } from '~/types/preferences';
import type { AccountInfo } from '~/types/types';
import { exportAccountJsonFile } from '~/utils/exporter';
import {
    type ColumnVisibilityState,
    createColumnVisibilityState,
    type DisplayColumn,
    getVisibleTableColumns,
} from '~/utils/table-columns';

useHead({
    title: `公众号管理 | ${websiteName}`,
});

interface PromiseInstance {
    resolve: (value: unknown) => void;
    reject: (reason?: any) => void;
}

interface ManagedAccountRow {
    fakeid: string;
    completed: boolean;
    count: number;
    articles: number;
    total_count: number;
    nickname?: string;
    round_head_img?: string;
    create_time?: number;
    update_time?: number;
    last_update_time?: number;
}

function mapServerAccountSummaryToRow(account: ServerArticleAccountRow): ManagedAccountRow {
    return {
        fakeid: account.fakeid,
        completed: true,
        count: account.article_count,
        articles: account.article_count,
        total_count: account.article_count,
        nickname: account.nickname,
        round_head_img: account.round_head_img,
        create_time: account.latest_create_time,
        update_time: account.latest_create_time,
        last_update_time: account.latest_create_time,
    };
}

function createManagedAccountRow(
    account: Pick<ManagedAccountRow, 'fakeid' | 'nickname' | 'round_head_img'>
): ManagedAccountRow {
    const timestamp = Math.round(Date.now() / 1000);
    return {
        fakeid: account.fakeid,
        completed: false,
        count: 0,
        articles: 0,
        total_count: 0,
        nickname: account.nickname,
        round_head_img: account.round_head_img,
        create_time: timestamp,
        update_time: timestamp,
        last_update_time: 0,
    };
}

const toast = toastFactory();
const modal = useModal();
const { checkLogin } = useLoginCheck();

const { getSyncTimestamp } = useSyncDeadline();
const syncToTimestamp = getSyncTimestamp();

const preferences = usePreferences();

// 账号事件总线，用于和 Credentials 面板保持列表同步
const { accountEventBus } = useAccountEventBus();
accountEventBus.on(event => {
    if (event === 'account-added' || event === 'account-removed') {
        refresh();
    }
});

const searchAccountDialogRef = ref<typeof GlobalSearchAccountDialog | null>(null);

const addBtnLoading = ref(false);
function addAccount() {
    if (!checkLogin()) return;

    searchAccountDialogRef.value!.open();
}
function upsertManagedAccountRow(account: Pick<ManagedAccountRow, 'fakeid' | 'nickname' | 'round_head_img'>) {
    const existing = globalRowData.value.find(row => row.fakeid === account.fakeid);
    if (existing) {
        existing.nickname = account.nickname;
        existing.round_head_img = account.round_head_img;
        return existing;
    }

    const row = createManagedAccountRow(account);
    globalRowData.value = [row, ...globalRowData.value];
    return row;
}

async function onSelectAccount(account: AccountInfo) {
    addBtnLoading.value = true;
    try {
        const row = upsertManagedAccountRow({
            fakeid: account.fakeid,
            nickname: account.nickname,
            round_head_img: account.round_head_img,
        });
        await loadAccountArticle(row, false);
        await refresh();
        toast.success('公众号添加成功', `已成功添加公众号【${account.nickname}】，并同步了第一页的文章数据`);
        // 通知 Credentials 面板按钮立即变更为“已添加”
        accountEventBus.emit('account-added', { fakeid: account.fakeid });
    } finally {
        addBtnLoading.value = false;
    }
}

// 表示同步过程中是否执行了取消操作
const isCanceled = ref(false);
const isDeleting = ref(false);
const isSyncing = ref(false);

// 当前正在同步的公众号id
const syncingRowId = ref<string | null>(null);

const syncTimer = ref<number | null>(null);
let rejectSyncWait: ((reason?: any) => void) | null = null;

function consumeCanceledSync() {
    if (!isCanceled.value) {
        return null;
    }

    isCanceled.value = false;
    return new Error('已取消同步');
}

function cancelPendingSyncWait() {
    if (syncTimer.value) {
        window.clearTimeout(syncTimer.value);
        syncTimer.value = null;
    }

    if (rejectSyncWait) {
        rejectSyncWait(new Error('已取消同步'));
        rejectSyncWait = null;
    }
}

async function waitForAccountSyncInterval() {
    const canceledError = consumeCanceledSync();
    if (canceledError) {
        throw canceledError;
    }

    return new Promise<void>((resolve, reject) => {
        rejectSyncWait = reject;
        syncTimer.value = window.setTimeout(
            () => {
                syncTimer.value = null;
                rejectSyncWait = null;

                const canceledError = consumeCanceledSync();
                if (canceledError) {
                    reject(canceledError);
                    return;
                }

                resolve();
            },
            getAccountSyncIntervalMs((preferences.value as unknown as Preferences).accountSyncSeconds)
        );
    });
}

function rejectLoadAccountArticle(e: any, promise: PromiseInstance) {
    syncingRowId.value = null;
    isSyncing.value = false;

    if (e.message === 'session expired') {
        modal.open(LoginModal);
    }
    promise.reject(e);
}

async function updateRow(fakeid: string, overrides: Partial<ManagedAccountRow> = {}) {
    const summaries = await fetchServerArticleAccounts();
    const summary = summaries.accounts.find(item => item.fakeid === fakeid);
    const nextRow = summary
        ? {
              ...mapServerAccountSummaryToRow(summary),
              ...overrides,
          }
        : {
              ...createManagedAccountRow({ fakeid }),
              ...overrides,
          };

    const existing = globalRowData.value.find(item => item.fakeid === fakeid);
    if (existing) {
        Object.assign(existing, nextRow);
    } else {
        globalRowData.value = [nextRow, ...globalRowData.value];
    }

    reconcileSelectedAccounts();
}

async function _load(account: ManagedAccountRow, begin: number, loadMore: boolean, promise: PromiseInstance) {
    const canceledError = consumeCanceledSync();
    if (canceledError) {
        promise.reject(canceledError);
        return;
    }

    syncingRowId.value = account.fakeid;
    isSyncing.value = true;

    try {
        await waitForAccountSyncInterval();
    } catch (e) {
        promise.reject(e);
        return;
    }

    const [articles, completed, totalCount] = await getArticleList(account, begin);
    const canceledAfterRequestError = consumeCanceledSync();
    if (canceledAfterRequestError) {
        promise.reject(canceledAfterRequestError);
        return;
    }
    if (completed) {
        await updateRow(account.fakeid);
        syncingRowId.value = null;
        isSyncing.value = false;
        promise.resolve(account);
        return;
    }

    const count = articles.filter(article => article.itemidx === 1).length; // 消息数
    begin += count;

    const lastArticle = articles.at(-1);
    if (lastArticle && lastArticle.create_time < syncToTimestamp) {
        // 已同步到配置的时间范围
        loadMore = false;
    }

    await updateRow(account.fakeid, {
        fakeid: account.fakeid,
        nickname: account.nickname,
        round_head_img: account.round_head_img,
        total_count: totalCount,
        count: begin,
        articles: Math.max(begin, articles.length),
        completed: completed || !loadMore,
        update_time: Math.round(Date.now() / 1000),
        last_update_time: Math.round(Date.now() / 1000),
    });

    if (loadMore) {
        _load(account, begin, true, promise).catch(e => rejectLoadAccountArticle(e, promise));
    } else {
        syncingRowId.value = null;
        isSyncing.value = false;
        promise.resolve(account);
    }
}

// 同步指定公众号
async function loadAccountArticle(account: ManagedAccountRow, loadMore = true) {
    return new Promise((resolve, reject) => {
        const promise: PromiseInstance = { resolve, reject };

        _load(account, 0, loadMore, promise).catch(e => rejectLoadAccountArticle(e, promise));
    });
}

// 同步所有公众号
async function loadSelectedAccountArticle() {
    if (!checkLogin()) return;

    isCanceled.value = false;

    try {
        const rows = getSelectedRows();
        for (const account of rows) {
            await loadAccountArticle(account);
        }
        toast.success(`已成功同步 ${rows.length} 个公众号`);
    } catch (e: any) {
        toast.error('同步失败', e.message);
    }
}

const globalRowData = ref<ManagedAccountRow[]>([]);

function resolveAvatarSrc(url?: string) {
    if (!url) return '';
    return /^https?:\/\//i.test(url) ? url : IMAGE_PROXY + url;
}

const tableColumns: DisplayColumn[] = [
    { key: 'select', label: '选择', required: true },
    { key: 'round_head_img', label: '头像' },
    { key: 'nickname', label: '名称' },
    { key: 'fakeid', label: 'fakeid', visible: false },
    { key: 'create_time', label: '添加时间', visible: false },
    { key: 'update_time', label: '最后同步时间' },
    { key: 'total_count', label: '消息总数' },
    { key: 'count', label: '已同步消息数' },
    { key: 'articles', label: '已同步文章数', visible: false },
    { key: 'load_percent', label: '同步进度' },
    { key: 'completed', label: '是否同步完成' },
    { key: 'action', label: '操作', required: true },
];

const columnVisibility = useLocalStorage<ColumnVisibilityState>(
    'tableColumnVisibility-account',
    createColumnVisibilityState(tableColumns)
);
const visibleColumns = computed(() => getVisibleTableColumns(tableColumns, columnVisibility.value));
const selectedAccounts = ref<ManagedAccountRow[]>([]);
const hasSelectedRows = computed(() => selectedAccounts.value.length > 0);
const completedAccountCount = computed(() => globalRowData.value.filter(row => row.completed).length);
const totalSyncedArticleCount = computed(() => globalRowData.value.reduce((sum, row) => sum + row.articles, 0));
const totalSyncedMessageCount = computed(() => globalRowData.value.reduce((sum, row) => sum + row.count, 0));

function reconcileSelectedAccounts() {
    const selectedFakeids = new Set(selectedAccounts.value.map(row => row.fakeid));
    selectedAccounts.value = globalRowData.value.filter(row => selectedFakeids.has(row.fakeid));
}

function formatOptionalTime(value?: number) {
    return value ? formatTimeStamp(value) : '-';
}

function syncProgressMax(row: ManagedAccountRow) {
    return row.total_count || Number.MAX_SAFE_INTEGER;
}

function syncProgressLabel(row: ManagedAccountRow) {
    const total = syncProgressMax(row);
    if (total === Number.MAX_SAFE_INTEGER) {
        return `${row.count}`;
    }
    return `${row.count}/${total}`;
}

async function syncAccount(row: ManagedAccountRow) {
    if (!checkLogin()) return;

    isCanceled.value = false;
    loadAccountArticle(row)
        .then(() => {
            toast.success('同步完成', `公众号【${row.nickname}】的文章已同步完毕`);
        })
        .catch(e => {
            toast.error('同步失败', e.message);
        });
}

function stopAccountSync() {
    isCanceled.value = true;
    cancelPendingSyncWait();
    syncingRowId.value = null;
    isSyncing.value = false;
}

async function refresh() {
    const response = await fetchServerArticleAccounts();
    globalRowData.value = response.accounts.map(mapServerAccountSummaryToRow);
    reconcileSelectedAccounts();
}

function getSelectedRows() {
    return selectedAccounts.value;
}

// 删除所选的公众号数据
function deleteSelectedAccounts() {
    const rows = getSelectedRows();
    const ids = rows.map(info => info.fakeid);
    modal.open(ConfirmModal, {
        title: '确定要删除所选公众号的数据吗？',
        description: '删除之后，该公众号在 SQLite 中的文章、HTML 正文缓存和 AI 分析结果都将被清空。',
        async onConfirm() {
            try {
                isDeleting.value = true;
                for (const fakeid of ids) {
                    await deleteServerArticlesByFakeid(fakeid);
                }
                // 通知 Credentials 面板这些公众号已被移除
                ids.forEach(fakeid => accountEventBus.emit('account-removed', { fakeid: fakeid }));
            } finally {
                isDeleting.value = false;
                await refresh();
            }
        },
    });
}

// 导入公众号
const fileRef = ref<HTMLInputElement | null>(null);
const importBtnLoading = ref(false);
function importAccount() {
    fileRef.value!.click();
}
async function handleFileChange(evt: Event) {
    const files = (evt.target as HTMLInputElement).files;
    if (files && files.length > 0) {
        const file = files[0];

        try {
            importBtnLoading.value = true;

            // 解析 JSON
            const jsonData = JSON.parse(await file.text());
            if (jsonData.usefor !== 'wechat-article-exporter') {
                // 文件格式不正确
                toast.error('导入公众号失败', '导入文件格式不正确，请选择该网站导出的文件进行导入。');
                return;
            }
            const infos = jsonData.accounts;
            if (!infos || infos.length <= 0) {
                // 文件格式不正确
                toast.error('导入公众号失败', '导入文件格式不正确，请选择该网站导出的文件进行导入。');
                return;
            }

            for (const info of infos) {
                const row = upsertManagedAccountRow(info);
                await loadAccountArticle(row, false);
            }
            await refresh();
            toast.success('导入公众号', `成功导入并同步了 ${infos.length} 个公众号`);
        } catch (error) {
            console.error('导入公众号时 JSON 解析失败:', error);
            toast.error('导入公众号', (error as Error).message);
        } finally {
            importBtnLoading.value = false;
        }
    }
}

// 导出公众号
const exportBtnLoading = ref(false);
function exportAccount() {
    exportBtnLoading.value = true;
    try {
        const rows = getSelectedRows();
        const data: AccountManifest = {
            version: '1.0',
            usefor: 'wechat-article-exporter',
            accounts: rows.map(row => ({
                fakeid: row.fakeid,
                nickname: row.nickname,
                round_head_img: row.round_head_img,
            })),
        };
        exportAccountJsonFile(data, '公众号');
        toast.success('导出公众号', `成功导出了 ${rows.length} 个公众号`);
    } finally {
        exportBtnLoading.value = false;
    }
}

onMounted(() => {
    refresh().catch(error => {
        console.error('加载 SQLite 公众号列表失败:', error);
        toast.error('加载失败', '获取公众号列表失败');
    });
});

const { getActualDateRange } = useSyncDeadline();
</script>

<template>
    <div class="flex h-full min-h-0 flex-col">
        <Teleport defer to="#title">
            <h1>公众号管理</h1>
        </Teleport>

        <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 py-4 sm:px-6 sm:py-6">
            <div class="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                <p class="max-w-3xl text-sm leading-6 text-muted">
                    维护本地公众号目录，批量导入导出账号，并按同步范围抓取文章列表。
                </p>

                <div class="flex flex-wrap gap-2 xl:justify-end">
                    <UBadge color="neutral" variant="subtle">批量导入 / 导出</UBadge>
                    <UBadge color="neutral" variant="subtle">多账号同步</UBadge>
                    <UBadge color="primary" variant="soft">同步范围: {{ getActualDateRange() }}</UBadge>
                </div>
            </div>

            <UDashboardToolbar
                :ui="{
                    root: 'min-h-0 flex-wrap items-start justify-between gap-3 overflow-visible rounded-lg border border-default bg-elevated/30 px-4 py-3',
                    left: 'min-w-0 flex-1 flex-wrap items-center gap-2',
                    right: 'flex-wrap items-center justify-end gap-2',
                }"
            >
                <template #left>
                    <UBadge color="neutral" variant="subtle">账号 {{ globalRowData.length }}</UBadge>
                    <UBadge color="neutral" variant="subtle">已选 {{ selectedAccounts.length }}</UBadge>
                    <UBadge color="neutral" variant="subtle">已完成 {{ completedAccountCount }}</UBadge>
                </template>

                <template #right>
                    <UButton
                        icon="i-lucide:user-plus"
                        color="primary"
                        size="sm"
                        :disabled="isDeleting || addBtnLoading"
                        @click="addAccount"
                    >
                        {{ addBtnLoading ? '添加中...' : '添加' }}
                    </UButton>
                    <UButton
                        icon="i-lucide:arrow-down-to-line"
                        color="neutral"
                        variant="outline"
                        size="sm"
                        :loading="importBtnLoading"
                        @click="importAccount"
                    >
                        批量导入
                        <input ref="fileRef" type="file" accept=".json" class="hidden" @change="handleFileChange" />
                    </UButton>
                    <UButton
                        icon="i-lucide:arrow-up-from-line"
                        color="neutral"
                        variant="outline"
                        size="sm"
                        :loading="exportBtnLoading"
                        :disabled="!hasSelectedRows"
                        @click="exportAccount"
                    >
                        批量导出
                    </UButton>
                    <UButton
                        color="error"
                        icon="i-lucide:user-minus"
                        size="sm"
                        :loading="isDeleting"
                        :disabled="!hasSelectedRows"
                        @click="deleteSelectedAccounts"
                    >
                        删除
                    </UButton>
                    <UButton
                        color="primary"
                        icon="i-heroicons:arrow-path-rounded-square-20-solid"
                        size="sm"
                        :loading="isSyncing"
                        :disabled="isDeleting || !hasSelectedRows"
                        @click="loadSelectedAccountArticle"
                    >
                        同步
                    </UButton>
                </template>
            </UDashboardToolbar>

            <div class="grid gap-4 xl:grid-cols-3">
                <UCard variant="subtle" :ui="{ body: 'p-4' }">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Accounts</p>
                    <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">
                        {{ globalRowData.length }}
                    </p>
                    <p class="mt-1 text-sm leading-6 text-muted">当前本地已接入的公众号数量。</p>
                </UCard>

                <UCard variant="subtle" :ui="{ body: 'p-4' }">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Synced Articles</p>
                    <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">
                        {{ totalSyncedArticleCount }}
                    </p>
                    <p class="mt-1 text-sm leading-6 text-muted">所有账号累计已同步的文章数量。</p>
                </UCard>

                <UCard variant="subtle" :ui="{ body: 'p-4' }">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Synced Messages</p>
                    <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">
                        {{ totalSyncedMessageCount }}
                    </p>
                    <p class="mt-1 text-sm leading-6 text-muted">所有账号累计已同步的消息数量。</p>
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
                            <h2 class="mt-1 text-base font-semibold text-highlighted">已接入账号与同步状态</h2>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <UBadge color="neutral" variant="subtle"
                                >已选 {{ selectedAccounts.length }} 个公众号</UBadge
                            >
                            <ColumnVisibilityPopover v-model="columnVisibility" :columns="tableColumns" />
                        </div>
                    </div>
                </template>

                <div class="min-h-0 flex-1 overflow-auto px-4 pb-4 sm:px-5 sm:pb-5">
                    <UTable
                        v-model="selectedAccounts"
                        by="fakeid"
                        sticky
                        :columns="visibleColumns"
                        :rows="globalRowData"
                        :empty-state="{ icon: 'i-lucide:users-round', label: '暂无已接入账号' }"
                    >
                        <template #round_head_img-data="{ row }">
                            <div class="flex justify-center">
                                <img
                                    v-if="row.round_head_img"
                                    :src="resolveAvatarSrc(row.round_head_img)"
                                    class="size-8 rounded-full border border-default object-cover"
                                    alt=""
                                />
                                <span v-else class="text-xs text-muted">-</span>
                            </div>
                        </template>

                        <template #nickname-data="{ row }">
                            <div class="min-w-[180px]">
                                <p class="font-medium text-highlighted">{{ row.nickname || '-' }}</p>
                                <p class="mt-1 font-mono text-xs text-muted">{{ row.fakeid }}</p>
                            </div>
                        </template>

                        <template #fakeid-data="{ row }">
                            <span class="font-mono text-xs text-muted">{{ row.fakeid }}</span>
                        </template>

                        <template #create_time-data="{ row }">
                            <span class="font-mono text-xs text-muted">{{ formatOptionalTime(row.create_time) }}</span>
                        </template>

                        <template #update_time-data="{ row }">
                            <span class="font-mono text-xs text-muted">{{ formatOptionalTime(row.update_time) }}</span>
                        </template>

                        <template #total_count-data="{ row }">
                            <span class="font-mono text-sm text-toned">{{ row.total_count }}</span>
                        </template>

                        <template #count-data="{ row }">
                            <span class="font-mono text-sm text-toned">{{ row.count }}</span>
                        </template>

                        <template #articles-data="{ row }">
                            <span class="font-mono text-sm text-toned">{{ row.articles }}</span>
                        </template>

                        <template #load_percent-data="{ row }">
                            <div class="flex min-w-[220px] items-center gap-3">
                                <UProgress
                                    color="primary"
                                    :value="row.count"
                                    :max="syncProgressMax(row)"
                                    class="flex-1"
                                />
                                <span class="text-xs font-medium text-muted">{{ syncProgressLabel(row) }}</span>
                            </div>
                        </template>

                        <template #completed-data="{ row }">
                            <UBadge :color="row.completed ? 'success' : 'neutral'" variant="subtle">
                                {{ row.completed ? '已同步完成' : '未同步完成' }}
                            </UBadge>
                        </template>

                        <template #action-data="{ row }">
                            <div class="flex items-center justify-center gap-3">
                                <UButton
                                    v-if="isSyncing && row.fakeid === syncingRowId"
                                    color="success"
                                    size="xs"
                                    variant="soft"
                                    @click="stopAccountSync"
                                >
                                    <UIcon name="i-lucide:loader-circle" class="size-4 animate-spin" />
                                    停止
                                </UButton>
                                <UButton
                                    v-else
                                    icon="i-heroicons:arrow-path-rounded-square-20-solid"
                                    color="neutral"
                                    size="xs"
                                    variant="soft"
                                    :disabled="isDeleting || isSyncing"
                                    @click="syncAccount(row)"
                                />
                            </div>
                        </template>
                    </UTable>
                </div>
            </UCard>
        </div>

        <!-- 添加公众号弹框 -->
        <GlobalSearchAccountDialog ref="searchAccountDialogRef" @select:account="onSelectAccount" />
    </div>
</template>
