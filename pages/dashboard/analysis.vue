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

const ALL_VALUE = '';

// Accounts
const accounts = ref<ServerArticleAccountRow[]>([]);
const accountsLoading = ref(false);
const selectedFakeid = ref(ALL_VALUE);

const accountOptions = computed(() => [
  { label: '全部公众号', value: ALL_VALUE },
  ...accounts.value.map(a => ({
    label: `${a.nickname}（${a.article_count} 篇）`,
    value: a.fakeid,
  })),
]);

// Facets
const categories = ref<{ category: string; count: number }[]>([]);
const tags = ref<{ tag: string; count: number }[]>([]);
const selectedCategory = ref(ALL_VALUE);
const selectedTags = ref<string[]>([]);
const minQuality = ref<number | undefined>();
const minReadability = ref<number | undefined>();
const keyword = ref('');

const categoryOptions = computed(() => [
  { label: '全部分类', value: ALL_VALUE },
  ...categories.value.map(c => ({
    label: `${c.category}（${c.count}）`,
    value: c.category,
  })),
]);

const tagOptions = computed(() =>
  tags.value.map(t => ({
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

const totalPages = computed(() => Math.ceil(total.value / pageSize));
const selectedAccountLabel = computed(() => {
  if (selectedFakeid.value === ALL_VALUE) return '全部公众号';
  return accounts.value.find(account => account.fakeid === selectedFakeid.value)?.nickname || '当前公众号';
});
const activeFilterCount = computed(() => {
  let count = 0;
  if (selectedFakeid.value !== ALL_VALUE) count += 1;
  if (selectedCategory.value !== ALL_VALUE) count += 1;
  if (selectedTags.value.length > 0) count += 1;
  if (minQuality.value !== undefined && minQuality.value > 0) count += 1;
  if (minReadability.value !== undefined && minReadability.value > 0) count += 1;
  if (keyword.value.trim()) count += 1;
  return count;
});
const averageQuality = computed(() => {
  const scores = articles.value
    .map(article => article.quality)
    .filter((score): score is number => typeof score === 'number');
  if (scores.length === 0) return '-';
  return (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(1);
});
const averageReadability = computed(() => {
  const scores = articles.value
    .map(article => article.readability)
    .filter((score): score is number => typeof score === 'number');
  if (scores.length === 0) return '-';
  return (scores.reduce((sum, score) => sum + score, 0) / scores.length).toFixed(1);
});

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
    const res = await fetchAnalysisFacets(selectedFakeid.value || undefined);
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
    if (selectedFakeid.value) filters.fakeid = selectedFakeid.value;
    if (selectedCategory.value) filters.category = selectedCategory.value;
    if (selectedTags.value.length > 0) filters.tags = selectedTags.value;
    if (minQuality.value !== undefined && minQuality.value > 0) filters.minQuality = minQuality.value;
    if (minReadability.value !== undefined && minReadability.value > 0) filters.minReadability = minReadability.value;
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
  selectedCategory.value = ALL_VALUE;
  selectedTags.value = [];
  minQuality.value = undefined;
  minReadability.value = undefined;
  keyword.value = '';
}

function onFilterChange() {
  page.value = 1;
  loadArticles();
}

function onSearch() {
  onFilterChange();
}

watch(selectedFakeid, () => {
  selectedCategory.value = ALL_VALUE;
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
  if (score >= 8) return 'green';
  if (score >= 5) return 'yellow';
  return 'red';
}
</script>

<template>
  <div class="h-full">
    <Teleport defer to="#title">
      <h1 class="text-[28px] leading-[34px] text-slate-12 dark:text-slate-50 font-bold">AI 分析</h1>
    </Teleport>

    <div class="flex h-full flex-col gap-4 overflow-auto p-4">
      <section
        class="rounded-[28px] border border-slate-200/80 bg-white/90 p-5 shadow-[0_18px_45px_rgba(15,23,42,0.05)]"
      >
        <div class="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.3em] text-sky-700">Insights Workspace</p>
            <h2 class="mt-2 text-2xl font-semibold tracking-[-0.04em] text-slate-950">已分析文章检索与质量筛选</h2>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              结合分类、标签、质量和可读性阈值，快速收缩到你要复查的文章集合。
            </p>
          </div>

          <div class="flex flex-wrap gap-2 xl:justify-end">
            <span class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-600">
              公众号: {{ selectedAccountLabel }}
            </span>
            <span class="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-600">
              活跃筛选: {{ activeFilterCount }}
            </span>
            <span class="rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-sm font-medium text-sky-700">
              当前结果: {{ total }} 篇
            </span>
          </div>
        </div>

        <div class="mt-5 grid gap-3 md:grid-cols-3">
          <div class="rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Coverage</p>
            <p class="mt-3 text-3xl font-semibold tracking-[-0.05em] text-slate-950">{{ total }}</p>
            <p class="mt-2 text-sm text-slate-500">符合当前筛选条件的文章总数</p>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Average Quality</p>
            <p class="mt-3 text-3xl font-semibold tracking-[-0.05em] text-slate-950">{{ averageQuality }}</p>
            <p class="mt-2 text-sm text-slate-500">当前页已分析文章的平均质量分</p>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
            <p class="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Average Readability</p>
            <p class="mt-3 text-3xl font-semibold tracking-[-0.05em] text-slate-950">{{ averageReadability }}</p>
            <p class="mt-2 text-sm text-slate-500">当前页已分析文章的平均可读性</p>
          </div>
        </div>
      </section>

      <section
        class="rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_18px_45px_rgba(15,23,42,0.05)]"
      >
        <div class="border-b border-slate-200/80 px-5 py-4">
          <p class="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">Filters</p>
          <h3 class="mt-2 text-lg font-semibold text-slate-950">筛选条件</h3>
        </div>

        <div class="space-y-4 px-5 py-4">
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
              v-model="selectedCategory"
              :items="categoryOptions"
              value-key="value"
              label-key="label"
              :search-input="false"
              placeholder="全部分类"
              class="w-48"
              size="sm"
            />
            <USelectMenu
              v-model="selectedTags"
              :items="tagOptions"
              value-key="value"
              label-key="label"
              placeholder="选择标签..."
              class="w-56"
              size="sm"
              multiple
              :search-input="{ placeholder: '搜索标签...' }"
              :filter-fields="['label']"
            >
              <template #default>
                <span v-if="selectedTags.length === 0">选择标签</span>
                <span v-else>已选 {{ selectedTags.length }} 个标签</span>
              </template>
            </USelectMenu>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <div class="flex items-center gap-1.5">
              <span class="whitespace-nowrap text-sm text-slate-500">质量 &ge;</span>
              <UInput
                v-model.number="minQuality"
                type="number"
                :min="0"
                :max="10"
                placeholder="0"
                class="w-20"
                size="sm"
                @change="onFilterChange"
              />
            </div>
            <div class="flex items-center gap-1.5">
              <span class="whitespace-nowrap text-sm text-slate-500">可读性 &ge;</span>
              <UInput
                v-model.number="minReadability"
                type="number"
                :min="0"
                :max="10"
                placeholder="0"
                class="w-20"
                size="sm"
                @change="onFilterChange"
              />
            </div>
            <UInput
              v-model="keyword"
              placeholder="搜索关键词..."
              class="w-56"
              size="sm"
              icon="i-lucide:search"
              @keydown.enter="onSearch"
            />
            <UButton size="sm" variant="ghost" icon="i-lucide:rotate-ccw" @click="resetFilters(); onFilterChange();">
              重置
            </UButton>
          </div>
        </div>
      </section>

      <section
        class="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_18px_45px_rgba(15,23,42,0.05)]"
      >
        <div class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 px-5 py-4">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.28em] text-sky-700">Article Inventory</p>
            <h3 class="mt-2 text-lg font-semibold text-slate-950">分析结果列表</h3>
          </div>
          <div class="flex items-center gap-3">
            <span class="text-sm text-slate-500">共 {{ total }} 篇文章</span>
            <ColumnVisibilityPopover v-model="columnVisibility" :columns="tableColumns" />
          </div>
        </div>

        <div class="min-h-0 flex-1 overflow-auto p-4">
          <UTable
            :columns="visibleColumns"
            :rows="articles"
            :loading="loading"
            :empty-state="{ icon: 'i-lucide:brain', label: '暂无已分析文章' }"
          >
            <template #title-data="{ row }">
              <div class="max-w-sm">
                <a
                  :href="row.url"
                  target="_blank"
                  class="line-clamp-1 font-medium text-sky-700 hover:underline"
                  :title="row.title"
                >
                  {{ row.title }}
                </a>
                <p v-if="row.summary" class="mt-0.5 line-clamp-1 text-xs text-slate-400">{{ row.summary }}</p>
              </div>
            </template>

            <template #category-data="{ row }">
              <UBadge v-if="row.category" color="green" variant="subtle" size="xs">
                {{ row.category }}
              </UBadge>
            </template>

            <template #tags-data="{ row }">
              <div class="max-w-xs flex flex-wrap gap-1">
                <UBadge v-for="tag in row.tags" :key="tag" variant="subtle" color="purple" size="xs">
                  {{ tag }}
                </UBadge>
              </div>
            </template>

            <template #quality-data="{ row }">
              <UBadge v-if="row.quality" :color="scoreColor(row.quality)" variant="subtle" size="xs">
                {{ row.quality }}/10
              </UBadge>
            </template>

            <template #readability-data="{ row }">
              <UBadge v-if="row.readability" :color="scoreColor(row.readability)" variant="subtle" size="xs">
                {{ row.readability }}/10
              </UBadge>
            </template>

            <template #style-data="{ row }">
              <span v-if="row.style" class="text-sm text-slate-600">{{ row.style }}</span>
            </template>

            <template #create_time-data="{ row }">
              <span class="text-sm text-slate-500">{{ formatTime(row.create_time) }}</span>
            </template>
          </UTable>
        </div>

        <div v-if="totalPages > 1" class="flex items-center justify-center gap-2 border-t border-slate-200/80 px-4 py-4">
          <UButton size="xs" variant="ghost" :disabled="page <= 1" @click="page--">
            上一页
          </UButton>
          <span class="text-sm text-slate-500">{{ page }} / {{ totalPages }}</span>
          <UButton size="xs" variant="ghost" :disabled="page >= totalPages" @click="page++">
            下一页
          </UButton>
        </div>
      </section>
    </div>
  </div>
</template>
