<template>
    <UCard variant="outline" :ui="dashboardCardUi">
        <template #header>
            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">AI Taxonomy</p>
            <h3 class="mt-1 text-base font-semibold text-highlighted">AI 分析分类</h3>
        </template>

        <div class="space-y-4">
            <p class="text-sm text-muted">
                配置 AI 分析时使用的预定义分类。分析文章时，AI 会从这些分类中选择最匹配的一个。
            </p>

            <div v-if="loading" class="flex items-center gap-2 text-sm text-muted">
                <UIcon name="i-lucide:loader-2" class="animate-spin" />
                加载中...
            </div>

            <div v-else class="space-y-3">
                <!-- Category tags -->
                <div class="flex flex-wrap gap-2">
                    <UBadge
                        v-for="(cat, index) in categories"
                        :key="index"
                        color="primary"
                        variant="subtle"
                        size="lg"
                        class="cursor-default"
                    >
                        {{ cat }}
                        <UButton
                            icon="i-lucide:x"
                            size="2xs"
                            variant="link"
                            color="primary"
                            :padded="false"
                            class="ml-1"
                            @click="removeCategory(index)"
                        />
                    </UBadge>
                </div>

                <!-- Add new category -->
                <div class="flex items-center gap-2">
                    <UInput
                        v-model="newCategory"
                        placeholder="输入新分类名称"
                        size="sm"
                        class="w-40"
                        @keydown.enter="addCategory"
                    />
                    <UButton
                        size="sm"
                        color="neutral"
                        variant="soft"
                        :disabled="!newCategory.trim()"
                        @click="addCategory"
                    >
                        添加
                    </UButton>
                </div>

                <!-- Save status -->
                <div class="flex items-center gap-2">
                    <span v-if="saving" class="text-xs text-muted">
                        <UIcon name="i-lucide:loader-2" class="animate-spin" /> 保存中...
                    </span>
                    <span v-else-if="saved" class="text-xs text-success"> 已保存 </span>
                </div>
            </div>
        </div>
    </UCard>
</template>

<script setup lang="ts">
import { dashboardCardUi } from '~/utils/dashboard-ui';

const categories = ref<string[]>([]);
const newCategory = ref('');
const loading = ref(false);
const saving = ref(false);
const saved = ref(false);
let saveTimeout: ReturnType<typeof setTimeout> | null = null;

async function loadCategories() {
    loading.value = true;
    try {
        const res = await $fetch<{ categories: string[] }>('/api/settings/categories');
        categories.value = res.categories;
    } catch (err: any) {
        console.error('Failed to load categories:', err?.message);
    } finally {
        loading.value = false;
    }
}

async function saveCategories() {
    saving.value = true;
    saved.value = false;
    try {
        const res = await $fetch<{ categories: string[] }>('/api/settings/categories', {
            method: 'PUT',
            body: { categories: categories.value },
        });
        categories.value = res.categories;
        saved.value = true;
        if (saveTimeout) clearTimeout(saveTimeout);
        saveTimeout = setTimeout(() => {
            saved.value = false;
        }, 2000);
    } catch (err: any) {
        console.error('Failed to save categories:', err?.message);
    } finally {
        saving.value = false;
    }
}

function addCategory() {
    const name = newCategory.value.trim();
    if (!name || categories.value.includes(name)) return;
    categories.value.push(name);
    newCategory.value = '';
    saveCategories();
}

function removeCategory(index: number) {
    categories.value.splice(index, 1);
    saveCategories();
}

onMounted(() => {
    loadCategories();
});
</script>
