<script setup lang="ts">
import { formatTimeStamp } from '#shared/utils/helpers';
import {
    type AnalysisArticle,
    type AnalysisArticleFilters,
    fetchAnalysisArticles,
    fetchAnalysisFacets,
    fetchServerArticleAccounts,
    type ServerArticleAccountRow,
} from '~/apis/server';
import ColumnVisibilityPopover from '~/components/table/ColumnVisibilityPopover.vue';
import { websiteName } from '~/config';
import {
    type ColumnVisibilityState,
    createColumnVisibilityState,
    type DisplayColumn,
    getVisibleTableColumns,
} from '~/utils/table-columns';

useHead({
    title: `AI 分析 | ${websiteName}`,
});

const ALL_FILTER_VALUE = '__all__';

// Accounts
const accounts = ref<ServerArticleAccountRow[]>([]);
const accountsLoading = ref(false);
const selectedFakeid = ref(ALL_FILTER_VALUE);

const accountOptions = computed(() => [
    { label: '全部公众号', value: ALL_FILTER_VALUE },
    ...accounts.value
        .filter(a => a.fakeid)
        .map(a => ({
            label: `${a.nickname}（${a.article_count} 篇）`,
            value: a.fakeid,
        })),
]);

// Facets
const categories = ref<{ category: string; count: number }[]>([]);
const tags = ref<{ tag: string; count: number }[]>([]);
const selectedCategory = ref(ALL_FILTER_VALUE);
const selectedTags = ref<string[]>([]);
const minQuality = ref<number | undefined>();
const minReadability = ref<number | undefined>();
const keyword = ref('');

const categoryOptions = computed(() => [
    { label: '全部分类', value: ALL_FILTER_VALUE },
    ...categories.value
        .filter(c => c.category.trim())
        .map(c => ({
            label: `${c.category}（${c.count}）`,
            value: c.category,
        })),
]);

const tagOptions = computed(() =>
    tags.value
        .filter(t => t.tag.trim())
        .map(t => ({
            label: `${t.tag}（${t.count}）`,
            value: t.tag,
        }))
);

// Articles
const articles = ref<AnalysisArticle[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = 50;
const loading = ref(false);

const tableColumns: DisplayColumn[] = [
    { key: 'title', label: '标题', required: true },
    { key: 'category', label: '分类' },
    { key: 'tags', label: '标签' },
    { key: 'quality', label: '质量' },
    { key: 'readability', label: '可读性' },
    { key: 'style', label: '风格' },
    { key: 'create_time', label: '发布时间' },
];
const columnVisibility = useLocalStorage<ColumnVisibilityState>(
    'tableColumnVisibility-analysis',
    createColumnVisibilityState(tableColumns)
);
const visibleColumns = computed(() => getVisibleTableColumns(tableColumns, columnVisibility.value));

async function loadAccounts() {
    accountsLoading.value = true;
    try {
        const res = await fetchServerArticleAccounts();
        accounts.value = res.accounts;
    } finally {
        accountsLoading.value = false;
    }
}

async function loadFacets() {
    try {
        const fakeid = selectedFakeid.value === ALL_FILTER_VALUE ? undefined : selectedFakeid.value;
        const res = await fetchAnalysisFacets(fakeid);
        categories.value = res.categories;
        tags.value = res.tags;
    } catch (err: any) {
        console.error('[Analysis] load facets failed:', err?.message);
    }
}

async function loadArticles() {
    loading.value = true;
    try {
        const filters: AnalysisArticleFilters = {
            page: page.value,
            pageSize,
        };
        if (selectedFakeid.value !== ALL_FILTER_VALUE) filters.fakeid = selectedFakeid.value;
        if (selectedCategory.value !== ALL_FILTER_VALUE) filters.category = selectedCategory.value;
        if (selectedTags.value.length > 0) filters.tags = selectedTags.value;
        if (minQuality.value !== undefined && minQuality.value > 0) filters.minQuality = minQuality.value;
        if (minReadability.value !== undefined && minReadability.value > 0)
            filters.minReadability = minReadability.value;
        if (keyword.value.trim()) filters.keyword = keyword.value.trim();

        const res = await fetchAnalysisArticles(filters);
        articles.value = res.rows;
        total.value = res.total;
    } catch (err: any) {
        console.error('[Analysis] load articles failed:', err?.message);
    } finally {
        loading.value = false;
    }
}

function resetFilters() {
    selectedCategory.value = ALL_FILTER_VALUE;
    selectedTags.value = [];
    minQuality.value = undefined;
    minReadability.value = undefined;
    keyword.value = '';
}

function onFilterChange() {
    page.value = 1;
    loadArticles();
}

watch(selectedFakeid, () => {
    selectedCategory.value = ALL_FILTER_VALUE;
    selectedTags.value = [];
    loadFacets();
    onFilterChange();
});

watch([selectedCategory, selectedTags], onFilterChange);

watch(page, loadArticles);

onMounted(() => {
    loadAccounts();
    loadFacets();
    loadArticles();
});

function formatTime(ts: number): string {
    if (!ts) return '-';
    return formatTimeStamp(ts);
}

function scoreColor(score: number): string {
    if (score >= 8) return 'success';
    if (score >= 5) return 'warning';
    return 'error';
}
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <Teleport defer to="#title">
      <h1>AI 分析</h1>
    </Teleport>

    <div class="flex min-h-0 flex-1 flex-col overflow-auto px-4 pt-2 pb-4 sm:px-6 sm:pt-3 sm:pb-6">
      <!-- Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-1.5">
        <UInput v-model="keyword" class="max-w-sm" icon="i-lucide-search" size="sm" placeholder="搜索关键词..."
          @keydown.enter="onFilterChange" />

        <div class="flex flex-wrap items-center gap-1.5">
          <USelect v-model="selectedFakeid" :items="accountOptions" value-key="value" label-key="label" size="sm"
            placeholder="全部公众号" class="min-w-40" :loading="accountsLoading" />
          <USelect v-model="selectedCategory" :items="categoryOptions" value-key="value" label-key="label" size="sm"
            placeholder="全部分类" class="min-w-36" />
          <USelectMenu v-model="selectedTags" :items="tagOptions" value-key="value" label-key="label"
            placeholder="选择标签..." class="min-w-40" multiple size="sm" :search-input="{ placeholder: '搜索标签...' }"
            :filter-fields="['label']">
            <template #default>
              <span v-if="selectedTags.length === 0">选择标签</span>
              <span v-else>已选 {{ selectedTags.length }} 个标签</span>
            </template>
          </USelectMenu>
          <div class="flex items-center gap-1">
            <span class="whitespace-nowrap text-sm text-muted">质量&ge;</span>
            <UInput v-model.number="minQuality" type="number" :min="0" :max="10" placeholder="0" class="w-18"
              size="sm"
              @change="onFilterChange" />
          </div>
          <div class="flex items-center gap-1">
            <span class="whitespace-nowrap text-sm text-muted">可读性&ge;</span>
            <UInput v-model.number="minReadability" type="number" :min="0" :max="10" placeholder="0" class="w-18"
              size="sm"
              @change="onFilterChange" />
          </div>
          <ColumnVisibilityPopover v-model="columnVisibility" :columns="tableColumns" />
          <UButton color="neutral" variant="ghost" size="sm" icon="i-lucide-rotate-ccw" @click="resetFilters(); onFilterChange()">
            重置
          </UButton>
        </div>
      </div>

      <!-- Table -->
      <UTable sticky :columns="visibleColumns" :rows="articles" :loading="loading" class="mt-4 shrink-0"
        :empty-state="{ icon: 'i-lucide-brain', label: '暂无已分析文章' }" :ui="{
          base: 'table-fixed border-separate border-spacing-0',
          thead: '[&>tr]:bg-elevated/50 [&>tr]:after:content-none',
          tbody: '[&>tr]:last:[&>td]:border-b-0',
          th: 'py-2 first:rounded-l-lg last:rounded-r-lg border-y border-default first:border-l last:border-r',
          td: 'border-b border-default',
        }">
        <template #title-data="{ row }">
          <div class="max-w-sm">
            <a :href="row.url" target="_blank" class="line-clamp-1 font-medium text-highlighted hover:underline"
              :title="row.title">
              {{ row.title }}
            </a>
            <p v-if="row.summary" class="mt-0.5 line-clamp-1 text-xs text-muted">
              {{ row.summary }}
            </p>
          </div>
        </template>

        <template #category-data="{ row }">
          <UBadge v-if="row.category" color="neutral" variant="soft" size="md">
            {{ row.category }}
          </UBadge>
        </template>

        <template #tags-data="{ row }">
          <div class="max-w-xs flex flex-wrap gap-1.5">
            <UBadge v-for="tag in row.tags" :key="tag" variant="subtle" color="neutral" size="sm">
              {{ tag }}
            </UBadge>
          </div>
        </template>

        <template #quality-data="{ row }">
          <UBadge v-if="row.quality" :color="scoreColor(row.quality)" variant="subtle" size="md"
            :ui="{ base: 'min-w-12 justify-center font-semibold tabular-nums' }">
            {{ row.quality }}/10
          </UBadge>
        </template>

        <template #readability-data="{ row }">
          <UBadge v-if="row.readability" :color="scoreColor(row.readability)" variant="subtle" size="md"
            :ui="{ base: 'min-w-12 justify-center font-semibold tabular-nums' }">
            {{ row.readability }}/10
          </UBadge>
        </template>

        <template #style-data="{ row }">
          <span v-if="row.style" class="text-sm text-toned">{{ row.style }}</span>
        </template>

        <template #create_time-data="{ row }">
          <span class="font-mono text-xs text-muted">{{ formatTime(row.create_time) }}</span>
        </template>
      </UTable>

      <!-- Pagination -->
      <div class="flex items-center justify-between gap-3 border-t border-default pt-4 mt-auto">
        <div class="text-sm text-muted">
          共 {{ total }} 篇文章
        </div>
        <UPagination v-model:page="page" :items-per-page="pageSize" :total="total" :sibling-count="1" show-edges
          size="sm" />
      </div>
    </div>
  </div>
</template>
