<template>
    <UCard variant="outline" :ui="dashboardCardUi">
        <template #header>
            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Runtime Options</p>
            <h3 class="mt-1 text-base font-semibold text-highlighted">其他</h3>
        </template>

        <div class="grid gap-6 2xl:grid-cols-2">
            <div class="flex flex-col space-y-3">
                <div class="flex gap-1">
                    <UCheckbox v-model="preferences.hideDeleted" name="hideDeleted" label="隐藏已删除文章" />
                    <UTooltip :content="helpTooltipContent" :ui="helpTooltipUi">
                        <UIcon name="i-heroicons:question-mark-circle-16-solid" class="size-5 text-muted" />
                        <template #content>
                            <span>
                                是否在文章下载表格中显示已删除的文章。<br />
                                若勾选该选项，则文章下载表格将过滤掉已经被删除的文章(无论文章内容是否已被下载)。
                            </span>
                        </template>
                    </UTooltip>
                </div>

                <div class="flex gap-1">
                    <UCheckbox
                        v-model="preferences.downloadConfig.forceDownloadContent"
                        name="forceDownloadContent"
                        label="强制下载文章内容"
                    />
                    <UTooltip :content="helpTooltipContent" :ui="helpTooltipUi">
                        <UIcon name="i-heroicons:question-mark-circle-16-solid" class="size-5 text-muted" />
                        <template #content>
                            <span>
                                在抓取文章内容时，若该文章内容已被下载，则会跳过抓取过程。<br />
                                若勾选该选项，则会忽略已缓存内容，强制重新下载最新文章内容。<br />
                            </span>
                        </template>
                    </UTooltip>
                </div>

                <div class="flex gap-1">
                    <UCheckbox
                        v-model="preferences.downloadConfig.metadataOverrideContent"
                        name="metadataOverrideContent"
                        label="抓取阅读量时是否覆盖文章内容"
                    />
                    <UTooltip :content="helpTooltipContent" :ui="helpTooltipUi">
                        <UIcon name="i-heroicons:question-mark-circle-16-solid" class="size-5 text-muted" />
                        <template #content>
                            <span>
                                在抓取阅读量时，会同时下载文章内容。<br />
                                若勾选该选项，则文章内容会同时保存到缓存中(会占用一定的存储空间)。
                            </span>
                        </template>
                    </UTooltip>
                </div>
            </div>
            <div>
                <div class="space-y-4">
                    <div>
                        <p class="flex">
                            <span class="text-sm font-medium text-highlighted">前台同步请求间隔：</span>
                            <UTooltip :content="helpTooltipContent" :ui="helpTooltipUi">
                                <UIcon name="i-heroicons:question-mark-circle-16-solid" class="size-5 text-muted" />
                                <template #content>
                                    <span>
                                        在公众号管理页同步文章列表时，每次请求前会等待该间隔。<br />
                                        添加公众号同步第一页、批量导入同步第一页、手动继续同步都会受该设置影响。
                                    </span>
                                </template>
                            </UTooltip>
                        </p>
                        <UInput
                            type="number"
                            v-model="preferences.accountSyncSeconds"
                            placeholder="配置前台同步请求间隔"
                            class="w-52 font-mono"
                            min="1"
                        >
                            <template #trailing>
                                <span class="text-xs text-muted">秒</span>
                            </template>
                        </UInput>
                    </div>

                    <div>
                        <p class="flex">
                            <span class="text-sm font-medium text-highlighted">后台文章目录同步间隔：</span>
                            <UTooltip :content="helpTooltipContent" :ui="helpTooltipUi">
                                <UIcon name="i-heroicons:question-mark-circle-16-solid" class="size-5 text-muted" />
                                <template #content>
                                    <span>
                                        后台监控/任务开始后，拉取公众号文章目录分页时会等待该间隔。<br />
                                        任务什么时候启动仍由任务管理里的爬取周期 cron 控制。
                                    </span>
                                </template>
                            </UTooltip>
                        </p>
                        <UInput
                            type="number"
                            v-model="preferences.watchArticleListIntervalSeconds"
                            placeholder="配置后台文章目录同步间隔"
                            class="w-52 font-mono"
                            min="1"
                        >
                            <template #trailing>
                                <span class="text-xs text-muted">
                                    {{ serverSettingsSaving ? '保存中' : '秒' }}
                                </span>
                            </template>
                        </UInput>
                    </div>

                    <div>
                        <p class="flex">
                            <span class="text-sm font-medium text-highlighted">后台 HTML 正文抓取间隔：</span>
                            <UTooltip :content="helpTooltipContent" :ui="helpTooltipUi">
                                <UIcon name="i-heroicons:question-mark-circle-16-solid" class="size-5 text-muted" />
                                <template #content>
                                    <span>
                                        后台监控/任务发现文章缺少 HTML 正文时，逐篇抓取正文会等待该间隔。<br />
                                        这个设置不影响文章目录分页同步。
                                    </span>
                                </template>
                            </UTooltip>
                        </p>
                        <UInput
                            type="number"
                            v-model="preferences.watchHtmlFetchIntervalSeconds"
                            placeholder="配置后台 HTML 正文抓取间隔"
                            class="w-52 font-mono"
                            min="1"
                        >
                            <template #trailing>
                                <span class="text-xs text-muted">
                                    {{ serverSettingsSaving ? '保存中' : '秒' }}
                                </span>
                            </template>
                        </UInput>
                    </div>
                </div>
            </div>
        </div>
        <div class="mt-5 rounded-lg border border-muted bg-elevated/40 p-4">
            <p class="flex justify-between items-center mb-3">
                <span class="text-lg font-medium text-highlighted">
                    同步时间范围:
                    <span class="text-xs text-muted">(说明: 只能从当前时间开始往前同步)</span>
                </span>
                <span class="text-sm font-medium text-primary">实际同步范围: {{ getActualDateRange() }}</span>
            </p>

            <div class="flex gap-3">
                <USelectMenu
                    class="w-1/2"
                    v-model="preferences.syncDateRange"
                    :items="DURATION_OPTIONS"
                    value-key="value"
                    label-key="label"
                    :search-input="false"
                />
                <UPopover v-if="preferences.syncDateRange === 'point'" :content="{ side: 'bottom', align: 'start' }">
                    <UButton
                        color="neutral"
                        variant="soft"
                        icon="i-heroicons-calendar-days-20-solid"
                        :label="formatDate()"
                    />

                    <template #content="{ close }">
                        <BaseDatePicker v-model="preferences.syncDatePoint" is-required @close="close" />
                    </template>
                </UPopover>
            </div>
        </div>
    </UCard>
</template>

<script setup lang="ts">
import dayjs from 'dayjs';
import {
    DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS,
    DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS,
    normalizeSyncIntervalSeconds,
} from '#shared/utils/sync-intervals';
import type { Preferences } from '~/types/preferences';
import { dashboardCardUi } from '~/utils/dashboard-ui';

const { getActualDateRange, getSelectOptions } = useSyncDeadline();

const preferences: Ref<Preferences> = usePreferences() as unknown as Ref<Preferences>;
const serverSettingsLoaded = ref(false);
const serverSettingsSaving = ref(false);
let saveServerSettingsTimer: ReturnType<typeof setTimeout> | null = null;

const DURATION_OPTIONS = getSelectOptions();
const helpTooltipContent = { side: 'top' as const };
const helpTooltipUi = {
    width: 'w-max max-w-[320px]',
    base: 'h-auto px-3 py-2 text-sm font-normal leading-6 whitespace-normal text-left',
    color: 'text-muted',
};

function formatDate() {
    return dayjs.unix(preferences.value.syncDatePoint).format('YYYY-MM-DD');
}

async function loadServerSyncSettings() {
    try {
        const settings = await $fetch<{
            watchArticleListIntervalSeconds: number;
            watchHtmlFetchIntervalSeconds: number;
        }>('/api/settings/sync');
        preferences.value.watchArticleListIntervalSeconds = settings.watchArticleListIntervalSeconds;
        preferences.value.watchHtmlFetchIntervalSeconds = settings.watchHtmlFetchIntervalSeconds;
    } catch (e) {
        console.error('加载后台抓取间隔失败:', e);
    } finally {
        serverSettingsLoaded.value = true;
    }
}

async function saveServerSyncSettings() {
    const watchArticleListIntervalSeconds = normalizeSyncIntervalSeconds(
        preferences.value.watchArticleListIntervalSeconds,
        DEFAULT_WATCH_ARTICLE_LIST_INTERVAL_SECONDS
    );
    const watchHtmlFetchIntervalSeconds = normalizeSyncIntervalSeconds(
        preferences.value.watchHtmlFetchIntervalSeconds,
        DEFAULT_WATCH_HTML_FETCH_INTERVAL_SECONDS
    );

    serverSettingsSaving.value = true;
    try {
        const settings = await $fetch<{
            watchArticleListIntervalSeconds: number;
            watchHtmlFetchIntervalSeconds: number;
        }>('/api/settings/sync', {
            method: 'PATCH',
            body: { watchArticleListIntervalSeconds, watchHtmlFetchIntervalSeconds },
        });
        preferences.value.watchArticleListIntervalSeconds = settings.watchArticleListIntervalSeconds;
        preferences.value.watchHtmlFetchIntervalSeconds = settings.watchHtmlFetchIntervalSeconds;
    } catch (e) {
        console.error('保存后台抓取间隔失败:', e);
    } finally {
        serverSettingsSaving.value = false;
    }
}

watch(
    () => [preferences.value.watchArticleListIntervalSeconds, preferences.value.watchHtmlFetchIntervalSeconds],
    () => {
        if (!serverSettingsLoaded.value) {
            return;
        }

        if (saveServerSettingsTimer) {
            clearTimeout(saveServerSettingsTimer);
        }

        saveServerSettingsTimer = setTimeout(() => {
            saveServerSettingsTimer = null;
            saveServerSyncSettings();
        }, 500);
    }
);

onMounted(loadServerSyncSettings);
onBeforeUnmount(() => {
    if (saveServerSettingsTimer) {
        clearTimeout(saveServerSettingsTimer);
    }
});
</script>
