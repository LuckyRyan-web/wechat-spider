<template>
  <div class="h-full bg-muted/30 dark:bg-default">
    <Teleport defer to="#title">
      <h1 class="text-2xl font-semibold tracking-tight !text-highlighted">合集下载</h1>
    </Teleport>

    <div class="flex h-full flex-col gap-4 overflow-auto p-4 lg:p-6">
      <UCard variant="subtle" :ui="{ root: 'rounded-3xl', body: 'p-5 lg:p-6' }">
        <div class="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-[0.3em] text-primary">Album Workspace</p>
            <h2 class="mt-2 text-2xl font-semibold tracking-tight text-highlighted">合集文章抓取与批量下载</h2>
            <p class="mt-2 max-w-2xl text-sm leading-6 text-muted">
              选择已同步公众号和合集，抓取合集内的文章链接后按当前下载配置进行批量下载。
            </p>
          </div>

          <div class="flex flex-wrap gap-2 xl:justify-end">
            <UBadge color="neutral" variant="soft" size="lg">
              {{ selectedAccount?.nickname || '未选择公众号' }}
            </UBadge>
            <UBadge color="primary" variant="subtle" size="lg">已加载: {{ albumArticles.length }} 篇</UBadge>
          </div>
        </div>

        <div class="mt-5 flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
          <div class="flex flex-wrap items-center gap-3">
            <AccountSelectorForAlbum v-model="selectedAccount" class="w-full sm:w-80" />
            <USelectMenu
              v-model="selectedAlbum"
              :items="selectedAccount?.albums || []"
              label-key="title"
              :search-input="false"
              size="md"
              placeholder="选择合集"
              class="w-full sm:w-60"
            />
            <UButton
              color="neutral"
              variant="soft"
              :disabled="!selectedAccount || !selectedAlbum"
              @click="toggleReverse"
            >
              <Loader v-if="switchSortLoading" :size="18" class="animate-spin" />
              <template v-else>
                <ArrowUpNarrowWide v-if="isReverse" class="size-4" />
                <ArrowDownNarrowWide v-else class="size-4" />
                <span>{{ isReverse ? '正序' : '倒序' }}</span>
              </template>
            </UButton>
            <UButton
              color="primary"
              variant="solid"
              :loading="fetchAllArticlesBtnLoading"
              :disabled="!selectedAccount || !selectedAlbum || albumArticles.length === 0 || noMoreData"
              @click="fetchAllArticles"
            >
              抓取全部文章链接
            </UButton>
          </div>
          <div class="flex flex-wrap items-center gap-2">
          <UButton
            color="neutral"
            variant="link"
            size="md"
            :disabled="!selectedAccount || !selectedAlbum"
            @click="gotoLink(originalAlbumURL)"
          >
            跳转到原始链接
          </UButton>
          <UButton
            color="primary"
            variant="solid"
            size="md"
            :disabled="!selectedAccount || !selectedAlbum || albumArticles.length === 0 || batchDownloadLoading"
            @click="doBatchDownload"
          >
            <Loader v-if="batchDownloadLoading" :size="20" class="animate-spin" />
            <span v-if="batchDownloadLoading"
              >{{ batchDownloadPhase }}:
              <span v-if="batchDownloadPhase === '下载文章内容'"
                >{{ batchDownloadedCount }}/{{ selectedArticleCount }}</span
              >
              <span v-if="batchDownloadPhase === '打包'">{{ batchPackedCount }}/{{ batchDownloadedCount }}</span>
            </span>
            <span v-else>批量下载</span>
          </UButton>
          </div>
        </div>
      </UCard>

      <UCard
        v-if="selectedAccount && selectedAlbum"
        variant="outline"
        :ui="{ root: 'min-h-0 flex-1 overflow-hidden rounded-3xl', body: 'min-h-0 h-full overflow-auto bg-elevated/40 p-4 lg:p-6' }"
      >
        <div v-if="albumLoading" class="flex justify-center items-center py-10">
          <Loader :size="28" class="animate-spin text-muted" />
        </div>
        <div v-else-if="albumBaseInfo" class="relative mx-auto max-w-2xl overflow-hidden rounded-3xl bg-default shadow-sm ring-1 ring-muted">
          <div class="banner px-6 py-8">
            <h2 class="text-2xl font-bold text-white"># {{ albumBaseInfo.title }}</h2>
          </div>
          <div class="sticky top-0 z-10 border-b border-muted bg-default/95 px-5 py-3 backdrop-blur">
            <p class="mb-2 flex items-center gap-2">
              <img class="size-5 rounded-full" :src="albumBaseInfo.brand_icon" alt="" />
              <span class="font-medium text-highlighted">{{ albumBaseInfo.nickname }}</span>
            </p>
            <p class="text-sm text-muted">
              <span>{{ albumBaseInfo.article_count }}篇内容</span>
              <span v-if="albumBaseInfo.description"> · {{ albumBaseInfo.description }}</span>
            </p>
          </div>
          <div class="bg-default px-4 pb-6">
            <ul class="divide-y divide-muted">
              <li
                v-for="article in albumArticles"
                :key="article.key"
                class="flex items-center justify-between gap-4 px-1 py-5"
              >
                <div class="flex-1">
                  <h3 class="mb-2 text-lg font-medium text-highlighted">
                    <span v-if="article.pos_num">{{ article.pos_num }}. </span>
                    <span>{{ article.title }}</span>
                  </h3>
                  <time class="text-sm text-muted">{{ formatAlbumTime(+article.create_time) }}</time>
                </div>
                <img class="size-16 flex-shrink-0 rounded-xl object-cover ring-1 ring-muted" :src="article.cover_img_1_1" alt="" />
              </li>
            </ul>

            <div v-element-visibility="onElementVisibility"></div>
            <p v-if="articleLoading" class="mt-2 flex items-center justify-center py-2">
              <Loader :size="28" class="animate-spin text-muted" />
            </p>
            <p v-else-if="noMoreData" class="mt-2 py-2 text-center text-sm text-muted">已全部加载完毕</p>
          </div>
        </div>
      </UCard>

      <UCard v-else variant="outline" :ui="{ root: 'rounded-3xl', body: 'py-16 text-center' }">
        <UIcon name="i-lucide:book-open" class="mx-auto size-10 text-muted" />
        <p class="mt-3 text-sm font-medium text-highlighted">请选择公众号和合集</p>
        <p class="mt-1 text-sm text-muted">选择后会在这里展示合集文章列表和批量下载状态。</p>
      </UCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { vElementVisibility } from '@vueuse/components';
import { ArrowDownNarrowWide, ArrowUpNarrowWide, Loader } from 'lucide-vue-next';
import { sleep } from '#shared/utils/helpers';
import { request } from '#shared/utils/request';
import type { ServerArticleAccountRow } from '~/apis/server';
import AccountSelectorForAlbum from '~/components/selector/AccountSelectorForAlbum.vue';
import { useDownloadAlbum } from '~/composables/useBatchDownload';
import { websiteName } from '~/config';
import type { AppMsgAlbumResult, ArticleItem, BaseInfo } from '~/types/album';
import type { AppMsgAlbumInfo, DownloadableArticle } from '~/types/types';
import { gotoLink } from '~/utils';
import { formatAlbumTime } from '~/utils/album';

useHead({
  title: `合集下载 | ${websiteName}`,
});

interface AccountInfo extends ServerArticleAccountRow {
  albums?: AppMsgAlbumInfo[];
}

// 已选择的公众号
const selectedAccount = ref<AccountInfo | undefined>();
const downloadFileName = computed(() => {
  return (selectedAccount.value!.nickname || selectedAccount.value!.fakeid) + '-' + selectedAlbum.value!.title;
});

watch(selectedAccount, () => {
  selectedAlbum.value = undefined;
});

// 已选择的合集
const selectedAlbum = ref<AppMsgAlbumInfo | undefined>();

// 切换合集时，重置状态
watch(selectedAlbum, value => {
  isReverse.value = true;
  articleLoading.value = false;
  switchSortLoading.value = false;
  getFirstPageAlbumData().catch(e => {
    console.warn(e);
  });
});

// 合集的原始地址
const originalAlbumURL = computed(() => {
  if (selectedAccount.value && selectedAlbum.value) {
    return `https://mp.weixin.qq.com/mp/appmsgalbum?__biz=${selectedAccount.value.fakeid}&action=getalbum&album_id=${selectedAlbum.value.id}`;
  }
  return '';
});

const albumArticles: ArticleItem[] = reactive([]);
const albumBaseInfo = ref<BaseInfo | null>(null);

const isReverse = ref(true);
const albumLoading = ref(false);
const articleLoading = ref(false);
const switchSortLoading = ref(false);

const controller = ref<AbortController | null>(null);

// 加载合集第一页数据
async function getFirstPageAlbumData(refreshPage = true) {
  if (refreshPage) {
    albumLoading.value = true;
  } else {
    switchSortLoading.value = true;
  }

  if (controller.value) {
    (controller.value as AbortController).abort('切换tab，取消pending中的请求');
  }
  controller.value = new AbortController();
  const data = await request<AppMsgAlbumResult>('/api/web/misc/appmsgalbum', {
    query: {
      fakeid: selectedAccount.value!.fakeid,
      album_id: selectedAlbum.value!.id,
      is_reverse: isReverse.value ? '1' : '0',
    },
    signal: controller.value.signal,
  });

  controller.value = null;

  if (refreshPage) {
    albumLoading.value = false;
  } else {
    switchSortLoading.value = false;
  }

  albumArticles.length = 0;
  if (data.base_resp.ret === 0) {
    albumBaseInfo.value = data.getalbum_resp.base_info;
    if (Array.isArray(data.getalbum_resp.article_list)) {
      albumArticles.push(...data.getalbum_resp.article_list);
    } else {
      albumArticles.push(data.getalbum_resp.article_list);
    }
    noMoreData.value = data.getalbum_resp.continue_flag === '0';
  }
}

// 切换正序/倒序
function toggleReverse() {
  if (!selectedAccount.value || !selectedAlbum.value) {
    return;
  }

  isReverse.value = !isReverse.value;

  getFirstPageAlbumData(false).catch(e => {
    console.warn(e);
  });
}

// 加载合集后续数据
async function loadMoreData() {
  articleLoading.value = true;

  if (controller.value) {
    (controller.value as AbortController).abort('加载更多数据，取消pending中的请求');
  }
  controller.value = new AbortController();

  const lastArticle = albumArticles[albumArticles.length - 1];
  const data = await request<AppMsgAlbumResult>('/api/web/misc/appmsgalbum', {
    query: {
      fakeid: selectedAccount.value!.fakeid,
      album_id: selectedAlbum.value!.id,
      is_reverse: isReverse.value ? '1' : '0',
      begin_msgid: lastArticle?.msgid,
      begin_itemidx: lastArticle?.itemidx,
    },
    signal: controller.value.signal,
  });
  controller.value = null;
  articleLoading.value = false;

  if (data.base_resp.ret === 0) {
    if (Array.isArray(data.getalbum_resp.article_list)) {
      albumArticles.push(...data.getalbum_resp.article_list);
    } else {
      albumArticles.push(data.getalbum_resp.article_list);
    }
    noMoreData.value = data.getalbum_resp.continue_flag === '0';
  }
}

const noMoreData = ref(false);
// 判断是否触底
const bottomElementIsVisible = ref(false);

function onElementVisibility(visible: boolean) {
  bottomElementIsVisible.value = visible;
  if (visible && !noMoreData.value && !articleLoading.value) {
    loadMoreData().catch(e => {
      console.warn(e);
    });
  }
}

const {
  loading: batchDownloadLoading,
  phase: batchDownloadPhase,
  downloadedCount: batchDownloadedCount,
  packedCount: batchPackedCount,
  download: batchDownload,
} = useDownloadAlbum();
const selectedArticleCount = ref(0);

function doBatchDownload() {
  const articles: DownloadableArticle[] = albumArticles.map(article => ({
    fakeid: selectedAccount.value!.fakeid,
    title: article.title,
    url: article.url,
    date: +article.create_time,
  }));
  selectedArticleCount.value = articles.length;
  const filename = downloadFileName.value;
  batchDownload(articles, filename);
}

// 抓取全部文章链接
const fetchAllArticlesBtnLoading = ref(false);
async function fetchAllArticles() {
  fetchAllArticlesBtnLoading.value = true;
  while (!noMoreData.value) {
    await loadMoreData();
    await sleep(500);
  }
  fetchAllArticlesBtnLoading.value = false;
}
</script>

<style scoped>
.banner {
  background:
    radial-gradient(circle at 20% 0%, rgba(34, 197, 94, 0.35), transparent 36%),
    linear-gradient(135deg, rgb(15, 23, 42), rgb(2, 6, 23));
}
</style>
