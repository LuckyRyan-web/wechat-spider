<script setup lang="ts">
import type {
  ColDef,
  GetRowIdParams,
  GridApi,
  GridOptions,
  GridReadyEvent,
  ICellRendererParams,
  SelectionChangedEvent,
  ValueGetterParams,
} from 'ag-grid-community';
import { AgGridVue } from 'ag-grid-vue3';
import { defu } from 'defu';
import { formatTimeStamp } from '#shared/utils/helpers';
import { getAccountSyncIntervalMs } from '#shared/utils/sync-intervals';
import { getArticleList } from '~/apis';
import { deleteServerArticlesByFakeid, fetchServerArticleAccounts, type ServerArticleAccountRow } from '~/apis/server';
import GlobalSearchAccountDialog from '~/components/global/SearchAccountDialog.vue';
import GridAccountActions from '~/components/grid/AccountActions.vue';
import GridLoadProgress from '~/components/grid/LoadProgress.vue';
import ConfirmModal from '~/components/modal/Confirm.vue';
import LoginModal from '~/components/modal/Login.vue';
import toastFactory from '~/composables/toast';
import useLoginCheck from '~/composables/useLoginCheck';
import { IMAGE_PROXY, websiteName } from '~/config';
import { sharedGridOptions } from '~/config/shared-grid-options';
import type { AccountManifest } from '~/types/account';
import type { Preferences } from '~/types/preferences';
import type { AccountInfo } from '~/types/types';
import { exportAccountJsonFile } from '~/utils/exporter';
import { createBooleanColumnFilterParams, createDateColumnFilterParams } from '~/utils/grid';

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
  const existing = globalRowData.find(row => row.fakeid === account.fakeid);
  if (existing) {
    existing.nickname = account.nickname;
    existing.round_head_img = account.round_head_img;
    gridApi.value?.setGridOption('rowData', globalRowData);
    return existing;
  }

  const row = createManagedAccountRow(account);
  globalRowData = [row, ...globalRowData];
  gridApi.value?.setGridOption('rowData', globalRowData);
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
  const rowNode = gridApi.value?.getRowNode(fakeid);
  const nextRow = summary
    ? {
        ...mapServerAccountSummaryToRow(summary),
        ...overrides,
      }
    : {
        ...createManagedAccountRow({ fakeid }),
        ...overrides,
      };

  if (rowNode) {
    rowNode.updateData(nextRow);
  } else {
    const existingIndex = globalRowData.findIndex(item => item.fakeid === fakeid);
    if (existingIndex >= 0) {
      globalRowData.splice(existingIndex, 1, nextRow);
    } else {
      globalRowData = [nextRow, ...globalRowData];
    }
    gridApi.value?.setGridOption('rowData', globalRowData);
  }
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

let globalRowData: ManagedAccountRow[] = [];

function resolveAvatarSrc(url?: string) {
  if (!url) return '';
  return /^https?:\/\//i.test(url) ? url : IMAGE_PROXY + url;
}

const columnDefs = ref<ColDef[]>([
  {
    colId: 'fakeid',
    headerName: 'fakeid',
    field: 'fakeid',
    cellDataType: 'text',
    filter: 'agTextColumnFilter',
    minWidth: 200,
    cellClass: 'font-mono',
    initialHide: true,
  },
  {
    colId: 'round_head_img',
    headerName: '头像',
    field: 'round_head_img',
    sortable: false,
    filter: false,
    cellRenderer: (params: ICellRendererParams) => {
      return `<img alt="" src="${resolveAvatarSrc(params.value)}" style="height: 30px; width: 30px; object-fit: cover; border: 1px solid #e5e7eb; border-radius: 100%;" />`;
    },
    cellClass: 'flex justify-center items-center',
    minWidth: 80,
  },
  {
    colId: 'nickname',
    headerName: '名称',
    field: 'nickname',
    cellDataType: 'text',
    filter: 'agTextColumnFilter',
    tooltipField: 'nickname',
    minWidth: 200,
  },
  {
    colId: 'create_time',
    headerName: '添加时间',
    field: 'create_time',
    valueFormatter: p => (p.value ? formatTimeStamp(p.value) : ''),
    filter: 'agDateColumnFilter',
    filterParams: createDateColumnFilterParams(),
    filterValueGetter: (params: ValueGetterParams) => {
      return new Date(params.getValue('create_time') * 1000);
    },
    sort: 'desc',
    minWidth: 180,
    initialHide: true,
    cellClass: 'flex justify-center items-center font-mono',
  },
  {
    colId: 'update_time',
    headerName: '最后同步时间',
    field: 'update_time',
    valueFormatter: p => (p.value ? formatTimeStamp(p.value) : ''),
    filter: 'agDateColumnFilter',
    filterParams: createDateColumnFilterParams(),
    filterValueGetter: (params: ValueGetterParams) => {
      return new Date(params.getValue('update_time') * 1000);
    },
    minWidth: 180,
    cellClass: 'flex justify-center items-center font-mono',
  },
  {
    colId: 'total_count',
    headerName: '消息总数',
    field: 'total_count',
    cellDataType: 'number',
    cellRenderer: 'agAnimateShowChangeCellRenderer',
    filter: 'agNumberColumnFilter',
    cellClass: 'flex justify-center items-center font-mono',
    minWidth: 150,
  },
  {
    colId: 'count',
    headerName: '已同步消息数',
    field: 'count',
    cellDataType: 'number',
    cellRenderer: 'agAnimateShowChangeCellRenderer',
    filter: 'agNumberColumnFilter',
    cellClass: 'flex justify-center items-center font-mono',
    minWidth: 180,
  },
  {
    colId: 'articles',
    headerName: '已同步文章数',
    field: 'articles',
    cellDataType: 'number',
    cellRenderer: 'agAnimateShowChangeCellRenderer',
    filter: 'agNumberColumnFilter',
    cellClass: 'flex justify-center items-center font-mono',
    minWidth: 180,
    initialHide: true,
  },
  {
    colId: 'load_percent',
    headerName: '同步进度',
    valueGetter: params => (params.data.total_count === 0 ? 0 : params.data.count / params.data.total_count),
    cellDataType: 'number',
    cellRenderer: GridLoadProgress,
    filter: 'agNumberColumnFilter',
    minWidth: 200,
  },
  {
    colId: 'completed',
    headerName: '是否同步完成',
    field: 'completed',
    cellDataType: 'boolean',
    filter: 'agSetColumnFilter',
    filterParams: createBooleanColumnFilterParams('已同步完成', '未同步完成'),
    cellClass: 'flex justify-center items-center',
    headerClass: 'justify-center',
    minWidth: 200,
  },
  {
    colId: 'action',
    headerName: '操作',
    field: 'fakeid',
    sortable: false,
    filter: false,
    cellRenderer: GridAccountActions,
    cellRendererParams: {
      onSync: (params: ICellRendererParams) => {
        if (!checkLogin()) return;

        isCanceled.value = false;
        loadAccountArticle(params.data)
          .then(() => {
            toast.success('同步完成', `公众号【${params.data.nickname}】的文章已同步完毕`);
          })
          .catch(e => {
            toast.error('同步失败', e.message);
          });
      },
      onStop: (params: ICellRendererParams) => {
        isCanceled.value = true;
        cancelPendingSyncWait();

        syncingRowId.value = null;
        isSyncing.value = false;
      },
      isDeleting: isDeleting,
      isSyncing: isSyncing,
      syncingRowId: syncingRowId,
    },
    cellClass: 'flex justify-center items-center',
    maxWidth: 100,
    pinned: 'right',
  },
]);

// 注意，`defu`函数最左边的参数优先级最高
const gridOptions: GridOptions = defu(
  {
    getRowId: (params: GetRowIdParams) => String(params.data.fakeid),
  },
  sharedGridOptions
);

const gridApi = shallowRef<GridApi | null>(null);
function onGridReady(params: GridReadyEvent) {
  gridApi.value = params.api;

  restoreColumnState();
  refresh();
}

function onColumnStateChange() {
  if (gridApi.value) {
    saveColumnState();
  }
}
function saveColumnState() {
  const state = gridApi.value?.getColumnState();
  localStorage.setItem('agGridColumnState-account', JSON.stringify(state));
}

function restoreColumnState() {
  const stateStr = localStorage.getItem('agGridColumnState-account');
  if (stateStr) {
    const state = JSON.parse(stateStr);
    gridApi.value?.applyColumnState({
      state,
      applyOrder: true,
    });
  }
}

async function refresh() {
  const response = await fetchServerArticleAccounts();
  globalRowData = response.accounts.map(mapServerAccountSummaryToRow);
  gridApi.value?.setGridOption('rowData', globalRowData);
}

// 当前是否有选中的行
const hasSelectedRows = ref(false);
function onSelectionChanged(evt: SelectionChangedEvent) {
  hasSelectedRows.value = (evt.selectedNodes?.map(node => node.data) || []).length > 0;
}
function getSelectedRows() {
  const rows: ManagedAccountRow[] = [];
  gridApi.value?.forEachNodeAfterFilterAndSort(node => {
    if (node.isSelected()) {
      rows.push(node.data);
    }
  });
  return rows;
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

const { getActualDateRange } = useSyncDeadline();
</script>

<template>
  <div class="h-full p-3">
    <Teleport defer to="#title">
      <h1 class="font-bold text-slate-950">公众号管理</h1>
    </Teleport>

    <div class="flex h-full flex-col gap-4">
      <section
        class="rounded-[28px] border border-slate-200/80 bg-white/85 p-4 shadow-[0_18px_45px_rgba(15,23,42,0.06)]">
        <div class="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div class="flex flex-wrap gap-2 xl:justify-end">
            <span
              class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-600">
              批量导入 / 导出
            </span>
            <span
              class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-600">
              多账号同步
            </span>
            <span class="rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-sm font-medium text-sky-700">
              同步范围: {{ getActualDateRange() }}
            </span>
          </div>
        </div>

        <header class="mt-6 flex flex-wrap items-stretch gap-3">
          <UButton icon="i-lucide:user-plus" color="black" class="rounded-2xl px-5 shadow-sm"
            :disabled="isDeleting || addBtnLoading" @click="addAccount">
            {{ addBtnLoading ? '添加中...' : '添加' }}
          </UButton>
          <UButton icon="i-lucide:arrow-down-to-line" color="white"
            class="rounded-2xl border border-slate-200 px-5 text-slate-700 shadow-sm" :loading="importBtnLoading"
            @click="importAccount">
            批量导入
            <input ref="fileRef" type="file" accept=".json" class="hidden" @change="handleFileChange" />
          </UButton>
          <UButton icon="i-lucide:arrow-up-from-line" color="white"
            class="rounded-2xl border border-slate-200 px-5 text-slate-700 shadow-sm" :loading="exportBtnLoading"
            :disabled="!hasSelectedRows" @click="exportAccount">
            批量导出
          </UButton>
          <UButton color="rose" icon="i-lucide:user-minus" class="rounded-2xl disabled:opacity-35" :loading="isDeleting"
            :disabled="!hasSelectedRows" @click="deleteSelectedAccounts">删除</UButton>
          <UButton color="black" icon="i-heroicons:arrow-path-rounded-square-20-solid"
            class="rounded-2xl disabled:opacity-35" :loading="isSyncing" :disabled="isDeleting || !hasSelectedRows"
            @click="loadSelectedAccountArticle">同步</UButton>
        </header>
      </section>

      <section
        class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_18px_45px_rgba(15,23,42,0.05)]">
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 px-4 py-4">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">Account Inventory</p>
            <h3 class="mt-2 text-lg font-semibold text-slate-950">已接入账号与同步状态</h3>
          </div>
          <div
            class="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600 xl:inline-flex">
            <UIcon name="i-lucide:calendar-range" class="size-4 text-sky-600" />
            <span>同步范围: {{ getActualDateRange() }}</span>
          </div>
        </div>

        <div class="min-h-0 flex-1">
          <ag-grid-vue style="width: 100%; height: 100%" :rowData="globalRowData" :columnDefs="columnDefs"
            :gridOptions="gridOptions" @grid-ready="onGridReady" @selection-changed="onSelectionChanged"
            @column-moved="onColumnStateChange" @column-visible="onColumnStateChange"
            @column-pinned="onColumnStateChange" @column-resized="onColumnStateChange"></ag-grid-vue>
        </div>
      </section>
    </div>

    <!-- 添加公众号弹框 -->
    <GlobalSearchAccountDialog ref="searchAccountDialogRef" @select:account="onSelectAccount" />
  </div>
</template>
