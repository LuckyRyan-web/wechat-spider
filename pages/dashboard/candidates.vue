<script setup lang="ts">
import {
    type CandidateAccountSummary,
    type CandidateArticle,
    collectArticles,
    dismissCandidates,
    fetchCandidateAccounts,
    fetchCandidates,
    importArticlesByUrl,
} from '~/apis/candidates';
import toastFactory from '~/composables/toast';
import { websiteName } from '~/config';

useHead({
    title: `待筛选 | ${websiteName}`,
});

const toast = toastFactory();

const ALL_FILTER_VALUE = '__all__';

const accounts = ref<CandidateAccountSummary[]>([]);
const candidates = ref<CandidateArticle[]>([]);
const selectedFakeid = ref(ALL_FILTER_VALUE);
const selectedRows = ref<CandidateArticle[]>([]);
const loading = ref(false);
const collectLoading = ref(false);
const singleCollectId = ref<string | null>(null);
const dismissLoading = ref(false);
const importLoading = ref(false);
const importOpen = ref(false);
const importUrls = ref('');

const page = ref(1);
const pageSize = 50;
const total = ref(0);
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));

const accountOptions = computed(() => [
    { label: '全部公众号', value: ALL_FILTER_VALUE },
    ...accounts.value.map(a => ({
        label: `${a.nickname}（${a.candidate_count} 篇）`,
        value: a.fakeid,
    })),
]);

const sourceLabels: Record<string, string> = {
    watch: '监控',
    search: '搜索',
    import: '导入',
    album: '合集',
};

const sourceColors: Record<string, 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'> = {
    watch: 'info',
    search: 'warning',
    import: 'neutral',
    album: 'success',
};

const columns = [
    { key: 'select', label: '选择' },
    { key: 'title', label: '标题' },
    { key: 'digest', label: '摘要' },
    { key: 'create_time', label: '发布时间' },
    { key: 'source', label: '来源' },
    { key: 'action', label: '操作' },
];

async function loadAccounts() {
    try {
        const res = await fetchCandidateAccounts();
        accounts.value = res.accounts;
    } catch (err: any) {
        console.error('[Candidates] load accounts failed:', err?.message);
    }
}

async function loadCandidates() {
    loading.value = true;
    try {
        const fakeid = selectedFakeid.value === ALL_FILTER_VALUE ? undefined : selectedFakeid.value;
        const offset = (page.value - 1) * pageSize;
        const res = await fetchCandidates(fakeid, pageSize, offset);
        candidates.value = res.candidates;
        total.value = res.total;
    } catch (err: any) {
        console.error('[Candidates] load candidates failed:', err?.message);
    } finally {
        loading.value = false;
    }
}

async function handleCollect() {
    if (selectedRows.value.length === 0) return;
    collectLoading.value = true;
    try {
        const ids = selectedRows.value.map(r => r.id);
        const res = await collectArticles(ids);
        toast.success('入库成功', `已入库 ${res.collected} 篇文章`);
        selectedRows.value = [];
        await Promise.all([loadAccounts(), loadCandidates()]);
    } catch (err: any) {
        toast.error('入库失败', err?.message || '操作失败');
    } finally {
        collectLoading.value = false;
    }
}

async function handleDismiss() {
    if (selectedRows.value.length === 0) return;
    dismissLoading.value = true;
    try {
        const ids = selectedRows.value.map(r => r.id);
        const res = await dismissCandidates(ids);
        toast.info('已忽略', `已忽略 ${res.deleted} 篇文章`);
        selectedRows.value = [];
        await Promise.all([loadAccounts(), loadCandidates()]);
    } catch (err: any) {
        toast.error('忽略失败', err?.message || '操作失败');
    } finally {
        dismissLoading.value = false;
    }
}

async function handleCollectSingle(candidate: CandidateArticle) {
    singleCollectId.value = candidate.id;
    try {
        const res = await collectArticles([candidate.id]);
        toast.success('入库成功', `已入库 1 篇文章`);
        await Promise.all([loadAccounts(), loadCandidates()]);
    } catch (err: any) {
        toast.error('入库失败', err?.message || '操作失败');
    } finally {
        singleCollectId.value = null;
    }
}

async function handleImport() {
    const urls = importUrls.value
        .split('\n')
        .map(u => u.trim())
        .filter(u => u.length > 0);
    if (urls.length === 0) {
        toast.warning('提示', '请输入至少一个链接');
        return;
    }
    importLoading.value = true;
    try {
        const res = await importArticlesByUrl(urls);
        toast.success('导入成功', `已导入 ${res.imported} 篇文章`);
        importUrls.value = '';
        importOpen.value = false;
        await Promise.all([loadAccounts(), loadCandidates()]);
    } catch (err: any) {
        toast.error('导入失败', err?.message || '操作失败');
    } finally {
        importLoading.value = false;
    }
}

function formatTime(ts: number): string {
    if (!ts) return '-';
    return new Date(ts * 1000).toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    });
}

let _skipPageWatch = false;
watch(selectedFakeid, () => {
    if (page.value !== 1) {
        _skipPageWatch = true;
        page.value = 1;
    } else {
        loadCandidates();
    }
});

watch(page, () => {
    if (_skipPageWatch) {
        _skipPageWatch = false;
    }
    loadCandidates();
});

onMounted(() => {
    loadAccounts();
    loadCandidates();
});
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <Teleport defer to="#title">
      <h1>待筛选</h1>
    </Teleport>

    <div class="flex min-h-0 flex-1 flex-col overflow-auto px-4 pt-2 pb-4 sm:px-6 sm:pt-3 sm:pb-6">
      <!-- Toolbar -->
      <div class="flex flex-wrap items-center gap-3">
        <USelect v-model="selectedFakeid" :items="accountOptions" value-key="value" label-key="label"
          placeholder="全部公众号" class="min-w-40" size="md" />
        <ToolbarStat>共 {{ total }} 篇</ToolbarStat>

        <div class="ml-auto flex flex-wrap items-center gap-1.5">
          <UButton color="primary" size="sm" :loading="collectLoading" :disabled="selectedRows.length === 0"
            @click="handleCollect">
            入库 ({{ selectedRows.length }})
          </UButton>
          <UButton color="neutral" variant="outline" size="sm" :loading="dismissLoading"
            :disabled="selectedRows.length === 0" @click="handleDismiss">
            忽略 ({{ selectedRows.length }})
          </UButton>
          <UButton color="neutral" variant="outline" size="sm" icon="i-lucide:link" @click="importOpen = true">
            导入链接
          </UButton>
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide:refresh-cw" :loading="loading"
            @click="loadCandidates" />
        </div>
      </div>

      <!-- Table -->
      <UTable v-model="selectedRows" by="id" sticky :columns="columns" :rows="candidates" :loading="loading"
        class="mt-4 shrink-0" :empty-state="{ icon: 'i-lucide:inbox', label: '没有待筛选的文章' }" :ui="{
          base: 'table-fixed border-separate border-spacing-0',
          thead: '[&>tr]:bg-elevated/50 [&>tr]:after:content-none',
          tbody: '[&>tr]:last:[&>td]:border-b-0',
          th: 'py-2 first:rounded-l-lg last:rounded-r-lg border-y border-default first:border-l last:border-r',
          td: 'border-b border-default',
        }">
        <template #title-data="{ row }">
          <div class="max-w-sm">
            <a :href="row.link" target="_blank" class="line-clamp-1 font-medium text-highlighted hover:underline"
              :title="row.title">
              {{ row.title }}
            </a>
          </div>
        </template>

        <template #digest-data="{ row }">
          <p class="max-w-[320px] line-clamp-2 text-sm text-muted">{{ row.digest || '-' }}</p>
        </template>

        <template #create_time-data="{ row }">
          <span class="font-mono text-xs text-muted">{{ formatTime(row.create_time) }}</span>
        </template>

        <template #source-data="{ row }">
          <UBadge :color="sourceColors[row.source] || 'neutral'" variant="subtle" size="sm">
            {{ sourceLabels[row.source] || row.source }}
          </UBadge>
        </template>

        <template #action-data="{ row }">
          <div class="flex items-center gap-1">
            <UTooltip text="入库" :content="{ side: 'top' }">
              <UButton icon="i-lucide:archive" color="primary" square variant="ghost" size="sm"
                :loading="singleCollectId === row.id" @click="handleCollectSingle(row)" />
            </UTooltip>
            <UTooltip text="访问原文" :content="{ side: 'top' }">
              <UButton icon="i-lucide:external-link" color="neutral" square variant="ghost" size="sm" :to="row.link"
                target="_blank" tag="a" />
            </UTooltip>
          </div>
        </template>
      </UTable>

      <!-- Pagination -->
      <div class="mt-auto flex items-center justify-between gap-3 border-t border-default pt-4">
        <div class="text-sm text-muted">
          共 {{ total }} 篇文章
        </div>
        <UPagination v-model:page="page" :items-per-page="pageSize" :total="total" :sibling-count="1" show-edges
          size="sm" />
      </div>
    </div>

    <!-- Import Modal -->
    <UModal
      v-model:open="importOpen"
      title="导入微信文章链接"
      :ui="{ content: 'w-[calc(100vw-2rem)] max-w-2xl', footer: 'justify-end' }"
    >
      <template #body>
        <p class="mb-3 text-sm text-muted">每行粘贴一个微信公众号文章链接：</p>
        <UTextarea v-model="importUrls" :rows="8" placeholder="https://mp.weixin.qq.com/s/..." autoresize />
      </template>
      <template #footer>
        <UButton color="neutral" variant="outline" size="sm" label="取消" @click="importOpen = false" />
        <UButton color="primary" size="sm" label="导入" :loading="importLoading" @click="handleImport" />
      </template>
    </UModal>
  </div>
</template>
