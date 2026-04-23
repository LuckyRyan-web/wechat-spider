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

const totalPages = computed(() => Math.ceil(total.value / pageSize));
const selectedAccountLabel = computed(() => {
    if (selectedFakeid.value === ALL_FILTER_VALUE) return '全部公众号';
    return accounts.value.find(account => account.fakeid === selectedFakeid.value)?.nickname || '当前公众号';
});
const activeFilterCount = computed(() => {
    let count = 0;
    if (selectedFakeid.value !== ALL_FILTER_VALUE) count += 1;
    if (selectedCategory.value !== ALL_FILTER_VALUE) count += 1;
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

function onSearch() {
    onFilterChange();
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

        <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 py-4 sm:px-6 sm:py-6">
            <div class="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                <p class="max-w-3xl text-sm leading-6 text-muted">
                    结合分类、标签、质量和可读性阈值，快速收缩到你要复查的文章集合。
                </p>

                <div class="flex flex-wrap gap-2 xl:justify-end">
                    <UBadge color="neutral" variant="subtle">公众号: {{ selectedAccountLabel }}</UBadge>
                    <UBadge color="neutral" variant="subtle">活跃筛选: {{ activeFilterCount }}</UBadge>
                    <UBadge color="primary" variant="soft">当前结果: {{ total }} 篇</UBadge>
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
                    <USelectMenu
                        v-model="selectedFakeid"
                        :items="accountOptions"
                        value-key="value"
                        label-key="label"
                        :search-input="false"
                        placeholder="全部公众号"
                        class="w-full sm:w-56"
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
                        class="w-full sm:w-48"
                        size="sm"
                    />
                    <USelectMenu
                        v-model="selectedTags"
                        :items="tagOptions"
                        value-key="value"
                        label-key="label"
                        placeholder="选择标签..."
                        class="w-full sm:w-60"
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

                    <UBadge color="neutral" variant="subtle">平均质量 {{ averageQuality }}</UBadge>
                    <UBadge color="neutral" variant="subtle">平均可读性 {{ averageReadability }}</UBadge>
                </template>

                <template #right>
                    <div class="flex items-center gap-1.5">
                        <span class="whitespace-nowrap text-sm text-muted">质量 &ge;</span>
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
                        <span class="whitespace-nowrap text-sm text-muted">可读性 &ge;</span>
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
                        class="w-full sm:w-56"
                        size="sm"
                        icon="i-lucide:search"
                        @keydown.enter="onSearch"
                    />
                    <UButton size="sm" color="neutral" variant="outline" icon="i-lucide:search" @click="onSearch">
                        搜索
                    </UButton>
                    <UButton
                        size="sm"
                        color="neutral"
                        variant="ghost"
                        icon="i-lucide:rotate-ccw"
                        @click="
                            resetFilters();
                            onFilterChange();
                        "
                    >
                        重置
                    </UButton>
                </template>
            </UDashboardToolbar>

            <div class="grid gap-4 xl:grid-cols-3">
                <UCard variant="subtle" :ui="{ body: 'p-4' }">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Coverage</p>
                    <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">{{ total }}</p>
                    <p class="mt-1 text-sm leading-6 text-muted">符合当前筛选条件的文章总数。</p>
                </UCard>

                <UCard variant="subtle" :ui="{ body: 'p-4' }">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Average Quality</p>
                    <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">{{ averageQuality }}</p>
                    <p class="mt-1 text-sm leading-6 text-muted">当前页已分析文章的平均质量分。</p>
                </UCard>

                <UCard variant="subtle" :ui="{ body: 'p-4' }">
                    <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Average Readability</p>
                    <p class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">{{ averageReadability }}</p>
                    <p class="mt-1 text-sm leading-6 text-muted">当前页已分析文章的平均可读性。</p>
                </UCard>
            </div>

            <UCard
                variant="outline"
                class="flex min-h-0 flex-1 flex-col overflow-hidden"
                :ui="{
                    header: 'px-4 py-4 sm:px-5',
                    body: 'min-h-0 flex-1 overflow-hidden p-0',
                    footer: 'px-4 py-4 sm:px-5',
                }"
            >
                <template #header>
                    <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Results</p>
                            <h2 class="mt-1 text-base font-semibold text-highlighted">分析结果列表</h2>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <UBadge color="neutral" variant="subtle">共 {{ total }} 篇文章</UBadge>
                            <ColumnVisibilityPopover v-model="columnVisibility" :columns="tableColumns" />
                        </div>
                    </div>
                </template>

                <div class="min-h-0 flex-1 overflow-auto px-4 pb-4 sm:px-5 sm:pb-5">
                    <UTable
                        sticky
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
                                    class="line-clamp-1 font-medium text-highlighted hover:underline"
                                    :title="row.title"
                                >
                                    {{ row.title }}
                                </a>
                                <p v-if="row.summary" class="mt-0.5 line-clamp-1 text-xs text-muted">
                                    {{ row.summary }}
                                </p>
                            </div>
                        </template>

                        <template #category-data="{ row }">
                            <UBadge v-if="row.category" color="neutral" variant="soft" size="xs">
                                {{ row.category }}
                            </UBadge>
                        </template>

                        <template #tags-data="{ row }">
                            <div class="max-w-xs flex flex-wrap gap-1">
                                <UBadge v-for="tag in row.tags" :key="tag" variant="subtle" color="neutral" size="xs">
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
                            <UBadge
                                v-if="row.readability"
                                :color="scoreColor(row.readability)"
                                variant="subtle"
                                size="xs"
                            >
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
                </div>

                <template v-if="totalPages > 1" #footer>
                    <div class="flex items-center justify-center gap-2">
                        <UButton size="xs" color="neutral" variant="ghost" :disabled="page <= 1" @click="page--">
                            上一页
                        </UButton>
                        <span class="text-sm text-muted">{{ page }} / {{ totalPages }}</span>
                        <UButton
                            size="xs"
                            color="neutral"
                            variant="ghost"
                            :disabled="page >= totalPages"
                            @click="page++"
                        >
                            下一页
                        </UButton>
                    </div>
                </template>
            </UCard>
        </div>
    </div>
</template>
