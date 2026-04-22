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

const columns = [
  { key: 'title', label: '标题' },
  { key: 'category', label: '分类' },
  { key: 'tags', label: '标签' },
  { key: 'quality', label: '质量' },
  { key: 'readability', label: '可读性' },
  { key: 'style', label: '风格' },
  { key: 'create_time', label: '发布时间' },
];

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

    <div class="h-full overflow-auto p-4">
      <!-- Single article analysis -->
      <UCard class="mb-4">
        <template #header>
          <span class="text-sm font-semibold">单篇文章分析</span>
        </template>
        <ManageArticleAnalysis />
      </UCard>

      <!-- Filters -->
      <div class="space-y-3 mb-4">
        <div class="flex flex-wrap items-center gap-3">
          <USelectMenu
            v-model="selectedFakeid"
            :options="accountOptions"
            value-attribute="value"
            option-attribute="label"
            placeholder="全部公众号"
            class="w-56"
            size="sm"
            :loading="accountsLoading"
          />
          <USelectMenu
            v-model="selectedCategory"
            :options="categoryOptions"
            value-attribute="value"
            option-attribute="label"
            placeholder="全部分类"
            class="w-48"
            size="sm"
          />
          <USelectMenu
            v-model="selectedTags"
            :options="tagOptions"
            value-attribute="value"
            option-attribute="label"
            placeholder="选择标签..."
            class="w-56"
            size="sm"
            multiple
            searchable
            searchable-placeholder="搜索标签..."
            :search-attributes="['label']"
          >
            <template #label>
              <span v-if="selectedTags.length === 0">选择标签</span>
              <span v-else>已选 {{ selectedTags.length }} 个标签</span>
            </template>
          </USelectMenu>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-1.5">
            <span class="text-sm text-gray-500 whitespace-nowrap">质量 &ge;</span>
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
            <span class="text-sm text-gray-500 whitespace-nowrap">可读性 &ge;</span>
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
            class="w-48"
            size="sm"
            icon="i-lucide:search"
            @keydown.enter="onSearch"
          />
          <UButton size="sm" variant="ghost" icon="i-lucide:rotate-ccw" @click="resetFilters(); onFilterChange();">
            重置
          </UButton>
          <span class="text-sm text-gray-500">共 {{ total }} 篇文章</span>
        </div>
      </div>

      <!-- Article list -->
      <UTable
        :columns="columns"
        :rows="articles"
        :loading="loading"
        :empty-state="{ icon: 'i-lucide:brain', label: '暂无已分析文章' }"
      >
        <template #title-data="{ row }">
          <div class="max-w-sm">
            <a
              :href="row.url"
              target="_blank"
              class="font-medium text-blue-600 dark:text-blue-400 hover:underline line-clamp-1"
              :title="row.title"
            >
              {{ row.title }}
            </a>
            <p v-if="row.summary" class="text-xs text-gray-400 line-clamp-1 mt-0.5">{{ row.summary }}</p>
          </div>
        </template>

        <template #category-data="{ row }">
          <UBadge v-if="row.category" color="green" variant="subtle" size="xs">
            {{ row.category }}
          </UBadge>
        </template>

        <template #tags-data="{ row }">
          <div class="flex flex-wrap gap-1 max-w-xs">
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
          <span v-if="row.style" class="text-sm text-gray-600 dark:text-gray-400">{{ row.style }}</span>
        </template>

        <template #create_time-data="{ row }">
          <span class="text-sm text-gray-500">{{ formatTime(row.create_time) }}</span>
        </template>
      </UTable>

      <!-- Pagination -->
      <div v-if="totalPages > 1" class="flex items-center justify-center gap-2 mt-4">
        <UButton size="xs" variant="ghost" :disabled="page <= 1" @click="page--">
          上一页
        </UButton>
        <span class="text-sm text-gray-500">{{ page }} / {{ totalPages }}</span>
        <UButton size="xs" variant="ghost" :disabled="page >= totalPages" @click="page++">
          下一页
        </UButton>
      </div>
    </div>
  </div>
</template>
